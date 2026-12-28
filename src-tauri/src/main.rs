#![cfg_attr(not(test), windows_subsystem = "windows")]
mod space;
mod desktop;
mod diagnostic;
mod inspect;
mod inventory;
mod power;
mod privacy;
mod restore;
mod scan;
mod suite;
#[cfg(test)]
mod updater_lab;
mod updates;
mod delivery;
mod vida;
use serde_json::{json, Value};
use std::sync::Mutex;
use sysinfo::{Disks, ProcessRefreshKind, ProcessesToUpdate, System};
use tauri::Manager;

#[tauri::command]
async fn machine() -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(||{
 let mut s=System::new();s.refresh_cpu_all();s.refresh_memory();
 let disks:Vec<_>=Disks::new_with_refreshed_list().iter().filter(|d|d.total_space()>0).map(|d|json!([d.mount_point(),d.available_space(),d.total_space()])).collect();
 json!({"systemDrive":std::env::var("SystemDrive").ok(),"diagnostic":diagnostic::summary(),"cpu":s.cpus().first().map(|c|c.brand()),"threads":s.cpus().len(),"memory":s.total_memory(),"os":System::long_os_version(),"disks":disks})
 }).await.map_err(|e|e.to_string())
}
#[tauri::command]
async fn vitals(app: tauri::AppHandle) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<Mutex<System>>();
        let mut sys = vida::lock(&state);
        sys.refresh_memory();
        sys.refresh_cpu_usage();
        json!({"cpu":sys.global_cpu_usage(),"used":sys.used_memory(),"total":sys.total_memory()})
    }).await.map_err(|e|e.to_string())
}
#[tauri::command]
async fn pulse(app: tauri::AppHandle) -> Result<Value, String> {
    use tauri::Manager;
    tauri::async_runtime::spawn_blocking(move||{
 let state=app.state::<Mutex<System>>();let mut s=vida::lock(&state);
 s.refresh_memory();s.refresh_cpu_usage();
 s.refresh_processes_specifics(ProcessesToUpdate::All,true,ProcessRefreshKind::nothing().with_memory().with_cpu());
 let cores=s.cpus().len().max(1) as f32;
 let mut rows:Vec<_>=s.processes().values().map(|p|(p.name().to_string_lossy().into_owned(),p.memory(),p.cpu_usage()/cores,p.pid().as_u32())).collect();
 rows.sort_unstable_by_key(|r|std::cmp::Reverse(r.1));
 let count=rows.len();
 json!({"cpu":s.global_cpu_usage(),"used":s.used_memory(),"total":s.total_memory(),"rows":rows,"count":count})
 }).await.map_err(|e|e.to_string())
}
/// Hay algo a medias (limpieza, un módulo que cambia el sistema o una actualización).
pub fn busy() -> bool {
    scan::LOCK.try_lock().is_err() || suite::active() || updates::blocking()
}
#[tauri::command]
fn self_test() -> bool {
    std::env::args().any(|s| s == "--autoprueba")
}
#[tauri::command]
fn finish_test(app: tauri::AppHandle, checks: Vec<bool>) {
    if !self_test() {
        return;
    }
    let ok = checks.len() == 63 && checks.iter().all(|v| *v);
    if let Some(dir) = std::env::var_os("LOCALAPPDATA") {
        let base = std::path::PathBuf::from(dir).join("RetroLimpia5");
        if std::fs::create_dir_all(&base).is_ok() {
            let _ = std::fs::write(
                base.join("autoprueba.json"),
                json!({"ok":ok,"checks":checks,"version":env!("CARGO_PKG_VERSION")}).to_string(),
            );
        }
    }
    app.exit(if ok { 0 } else { 1 });
}
fn main() {
    if std::env::args().nth(1).as_deref() == Some("--rl-apply") {
        delivery::supervise();
        return;
    }
    std::panic::set_hook(Box::new(|error| {
        if let Some(base) = std::env::var_os("LOCALAPPDATA") {
            let dir = std::path::PathBuf::from(base).join("RetroLimpia5");
            if std::fs::create_dir_all(&dir).is_ok() {
                let _ = std::fs::write(dir.join("ultimo-error.log"), error.to_string());
                vida::diag(&format!("Error interno: {error}"));
            }
        }
    }));

    let mut context = tauri::generate_context!();
    if self_test() && std::env::args().any(|a| a == "--compacta") {
        for w in &mut context.config_mut().app.windows {
            w.width = 540.;
            w.height = 390.;
        }
    }
    // Para medir el consumo del panel rápido en pruebas: abrir directamente en él
    if std::env::args().any(|a| a == "--panel") {
        for w in &mut context.config_mut().app.windows {
            w.url = tauri::WebviewUrl::App("index.html".into());
        }
    }
    if std::env::args().any(|a| a == "--graficos-basicos") {
        for w in &mut context.config_mut().app.windows {
            w.additional_browser_args = Some("--disable-gpu --disable-gpu-compositing".to_owned())
        }
    }
    if !self_test() && std::env::args().any(|a| a == "--bandeja") {
        for w in &mut context.config_mut().app.windows {
            w.visible = false;
        }
    }
    tauri::Builder::default()
    .setup(desktop::setup)
 .plugin(tauri_plugin_single_instance::init(|app,_,_|{
 if let Some(w)=app.get_webview_window("main"){let _=w.unminimize();let _=w.show();let _=w.set_focus();}
 }))
        .on_window_event(|win, e| {
            // Minimizar: a dormir (casi sin procesador ni memoria). Restaurar: despierta.
            if let tauri::WindowEvent::Resized(_) = e {
                if let Some(view) = win.get_webview_window("main") {
                    let minimizada = win.is_minimized().unwrap_or(false);
                    static DORMIDA: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
                    if DORMIDA.swap(minimizada, std::sync::atomic::Ordering::SeqCst) != minimizada {
                        desktop::reposo(&view, minimizada);
                    }
                }
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = e {
                // Con una operación a medias no se cierra; con el inicio con Windows activado, la X
                // esconde en la bandeja para que el mantenimiento siga. "Salir" del menú cierra del todo.
                let reason = if busy() { Some("busy") } else if !self_test() && desktop::autostart_on() { Some("tray") } else { None };
                if let Some(reason) = reason {
                    // La interfaz pregunta (o recuerda) si esconder en la bandeja o salir;
                    // si la interfaz no respondiera, "Salir" en el icono de la bandeja siempre cierra.
                    api.prevent_close();
                    let _ = win.show();
                    if let Some(view) = win.get_webview_window("main") {
                        let _ = view.eval(format!("window.rlClosing&&rlClosing('{reason}')"));
                    }
                }
            }
        })
        .manage(Mutex::new(System::new()))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            self_test,finish_test,machine,
            pulse,vitals,space::explore,space::cancel_space,
            scan::scan,
            scan::cancel,
            power::power,
            scan::preview,
            scan::recycle,
            restore::undo_clean,
            inspect::inspect,
            privacy::preferences,
            inventory::inventory,
            inventory::settings,
            desktop::desk,suite::suite_run,suite::suite_cancel,updates::update_result,updates::updates,delivery::apply_ready,delivery::discard_ready
        ])
        .build(context)
        .expect("No se pudo iniciar RetroLimpia")
        .run(|_, event| {
            if matches!(event, tauri::RunEvent::Exit) {
                power::close();
                if !self_test() {
                    vida::end();
                }
            }
        })
}
#[test]
fn versions() {
    for v in ["v4.0.15", "5.1.1-alpha.1", "v6.0.0-beta", "bad"] {
        assert!(!updates::newer(v))
    }
    assert!(!updates::newer("v5.1.1"));
    assert!(updates::newer("v99.0.0"))
}
#[test]
#[ignore = "Requiere RL_FIXTURE"]
fn measure() {
    if let Some(p) = std::env::var_os("RL_FIXTURE") {
        for _ in 0..7 {
            println!(
                "{}",
                scan::bench(&std::path::Path::new(&p).canonicalize().unwrap())
            )
        }
    }
}
