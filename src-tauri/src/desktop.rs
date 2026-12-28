use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};
use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
    process::Command,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Manager};
use winreg::{enums::*, RegKey};
type R = Result<Value, String>;
fn err(e: impl ToString) -> String {
    e.to_string()
}
#[link(name = "shell32")]
extern "system" {
    fn IsUserAnAdmin() -> i32;
}
fn base() -> Result<PathBuf, String> {
    Ok(
        PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or("Falta LocalAppData")?)
            .join("RetroLimpia5"),
    )
}
fn now() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
}
fn pkg() -> Value {
    serde_json::from_str::<Value>(include_str!("../../package.json")).unwrap()["retrolimpia"]
        .clone()
}
fn read_config(p: &Path) -> R {
    if !p.is_file() || p.metadata().map_err(err)?.len() > 524288 {
        return Err("Configuración inválida".into());
    }
    let mut data: Value = serde_json::from_str(
        fs::read_to_string(p)
            .map_err(err)?
            .trim_start_matches('\u{feff}'),
    )
    .map_err(err)?;
    if let Some(games) = data
        .pointer_mut("/ajustes/misJuegos")
        .and_then(Value::as_array_mut)
    {
        games.retain(|g| {
            g["ruta"].as_str().is_some_and(|s| {
                s.as_bytes().get(1) == Some(&b':')
                    && s.to_lowercase().ends_with(".exe")
                    && Path::new(s).is_file()
            })
        });
    }
    Ok(data)
}
fn auto(on: bool) -> R {
    let key = RegKey::predef(HKEY_CURRENT_USER)
        .create_subkey("Software\\Microsoft\\Windows\\CurrentVersion\\Run")
        .map_err(err)?
        .0;
    let name = "RetroLimpia5";
    if on {
        let path = std::env::current_exe().map_err(err)?;
        let value = format!("\"{}\" --bandeja", path.display());
        key.set_value(name, &value).map_err(err)?;
        Ok(json!(key.get_value::<String, _>(name).ok() == Some(value)))
    } else {
        if let Err(e) = key.delete_value(name) {
            if e.kind() != std::io::ErrorKind::NotFound {
                return Err(err(e));
            }
        }
        Ok(json!(true))
    }
}
pub fn autostart_on() -> bool {
    RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey("Software\\Microsoft\\Windows\\CurrentVersion\\Run")
        .and_then(|k| k.get_value::<String, _>("RetroLimpia5"))
        .is_ok()
}
fn system_exe(name: &str) -> Result<PathBuf, String> {
    Ok(crate::suite::system(name))
}
/// Vuelve a abrir RetroLimpia con permisos de administrador. Windows pregunta (UAC); si la persona
/// dice que no, se abre otra vez sin permisos para que no se quede sin programa.
fn relaunch_admin(app: &AppHandle) -> R {
    if crate::busy() {
        return Err("Termina la operación en curso antes de reiniciar.".into());
    }
    let exe = std::env::current_exe().map_err(err)?;
    let exe = exe.to_string_lossy().replace('\'', "''");
    let pid = std::process::id();
    let script = format!("Wait-Process -Id {pid} -Timeout 30 -ErrorAction SilentlyContinue; try {{ Start-Process -FilePath '{exe}' -Verb RunAs -ErrorAction Stop }} catch {{ Start-Process -FilePath '{exe}' }}");
    crate::suite::ps().arg(script).spawn().map_err(err)?;
    crate::vida::diag("Se reinicia como administrador");
    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(300));
        handle.exit(0);
    });
    Ok(json!(true))
}
const OLD_KEY: &str = "SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\937de2a7-1be0-502c-a12d-660d812639ab";
/// Instalación antigua de la versión 4 que quedó tras migrar (carpeta, entrada en Programas y tarea).
fn legacy_status() -> Value {
    let key = RegKey::predef(HKEY_LOCAL_MACHINE).open_subkey(OLD_KEY).ok();
    let uninstall: Option<String> = key.as_ref().and_then(|k| k.get_value("UninstallString").ok());
    let folder = uninstall.as_deref().and_then(|u| {
        let exe = u.trim_start_matches('"').split('"').next()?;
        Path::new(exe).parent().map(Path::to_path_buf)
    });
    let size = folder.as_deref().map_or(0, dir_size);
    let migrated = base().is_ok_and(|b| b.join("puente-4.ok").exists())
        || crate::delivery::installed();
    json!({"presente": key.is_some(), "migrada": migrated, "carpeta": folder, "bytes": size})
}
fn dir_size(p: &Path) -> u64 {
    let mut total = 0;
    let mut dirs = vec![p.to_path_buf()];
    while let Some(d) = dirs.pop() {
        for e in fs::read_dir(d).into_iter().flatten().flatten() {
            match e.metadata() {
                Ok(m) if m.is_dir() => dirs.push(e.path()),
                Ok(m) => total += m.len(),
                _ => {}
            }
        }
    }
    total
}
/// Quita la versión 4: su desinstalador oficial en silencio, la tarea de recordatorios y la carpeta
/// de datos antigua. Necesita permisos de administrador, así que Windows lo pregunta una vez.
fn legacy_remove() -> R {
    let status = legacy_status();
    if status["presente"] != true || status["migrada"] != true {
        return Err("No hay una instalación antigua que quitar.".into());
    }
    let key = RegKey::predef(HKEY_LOCAL_MACHINE).open_subkey(OLD_KEY).map_err(err)?;
    let uninstall: String = key.get_value("UninstallString").map_err(err)?;
    let exe = uninstall.trim_start_matches('"').split('"').next().unwrap_or_default().to_owned();
    if !exe.to_lowercase().ends_with("uninstall retrolimpia.exe") || !Path::new(&exe).is_file() {
        return Err("El desinstalador antiguo no está donde debería.".into());
    }
    // El paso con permisos va en un archivo para no tener que escapar comillas dentro de Start-Process
    let dir = base()?;
    fs::create_dir_all(&dir).map_err(err)?;
    let step = dir.join("quitar-version-4.ps1");
    let q = |s: &str| s.replace('\'', "''");
    fs::write(&step, format!(
        "$ErrorActionPreference='SilentlyContinue'\r\nschtasks.exe /Delete /F /TN 'RetroLimpia (recordatorios)' | Out-Null\r\n$p = Start-Process -FilePath '{}' -ArgumentList '/S','/allusers' -Wait -PassThru\r\nRemove-Item -LiteralPath (Join-Path $env:ProgramData 'RetroLimpia\\logs') -Recurse -Force\r\nGet-ChildItem -LiteralPath (Join-Path $env:ProgramData 'RetroLimpia') -Directory | Where-Object {{ $_.Name -match '^(actualizacion|reabrir)-' }} | Remove-Item -Recurse -Force\r\nexit $p.ExitCode\r\n",
        q(&exe))).map_err(err)?;
    let ps = system_exe("WindowsPowerShell/v1.0/powershell.exe")?;
    let launcher = format!(
        "$p = Start-Process -FilePath '{}' -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-WindowStyle','Hidden','-File','\"{}\"' -Verb RunAs -Wait -PassThru -ErrorAction Stop; exit $p.ExitCode",
        q(&ps.to_string_lossy()), q(&step.to_string_lossy()));
    let out = crate::suite::ps().arg(launcher).output().map_err(err)?;
    let _ = fs::remove_file(&step);
    let after = legacy_status();
    crate::vida::diag(&format!("Quitar versión 4: código {:?}, sigue instalada: {}", out.status.code(), after["presente"]));
    if after["presente"] == true {
        return Err(if out.status.success() { "Windows no terminó de quitarla. Vuelve a intentarlo.".into() } else { "Se canceló o Windows no dio permiso.".into() });
    }
    Ok(after)
}
fn multipart(out: &mut Vec<u8>, boundary: &str, key: &str, file: &str, mime: &str, data: &[u8]) {
    let f = if file.is_empty() {
        String::new()
    } else {
        format!("; filename=\"{file}\"")
    };
    out.extend_from_slice(format!("--{boundary}\r\nContent-Disposition: form-data; name=\"{key}\"{f}\r\nContent-Type: {mime}\r\n\r\n").as_bytes());
    out.extend_from_slice(data);
    out.extend_from_slice(b"\r\n");
}
fn report(r: Value) -> R {
    let details = pkg();
    let url = details["reportes"]
        .as_str()
        .filter(|u| u.starts_with("https://"))
        .ok_or("Falta el destino de reportes")?;
    let boundary = format!("RL5-{}", now());
    let mut out = vec![];
    let data = json!({"version":env!("CARGO_PKG_VERSION"),"windows":sysinfo::System::long_os_version(),"equipo":crate::diagnostic::summary()["model"],"seccion":r["seccion"],"descripcion":r["descripcion"],"contacto":r["contacto"]});
    multipart(
        &mut out,
        &boundary,
        "datos",
        "",
        "application/json",
        data.to_string().as_bytes(),
    );
    if let Some(log) = r["log"].as_str().filter(|v| !v.is_empty()) {
        if log.len() > 1900000 {
            return Err("Registro demasiado grande".into());
        }
        multipart(
            &mut out,
            &boundary,
            "log",
            "log.txt",
            "text/plain",
            log.as_bytes(),
        )
    }
    if let Some(img) = r["imagen"].as_str() {
        let (fmt, raw) = img.split_once(";base64,").ok_or("Imagen inválida")?;
        let mime = fmt.strip_prefix("data:").ok_or("Imagen inválida")?;
        if !matches!(
            mime,
            "image/png" | "image/jpeg" | "image/webp" | "image/gif"
        ) || raw.len() > 9800000
        {
            return Err("Formato o tamaño inválido".into());
        }
        let bytes = STANDARD.decode(raw).map_err(err)?;
        if bytes.len() > 7340032 {
            return Err("Límite de 7 MB".into());
        }
        multipart(
            &mut out,
            &boundary,
            "captura",
            &format!("captura.{}", &mime[6..]),
            mime,
            &bytes,
        );
    }
    out.extend_from_slice(format!("--{boundary}--\r\n").as_bytes());
    let agent: ureq::Agent = ureq::Agent::config_builder()
        .max_redirects(0)
        .timeout_global(Some(Duration::from_secs(50)))
        .build()
        .into();
    agent
        .post(url)
        .header(
            "Content-Type",
            format!("multipart/form-data; boundary={boundary}"),
        )
        .send(out.as_slice())
        .map_err(err)?
        .body_mut()
        .read_json()
        .map_err(err)
}
fn desktop(app: AppHandle, op: &str, arg: Value) -> R {
    let s = arg.as_str().unwrap_or_default();
    let win = app.get_webview_window("main").ok_or("Sin ventana")?;
    if crate::self_test() && !matches!(op, "support" | "info" | "data" | "saved" | "games" | "test") {
        return Err("Autoprueba".into());
    }
    match op {
        "support" => {
            let info = pkg();
            Ok(json!({"kofi": info["kofi"], "paypal": info["paypal"], "stripe": info["stripe"]}))
        }
        "info" => {
            let mut info = pkg();
            info["reportes"] = json!(info["reportes"].is_string());
            info["version"] = json!(env!("CARGO_PKG_VERSION"));
            info["esAdmin"] = json!(unsafe { IsUserAnAdmin() != 0 });
            info["equipo"] = json!(sysinfo::System::host_name());
            let mut sys = sysinfo::System::new();
            sys.refresh_memory();
            info["equipoLimitado"] = json!(sys.total_memory() < 5 * 1024u64.pow(3));
            info["juegoActivo"] = json!(crate::suite::game_active());
            let error = base()?.join("ultimo-error.log");
            let golpe = if crate::self_test() { None } else { crate::vida::unexpected_close() };
            info["cierreRaro"] = json!(error.exists() || golpe.is_some());
            info["cierreDetalle"] = json!(golpe);
            if !crate::self_test() && error.exists() {
                let _ = fs::rename(error, base()?.join("error-anterior.log"));
            }
            info["test"] = json!(crate::self_test());
            info["windows"] = json!(sysinfo::System::long_os_version());
            Ok(info)
        }
        "data" => {
            let data = match s {
                "bloatware" => include_str!("../../data/bloatware.json"),
                "inicio" => include_str!("../../data/inicio.json"),
                "protegidos" => include_str!("../../data/protegidos.json"),
                "novedades" => include_str!("../../data/novedades.json"),
                _ => return Err("Catálogo desconocido".into()),
            };
            serde_json::from_str(data.trim_start_matches('\u{feff}')).map_err(err)
        }
        "bridge" => Ok(json!(std::env::args().any(|a| a == "--migrar-4"))),
        "bridgeReady" if std::env::args().any(|a| a == "--migrar-4") => {
            let dir = base()?;
            fs::create_dir_all(&dir).map_err(err)?;
            let mut f = fs::OpenOptions::new().write(true).create_new(true)
                .open(dir.join("puente-4.ok")).map_err(err)?;
            let keys = arg["keys"].as_array().ok_or("Sin preferencias")?;
            writeln!(f, "{} {} {}", env!("CARGO_PKG_VERSION"), keys.len(), arg["existing"]).map_err(err)?;
            f.sync_all().map_err(err)?;
            Ok(json!(true))
        }
        "saved" => {
            let path = PathBuf::from(std::env::var_os("APPDATA").ok_or("Falta AppData")?)
                .join("RetroLimpia/ajustes.json");
            Ok(read_config(&path).unwrap_or(json!({})))
        }
        "games" => {
            // Se llama cada 15 s para el Modo Juego automático: se reutiliza la lista y solo se
            // pregunta la ruta de los procesos nuevos (preguntarla a todos cada vez costaba procesador).
            static SYS: std::sync::OnceLock<std::sync::Mutex<sysinfo::System>> = std::sync::OnceLock::new();
            let mut sys = crate::vida::lock(SYS.get_or_init(|| std::sync::Mutex::new(sysinfo::System::new())));
            sys.refresh_processes_specifics(
                sysinfo::ProcessesToUpdate::All,
                true,
                sysinfo::ProcessRefreshKind::nothing().with_exe(sysinfo::UpdateKind::OnlyIfNotSet),
            );
            let paths = arg.as_array().ok_or("Lista inválida")?;
            Ok(json!(paths.iter().position(|p| p.as_str().is_some_and(
                |s| sys.processes().values().any(|pr| pr
                    .exe()
                    .is_some_and(|e| e.to_string_lossy().eq_ignore_ascii_case(s)))
            ))))
        }
        "start" => auto(arg == true),
        "report" => Ok(json!(crate::vida::report_text())),
        "autostartOn" => Ok(json!(autostart_on())),
        "memoria" => memoria(&app, arg == true),
        "admin" => relaunch_admin(&app),
        "legacy" => Ok(legacy_status()),
        "legacyRemove" => legacy_remove(),
        "send" => report(arg),
        "capture" | "exe" | "import" => {
            let (title, ext) = match op {
                "capture" => ("Imagen", vec!["png", "jpg", "jpeg", "webp", "gif"]),
                "exe" => ("Juego", vec!["exe"]),
                _ => ("Configuración", vec!["json"]),
            };
            let Some(path) = rfd::FileDialog::new().add_filter(title, &ext).pick_file() else {
                return Ok(Value::Null);
            };
            let suffix = path
                .extension()
                .unwrap_or_default()
                .to_string_lossy()
                .to_lowercase();
            if !ext.contains(&suffix.as_str()) {
                return Err("Tipo de archivo incorrecto".into());
            }
            let name = path.file_stem().unwrap_or_default().to_string_lossy();
            if op == "exe" {
                return Ok(json!({"nombre":name,"ruta":path}));
            }
            if op == "import" {
                return read_config(&path);
            }
            if path.metadata().map_err(err)?.len() > 7340032 {
                return Err("Máximo 7 MB".into());
            }
            Ok(
                json!({"nombre":name,"dataUrl":format!("data:image/{};base64,{}",if suffix=="jpg"{"jpeg"}else{&suffix},STANDARD.encode(fs::read(path).map_err(err)?))}),
            )
        }
        "export" => {
            let Some(path) = rfd::FileDialog::new()
                .add_filter("JSON", &["json"])
                .set_file_name("RetroLimpia-configuracion.json")
                .save_file()
            else {
                return Ok(Value::Null);
            };
            if path
                .extension()
                .is_none_or(|e| !e.eq_ignore_ascii_case("json"))
            {
                return Err("Usa la extensión .json".into());
            }
            fs::write(&path, serde_json::to_vec_pretty(&arg).map_err(err)?).map_err(err)?;
            Ok(json!({"ruta":path}))
        }
        "save" => {
            let dir = app.path().document_dir().map_err(err)?.join("RetroLimpia");
            fs::create_dir_all(&dir).map_err(err)?;
            let path = dir.join(format!("Informe-{}.html", now()));
            let mut f = fs::File::create_new(&path).map_err(err)?;
            write!(f,"<meta charset=utf-8><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none';style-src 'unsafe-inline';img-src data:\">{s}").map_err(err)?;
            Ok(json!(path))
        }
        "open" | "folder" | "reveal" => {
            let mut cmd = Command::new(
                PathBuf::from(std::env::var_os("SystemRoot").ok_or("Windows")?)
                    .join("explorer.exe"),
            );
            match op {
                "open" => {
                    if !(s.starts_with("https://")
                        || s == "ms-windows-store://pdp/?ProductId=9NBLGGH4NNS1")
                        || s.contains(['"', '\n', '\r'])
                    {
                        return Err("Enlace no admitido".into());
                    }
                    cmd.arg(s);
                }
                "folder" => {
                    let folder = match s {
                        "cuarentena" => "Cuarentena",
                        "drivers" => "RespaldoDrivers",
                        "informes" => "Informes",
                        "logs" => "logs",
                        _ => return Err("Carpeta inválida".into()),
                    };
                    // La carpeta nueva; si está vacía y la versión 4 dejó algo, se abre la antigua
                    let dir = crate::vida::data().join(folder);
                    let old = crate::vida::legacy().join(folder);
                    let empty = fs::read_dir(&dir).map_or(true, |mut d| d.next().is_none());
                    let dir = if empty && old.is_dir() { old } else { dir };
                    fs::create_dir_all(&dir).map_err(err)?;
                    cmd.arg(dir);
                }
                _ => {
                    if s.as_bytes().get(1) != Some(&b':')
                        || !Path::new(s).is_absolute()
                        || !Path::new(s).exists()
                    {
                        return Ok(json!(false));
                    }
                    cmd.arg("/select,").arg(s);
                }
            };
            cmd.spawn().map_err(err)?;
            Ok(json!(true))
        }
        "window" => {
            match s {
                "min" => win.minimize(),
                "max" => {
                    if win.is_maximized().map_err(err)? {
                        win.unmaximize()
                    } else {
                        win.maximize()
                    }
                }
                "close" => win.close(),
                "hide" => win.hide(),
                "quit" => {
                    if crate::busy() {
                        return Err("Termina la operación en curso antes de salir.".into());
                    }
                    app.exit(0);
                    Ok(())
                }
                _ => return Err("Acción inválida".into()),
            }
            .map_err(err)?;
            Ok(Value::Null)
        }
        "notice" => {
            if let Some(t) = app.tray_by_id("rl") {
                let _ = t.set_tooltip(Some(&s.chars().take(110).collect::<String>()));
            }
            Ok(Value::Null)
        }
        _ => Err("Acción no disponible".into()),
    }
}
// Minimizado o en la bandeja: WebView2 deja de dibujar y suelta casi toda su memoria; al volver la recupera sola
pub fn reposo(w: &tauri::WebviewWindow, dormir: bool) {
    let _ = w.with_webview(move |v| unsafe {
        use webview2_com::Microsoft::Web::WebView2::Win32::{
            ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
        };
        use windows_core::Interface;
        let c = v.controller();
        // Sin esto, minimizar no cuenta como "oculto" y la página sigue trabajando como si se viera
        let _ = c.SetIsVisible(!dormir);
        if let Ok(core) = c.CoreWebView2() {
            if let Ok(c19) = core.cast::<ICoreWebView2_19>() {
                let _ = c19.SetMemoryUsageTargetLevel(if dormir {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
                } else {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
                });
            }
        }
    });
}
fn memoria(app: &AppHandle, baja: bool) -> R {
    if let Some(w) = app.get_webview_window("main") {
        reposo(&w, baja);
    }
    Ok(json!(true))
}
#[tauri::command]
pub async fn desk(app: AppHandle, op: String, arg: Value) -> R {
    tauri::async_runtime::spawn_blocking(move || desktop(app, &op, arg))
        .await
        .map_err(err)?
}
pub fn setup(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    if crate::self_test() {
        return Ok(());
    }
    crate::vida::start();
    use tauri::{
        menu::MenuBuilder,
        tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    };
    let menu = MenuBuilder::new(app)
        .text("show", "Abrir RetroLimpia")
        .text("hide", "Ocultar en la bandeja")
        .text("quit", "Salir")
        .build()?;
    let show = |a: &AppHandle| {
        if let Some(w) = a.get_webview_window("main") {
            let _ = w.show();
            let _ = w.unminimize();
            let _ = w.set_focus();
        }
    };
    let tray = TrayIconBuilder::with_id("rl")
        .icon(app.default_window_icon().unwrap().clone())
        .tooltip("RetroLimpia 6")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(move |a, e| match e.id().as_ref() {
            "show" => show(a),
            "hide" => {
                if let Some(w) = a.get_webview_window("main") {
                    let _ = w.hide();
                }
            }
            "quit" => {
                if crate::busy() {
                    show(a);
                } else {
                    a.exit(0);
                }
            }
            _ => {}
        })
        .on_tray_icon_event(move |t, e| {
            if matches!(
                e,
                TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Up,
                    ..
                }
            ) {
                show(t.app_handle())
            }
        })
        .build(app);
    if tray.is_err() {
        show(app.handle())
    }
    Ok(())
}
