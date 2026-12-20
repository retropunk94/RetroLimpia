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
            info["cierreRaro"] = json!(error.exists());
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
            let mut sys = sysinfo::System::new();
            sys.refresh_processes_specifics(
                sysinfo::ProcessesToUpdate::All,
                true,
                sysinfo::ProcessRefreshKind::nothing().with_exe(sysinfo::UpdateKind::Always),
            );
            let paths = arg.as_array().ok_or("Lista inválida")?;
            Ok(json!(paths.iter().position(|p| p.as_str().is_some_and(
                |s| sys.processes().values().any(|pr| pr
                    .exe()
                    .is_some_and(|e| e.to_string_lossy().eq_ignore_ascii_case(s)))
            ))))
        }
        "start" => auto(arg == true),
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
                    let dir = PathBuf::from(std::env::var_os("ProgramData").ok_or("ProgramData")?)
                        .join("RetroLimpia")
                        .join(folder);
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
                if let Some(w) = a.get_webview_window("main") {
                    let _ = w.close();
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
