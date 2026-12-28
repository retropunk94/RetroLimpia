//! Diagnóstico de la sesión: latido, cierres inesperados, registro de diagnóstico y el texto
//! técnico que acompaña a los reportes. Todo se guarda solo en este PC, en la carpeta del usuario.
use serde_json::{json, Value};
use std::{
    fs,
    io::Write,
    os::windows::process::CommandExt,
    path::PathBuf,
    sync::{Mutex, OnceLock},
    time::{Duration, SystemTime, UNIX_EPOCH},
};

/// Carpeta de RetroLimpia 6 en LocalAppData (la misma que ya usa el actualizador).
pub fn base() -> PathBuf {
    PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap_or_default()).join("RetroLimpia5")
}
/// Datos de los módulos de PowerShell (registro de actividad, Modo Juego, cuarentena...).
pub fn data() -> PathBuf {
    base().join("datos")
}
/// Datos de la versión 4, en ProgramData. Solo se leen.
pub fn legacy() -> PathBuf {
    PathBuf::from(std::env::var_os("ProgramData").unwrap_or_default()).join("RetroLimpia")
}

/// Bloqueo que sobrevive a un fallo a mitad de operación: un hilo que falla no debe
/// dejar inservible la función para el resto de la sesión.
pub fn lock<T>(m: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

fn now_ms() -> u128 {
    SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis()
}
fn stamp() -> String {
    // Hora local legible sin dependencias: la da Windows a través de PowerShell solo en reportes;
    // aquí basta con UTC en formato ISO, igual que la versión 4.
    let secs = (now_ms() / 1000) as i64;
    let (d, s) = (secs.div_euclid(86400), secs.rem_euclid(86400));
    let (y, m, day) = civil(d);
    format!("{y:04}-{m:02}-{day:02} {:02}:{:02}:{:02}", s / 3600, s % 3600 / 60, s % 60)
}
// Días desde 1970 → fecha (algoritmo de Howard Hinnant).
fn civil(z: i64) -> (i64, u32, u32) {
    let z = z + 719468;
    let era = z.div_euclid(146097);
    let doe = z.rem_euclid(146097);
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    (yoe + era * 400 + i64::from(m <= 2), m, d)
}

/// Una línea en diagnostico.log (máximo ~256 KB: al pasarse se queda la mitad más reciente).
pub fn diag(msg: &str) {
    let dir = base();
    if fs::create_dir_all(&dir).is_err() {
        return;
    }
    let file = dir.join("diagnostico.log");
    if fs::metadata(&file).is_ok_and(|m| m.len() > 262_144) {
        if let Ok(text) = fs::read_to_string(&file) {
            let half = text.len() / 2;
            let cut = text[half..].find('\n').map_or(half, |i| half + i + 1);
            let _ = fs::write(&file, &text[cut..]);
        }
    }
    if let Ok(mut f) = fs::OpenOptions::new().create(true).append(true).open(file) {
        let _ = writeln!(f, "[{}] {msg}", stamp());
    }
}

/// Lo que está haciendo el programa ahora mismo (para el latido y los reportes).
static NOW: Mutex<Vec<(String, u128)>> = Mutex::new(Vec::new());
pub struct Doing(String);
pub fn doing(what: String) -> Doing {
    lock(&NOW).push((what.clone(), now_ms()));
    Doing(what)
}
impl Drop for Doing {
    fn drop(&mut self) {
        let mut list = lock(&NOW);
        if let Some(i) = list.iter().position(|(w, _)| *w == self.0) {
            let (what, t) = list.remove(i);
            let secs = (now_ms() - t) / 1000;
            if secs >= 120 {
                diag(&format!("Paso lento: {what} tardó {secs} s"));
            }
        }
    }
}
fn now_text() -> String {
    let list = lock(&NOW);
    if list.is_empty() {
        return "nada en marcha".into();
    }
    list.iter()
        .map(|(w, t)| format!("{w} hace {} s", (now_ms() - t) / 1000))
        .collect::<Vec<_>>()
        .join(" | ")
}

fn flag() -> PathBuf {
    base().join("sesion.abierta")
}
fn beat() {
    let f = flag();
    if f.exists() {
        let _ = fs::write(f, json!({"t": now_ms() as u64, "hace": now_text()}).to_string());
    }
}

/// Resultado de comprobar la sesión anterior: None mientras se consulta a Windows.
static PREVIOUS: OnceLock<Option<String>> = OnceLock::new();

/// Al arrancar: mira si la sesión anterior terminó bien, deja el latido en marcha y ordena restos.
pub fn start() {
    let dir = base();
    let _ = fs::create_dir_all(&dir);
    let previous = fs::read_to_string(flag()).ok().map(|text| {
        let modified = fs::metadata(flag()).and_then(|m| m.modified()).ok();
        (serde_json::from_str::<Value>(&text).unwrap_or(json!({})), modified)
    });
    diag(&format!("Abierto v{} (proceso {}{})", env!("CARGO_PKG_VERSION"), std::process::id(),
        if std::env::args().any(|a| a == "--bandeja") { ", en segundo plano" } else { "" }));
    let _ = fs::write(flag(), "");
    beat();
    std::thread::spawn(move || {
        let verdict = match previous {
            None => None,
            Some((last, modified)) => {
                let since = modified.and_then(|m| m.duration_since(UNIX_EPOCH).ok()).map_or(0, |d| d.as_millis());
                match shutdown_since(since) {
                    Some(why) => {
                        diag(&format!("La vez anterior no fue un cierre de RetroLimpia: {why}"));
                        None
                    }
                    None => {
                        let what = last["hace"].as_str().unwrap_or("?").to_owned();
                        diag(&format!("La vez anterior se cerró de golpe · última señal de vida: hacía {what}"));
                        let errors = app_errors(since);
                        diag(&format!("Registro de Windows: {}", if errors.is_empty() { "sin errores de RetroLimpia" } else { &errors }));
                        Some(what)
                    }
                }
            }
        };
        let _ = PREVIOUS.set(verdict);
        loop {
            std::thread::sleep(Duration::from_secs(300));
            beat();
        }
    });
    tidy();
}

/// ¿La sesión anterior se cerró de golpe? Espera como mucho 8 s a que responda Windows.
pub fn unexpected_close() -> Option<String> {
    for _ in 0..80 {
        if let Some(v) = PREVIOUS.get() {
            return v.clone();
        }
        std::thread::sleep(Duration::from_millis(100));
    }
    None
}

/// Cierre normal: se borra la marca para que la próxima vez no parezca un fallo.
pub fn end() {
    let _ = fs::remove_file(flag());
    diag("RetroLimpia se cierra con normalidad");
}

fn powershell(script: &str) -> String {
    let out = crate::suite::ps()
        .arg(format!("[Console]::OutputEncoding=[Text.Encoding]::UTF8;{script}"))
        .creation_flags(0x08000000)
        .output();
    out.map(|o| String::from_utf8_lossy(&o.stdout).trim().chars().take(900).collect())
        .unwrap_or_default()
}
fn since_ps(ms: u128) -> String {
    format!("$d=[DateTimeOffset]::FromUnixTimeMilliseconds({ms}).LocalDateTime;")
}
/// Arranques y apagados de Windows desde la última señal de vida. Con el inicio rápido el contador
/// de tiempo encendido no se reinicia, pero estos eventos siempre quedan.
fn shutdown_since(ms: u128) -> Option<String> {
    if ms == 0 {
        return None;
    }
    let out = powershell(&format!("{}Get-WinEvent -FilterHashtable @(@{{LogName='System';ProviderName='Microsoft-Windows-Kernel-Boot';Id=27;StartTime=$d}},@{{LogName='System';Id=1074,6006,6008;StartTime=$d}},@{{LogName='System';ProviderName='Microsoft-Windows-Kernel-Power';Id=41;StartTime=$d}}) -ErrorAction SilentlyContinue | Sort-Object TimeCreated | Select-Object -First 1 | ForEach-Object {{ [string]$_.Id + ' ' + $_.TimeCreated.ToString('yyyy-MM-dd HH:mm') }}", since_ps(ms)));
    let (id, when) = out.split_once(' ')?;
    let why = match id {
        "27" => "Windows arrancó de nuevo",
        "1074" => "Windows se apagó o reinició",
        "6008" | "41" => "el PC se apagó sin avisar (corte de luz o botón de encendido)",
        _ => "Windows se apagó",
    };
    Some(format!("{why} ({when})"))
}
/// Errores o cuelgues de RetroLimpia que Windows anotó en su registro de aplicaciones.
fn app_errors(ms: u128) -> String {
    powershell(&format!("{}Get-WinEvent -FilterHashtable @{{LogName='Application';Id=1000,1002;StartTime=$d}} -MaxEvents 50 -ErrorAction SilentlyContinue | Where-Object {{ $_.Message -match 'retrolimpia' }} | Select-Object -First 3 | ForEach-Object {{ $_.TimeCreated.ToString('yyyy-MM-dd HH:mm') + ' (' + $_.Id + ') ' + ((($_.Message -split '\\r?\\n') | Select-Object -First 3) -join ' ') }}", since_ps(ms)))
}

/// Restos que ya no sirven: copias de recuperación de versiones anteriores y avisos viejos.
fn tidy() {
    let dir = base();
    let pending = dir.join("actualizacion-pendiente.txt").exists();
    let keep = format!("recovery-{}.exe", env!("CARGO_PKG_VERSION"));
    if let Ok(list) = fs::read_dir(&dir) {
        for e in list.flatten() {
            let name = e.file_name().to_string_lossy().into_owned();
            if !pending && name.starts_with("recovery-") && name.ends_with(".exe") && name != keep {
                let _ = fs::remove_file(e.path());
            }
            if name.starts_with("stop-") {
                let _ = fs::remove_file(e.path());
            }
        }
    }
}

fn tail(path: &PathBuf, lines: usize) -> Option<String> {
    let text = fs::read_to_string(path).ok()?;
    let text = text.trim_start_matches('\u{feff}');
    let all: Vec<&str> = text.lines().collect();
    Some(all[all.len().saturating_sub(lines)..].join("\n"))
}
fn month_logs(dir: PathBuf) -> Option<PathBuf> {
    let mut logs: Vec<_> = fs::read_dir(dir).ok()?.flatten().map(|e| e.path())
        .filter(|p| p.extension().is_some_and(|x| x == "log")).collect();
    logs.sort();
    logs.pop()
}

/// Texto técnico del reporte: lo mismo que se ve en la vista previa antes de enviarlo.
pub fn report_text() -> String {
    let mut out = vec![];
    let mut section = |title: &str, body: Option<String>| {
        if let Some(b) = body.filter(|b| !b.trim().is_empty()) {
            out.push(format!("===== {title} =====\n{b}\n"));
        }
    };
    section("diagnostico.log (aperturas, cierres y pasos lentos)", tail(&base().join("diagnostico.log"), 60));
    section("En marcha ahora", Some(now_text()));
    section("Actividad reciente", month_logs(data().join("logs")).and_then(|p| tail(&p, 40)));
    section("Actividad de la versión 4", month_logs(legacy().join("logs")).and_then(|p| tail(&p, 15)));
    section("Último error interno", tail(&base().join("error-anterior.log"), 20).or_else(|| tail(&base().join("ultimo-error.log"), 20)));
    section("Recuperación del actualizador", tail(&base().join("recovery.log"), 20));
    section("Modo Juego", fs::read_to_string(data().join("modojuego-estado.json")).ok().map(|_| "Hay una sesión de Modo Juego sin restaurar".into()));
    out.join("\n")
}

#[test]
fn dates() {
    assert_eq!(civil(0), (1970, 1, 1));
    assert_eq!(civil(20819), (2027, 1, 1));
    assert_eq!(civil(20453), (2025, 12, 31));
}
