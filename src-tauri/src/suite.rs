use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};
use std::{
    io::{BufRead, BufReader, Write},
    os::windows::process::CommandExt,
    path::PathBuf,
    process::{Command, Stdio},
    sync::{
        atomic::{AtomicUsize, Ordering},
        Mutex,
    },
    time::{Duration, Instant},
};
use tauri::ipc::Channel;
static CANCEL: AtomicUsize = AtomicUsize::new(0);
static ACTIVE: AtomicUsize = AtomicUsize::new(0);
static PROGRAMS: Mutex<Vec<Value>> = Mutex::new(vec![]);
static ITEMS: Mutex<Vec<Value>> = Mutex::new(vec![]);
pub fn active() -> bool {
    ACTIVE.load(Ordering::SeqCst) > 0
}
pub fn system(name: &str) -> PathBuf {
    let base = PathBuf::from(std::env::var_os("SystemRoot").expect("SystemRoot"));
    let dir = if cfg!(target_arch = "x86") && base.join("Sysnative").exists() {
        "Sysnative"
    } else {
        "System32"
    };
    base.join(dir).join(name)
}
pub fn ps() -> Command {
    let mut p = Command::new(system("WindowsPowerShell/v1.0/powershell.exe"));
    p.creation_flags(0x08000000)
        .args(["-NoLogo", "-NoProfile", "-NonInteractive", "-Command"]);
    p
}
macro_rules! module {
    ($n:literal) => {
        include_str!(concat!("../../scripts/", $n, ".ps1"))
    };
}
fn code(name: &str, action: &str) -> Result<(&'static str, bool), String> {
    Ok(match (name, action) {
        ("programas", "") => (module!("programas"), true),
        ("hardware", "") => (module!("hardware"), true),
        ("reinicios", "") => (module!("reinicios"), true),
        ("restos", "") => (module!("restos"), true),
        ("residuos", "") => (module!("residuos"), true),
        ("desinstalar", "") => (module!("desinstalar"), false),
        ("cuarentena", "listar" | "mover" | "restaurar" | "purgar") => {
            (module!("cuarentena"), action == "listar")
        }
        ("inicio", "listar" | "cambiar") => (module!("inicio"), action == "listar"),
        ("procesos", "listar" | "terminar") => (module!("procesos"), action == "listar"),
        ("restauracion", "listar" | "crear" | "abrir") => {
            (module!("restauracion"), action == "listar")
        }
        ("segundavida", "analizar" | "aplicar" | "restaurar") => {
            (module!("segundavida"), action == "analizar")
        }
        ("privacidad", "listar" | "aplicar" | "restaurar") => {
            (module!("privacidad"), action == "listar")
        }
        ("modojuego", "listar" | "estado" | "activar" | "restaurar") => {
            (module!("modojuego"), matches!(action, "listar" | "estado"))
        }
        ("drivers", "revisar" | "respaldar" | "reparar") => {
            (module!("drivers"), action == "revisar")
        }
        ("limpieza", "analizar" | "limpiar") => (module!("limpieza"), action == "analizar"),
        ("actualizaciones", "buscar" | "instalarWU" | "instalar" | "winget") => {
            (module!("actualizaciones"), action == "buscar")
        }
        _ => return Err("Operación desconocida".into()),
    })
}
fn body(script: &str) -> String {
    let s = script.trim_start_matches('\u{feff}').replace(
        r#". "$PSScriptRoot\common.ps1""#,
        module!("common").trim_start_matches('\u{feff}'),
    );
    format!("& {{\n{s}\n}} -P ([Console]::In.ReadLine())")
}
/// Hay una sesión de Modo Juego sin restaurar: la de esta versión o una antigua de ProgramData
/// que todavía no se trajo (los módulos la traen y apuntan su fecha en un archivo `.antiguo`).
pub fn game_active() -> bool {
    use std::os::windows::fs::MetadataExt;
    const NAME: &str = "modojuego-estado.json";
    if crate::vida::data().join(NAME).exists() {
        return true;
    }
    let Ok(old) = std::fs::metadata(crate::vida::legacy().join(NAME)) else { return false };
    let mark = std::fs::read_to_string(crate::vida::data().join(format!("{NAME}.antiguo"))).unwrap_or_default();
    mark.trim() != old.last_write_time().to_string()
}
fn check(name: &str, p: &mut Value) -> Result<(), String> {
    if !p.is_object() || p.to_string().len() > 4_194_304 {
        return Err("Parámetros inválidos".into());
    }
    if name == "desinstalar" || name == "residuos" {
        let apps = crate::vida::lock(&PROGRAMS);
        let selected = apps
            .iter()
            .find(|v| {
                if name == "desinstalar" {
                    v["id"].is_string() && v["id"] == p["id"]
                } else {
                    ["nombre", "editor", "carpeta", "clave"]
                        .iter()
                        .all(|&k| v[k] == p[k])
                }
            })
            .ok_or("Vuelve a leer la lista de programas.")?;
        if name == "desinstalar" {
            let mut item = selected.clone();
            item["permitirVentana"] = json!(p["permitirVentana"] == true);
            *p = item;
        }
    }
    if name == "cuarentena" && p["accion"] == "mover" {
        let allowed = crate::vida::lock(&ITEMS);
        for i in p["items"].as_array().ok_or("Faltan elementos")? {
            if !i["ruta"].is_string()
                || !allowed
                    .iter()
                    .any(|v| v["ruta"] == i["ruta"] && v["tipo"] == i["tipo"])
            {
                return Err("Repite el análisis de restos.".into());
            }
        }
    }
    if name == "cuarentena"
        && p["accion"] == "restaurar"
        && !p["id"].as_str().is_some_and(|id| {
            id.len() >= 16 && id.len() <= 22 && id.bytes().all(|c| c.is_ascii_digit() || c == b'-')
        })
    {
        return Err("Lote inválido".into());
    }
    if name == "cuarentena"
        && p["accion"] == "purgar"
        && !matches!(p["dias"].as_u64(), Some(1..=365))
    {
        return Err("Plazo inválido".into());
    }
    if name == "modojuego" && p["accion"] == "activar" && crate::power::pending() {
        return Err("Restaura primero la energía del panel rápido".into());
    }
    if name == "actualizaciones"
        && p["accion"] == "winget"
        && p["ids"].as_array().is_some_and(|ids| {
            ids.iter().any(|id| {
                !id.as_str().is_some_and(|v| {
                    !v.starts_with('-')
                        && v.chars()
                            .all(|c| c.is_ascii_alphanumeric() || "._-+".contains(c))
                })
            })
        })
    {
        return Err("Identificador de aplicación inválido".into());
    }
    Ok(())
}
struct Job;
impl Drop for Job {
    fn drop(&mut self) {
        ACTIVE.fetch_sub(1, Ordering::SeqCst);
    }
}
pub fn run(name: &str, mut p: Value, progress: Option<Channel<Value>>) -> Result<Value, String> {
    let action = p["accion"].as_str().unwrap_or("").to_owned();
    let (script, read) = code(name, &action)?;
    if crate::self_test() && !read {
        return Err("Autoprueba de solo lectura".into());
    }
    check(name, &mut p)?;
    let _lock = if read {
        None
    } else {
        Some(
            crate::scan::LOCK
                .try_lock()
                .map_err(|_| "Hay otro cambio en curso.")?,
        )
    };
    ACTIVE.fetch_add(1, Ordering::SeqCst);
    let _job = Job;
    let _doing = crate::vida::doing(if action.is_empty() { name.to_owned() } else { format!("{name}/{action}") });
    let generation = CANCEL.load(Ordering::SeqCst);
    // Only cleanup polls a cancellation flag. Never kill a write while services are stopped.
    struct StopFlag(Option<PathBuf>);
    impl Drop for StopFlag {
        fn drop(&mut self) {
            if let Some(path) = &self.0 {
                let _ = std::fs::remove_file(path);
            }
        }
    }
    let mut command = ps();
    command.env_remove("RL_STOP_FILE");
    let mut flag = StopFlag(None);
    if name == "limpieza" && !read {
        let dir = PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or("Falta LocalAppData")?)
            .join("RetroLimpia5");
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        let nonce = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default().as_nanos();
        let path = dir.join(format!("stop-{}-{nonce}", std::process::id()));
        command.env("RL_STOP_FILE", &path);
        flag.0 = Some(path);
    }
    let mut child = command
        .arg(body(script))
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| e.to_string())?;
    let input = STANDARD.encode(p.to_string());
    let mut pipe = child.stdin.take().unwrap();
    std::thread::spawn(move || {
        let _ = writeln!(pipe, "{input}");
    });
    let stream = child.stdout.take().unwrap();
    let tag = name.to_string();
    let (tx, rx) = std::sync::mpsc::channel();
    std::thread::spawn(move || {
        for line in BufReader::new(stream).lines().map_while(Result::ok) {
            if let Some(data) = line.strip_prefix("@@RESULT ") {
                let _ = tx.send(serde_json::from_str::<Value>(data));
                break;
            }
            if let Some(c) = &progress {
                if let Some((kind, data)) = line.split_once(' ') {
                    if let Ok(mut v) = serde_json::from_str::<Value>(data) {
                        if kind == "@@LOG" {
                            v = json!({"log":v})
                        } else if kind != "@@PROGRESS" || !v.is_object() {
                            continue;
                        }
                        v["script"] = json!(tag);
                        let _ = c.send(v);
                    }
                }
            }
        }
    });
    let start = Instant::now();
    let mut notified = false;
    let result = loop {
        if !notified && generation != CANCEL.load(Ordering::SeqCst) {
            if let Some(path) = &flag.0 {
                notified = std::fs::File::create_new(path).is_ok() || path.is_file();
            }
        }
        if read
            && (generation != CANCEL.load(Ordering::SeqCst)
                || start.elapsed() > Duration::from_secs(420))
        {
            let _ = child.kill();
            let _ = child.wait();
            return Err(if generation != CANCEL.load(Ordering::SeqCst) {
                "CANCELADO"
            } else {
                "Se agotó el tiempo de lectura"
            }
            .into());
        }
        match rx.recv_timeout(Duration::from_millis(100)) {
            Ok(r) => break r.map_err(|_| "Respuesta incompleta de Windows")?,
            Err(std::sync::mpsc::RecvTimeoutError::Timeout) => continue,
            Err(_) => {
                let _ = child.wait();
                return Err(format!("Windows no completó {name}. Comprueba permisos y disponibilidad de PowerShell."));
            }
        }
    };
    std::thread::spawn(move || {
        let _ = child.wait();
    });
    if name == "programas" {
        *crate::vida::lock(&PROGRAMS) = ["programas", "apps"]
            .iter()
            .flat_map(|&k| result[k].as_array().into_iter().flatten().cloned())
            .collect()
    }
    if let Some(items) = result["restos"].as_array() {
        let mut all = crate::vida::lock(&ITEMS);
        if all.len() > 30000 {
            all.clear()
        }
        all.extend(items.iter().cloned())
    }
    Ok(result)
}
#[tauri::command]
pub async fn suite_run(
    name: String,
    params: Value,
    progress: Channel<Value>,
) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || run(&name, params, Some(progress)))
        .await
        .map_err(|e| e.to_string())?
}
#[tauri::command]
pub fn suite_cancel() {
    CANCEL.fetch_add(1, Ordering::SeqCst);
}
#[test]
fn guardrails() {
    assert!(code("cmd", "").is_err());
    assert!(code("drivers", "remove").is_err());
    assert!(check("desinstalar", &mut json!({"id":"bogus"})).is_err());
    assert!(check(
        "cuarentena",
        &mut json!({"accion":"mover","items":[{"ruta":"C:\\"}]})
    )
    .is_err());
    assert!(check("cuarentena", &mut json!({"accion":"restaurar","id":"../"})).is_err());
}
#[test]
fn module_syntax() {
    for (n, a) in [
        ("programas", ""),
        ("desinstalar", ""),
        ("residuos", ""),
        ("restos", ""),
        ("reinicios", ""),
        ("hardware", ""),
        ("limpieza", "analizar"),
        ("actualizaciones", "buscar"),
        ("drivers", "revisar"),
        ("procesos", "listar"),
        ("restauracion", "listar"),
        ("inicio", "listar"),
        ("privacidad", "listar"),
        ("segundavida", "analizar"),
        ("modojuego", "estado"),
        ("cuarentena", "listar"),
    ] {
        let script = body(code(n, a).unwrap().0);
        assert!(
            script.encode_utf16().count() + script.matches('"').count() < 32500,
            "{n}"
        );
        let mut child=ps().arg("$e=$null;[void][System.Management.Automation.Language.Parser]::ParseInput([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::In.ReadLine())),[ref]$null,[ref]$e);exit $e.Count").stdin(Stdio::piped()).spawn().unwrap();
        writeln!(child.stdin.take().unwrap(), "{}", STANDARD.encode(script)).unwrap();
        assert!(child.wait().unwrap().success(), "{n}")
    }
}
#[test]
#[ignore]
fn module_reads() {
    for (n, a, k) in [
        ("modojuego", "estado", "activo"),
        ("inicio", "listar", "elementos"),
        ("procesos", "listar", "procesos"),
        ("privacidad", "listar", "ajustes"),
        ("segundavida", "analizar", "mejoras"),
        ("programas", "", "programas"),
        ("drivers", "revisar", "drivers"),
        ("limpieza", "analizar", "categorias"),
        ("cuarentena", "listar", "lotes"),
        ("restauracion", "listar", "puntos"),
        ("hardware", "", "cpu"),
        ("reinicios", "", "eventos"),
        ("restos", "", "restos"),
    ] {
        let r = run(n, json!({"accion":a}), None).unwrap();
        println!(
            "{n} {:?}",
            r.as_object().unwrap().keys().collect::<Vec<_>>()
        );
        assert!(!r[k].is_null(), "{n}");
    }
}
