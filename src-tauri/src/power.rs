//! A temporary, opt-in Windows power scheme with a write-ahead recovery record.
use serde_json::{json, Value};
use std::{
    fs,
    io::Write,
    os::windows::process::CommandExt,
    path::PathBuf,
    process::Command,
    sync::{
        atomic::{AtomicU64, Ordering},
        Mutex,
    },
};
const HIGH: &str = "8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c";
static LOCK: Mutex<()> = Mutex::new(());
static ACTIVE: AtomicU64 = AtomicU64::new(0);
static NEXT: AtomicU64 = AtomicU64::new(1);
fn guid(v: &str) -> bool {
    v.len() == 36
        && v.bytes().enumerate().all(|(i, c)| {
            if [8, 13, 18, 23].contains(&i) {
                c == b'-'
            } else {
                c.is_ascii_hexdigit()
            }
        })
}
fn command(args: &[&str]) -> Result<String, String> {
    let dir = std::env::var_os("SystemRoot").ok_or("Falta Windows")?;
    let out = Command::new(PathBuf::from(dir).join("System32/powercfg.exe"))
        .creation_flags(0x08000000)
        .args(args)
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err("Windows no permitió consultar o cambiar el plan de energía.".into());
    }
    Ok(String::from_utf8_lossy(&out.stdout).to_ascii_lowercase())
}
fn current() -> Result<String, String> {
    command(&["/getactivescheme"])?
        .split_whitespace()
        .find(|s| guid(s))
        .map(str::to_owned)
        .ok_or("No se pudo identificar el plan activo".into())
}
fn set(id: &str) -> Result<(), String> {
    if !guid(id) {
        return Err("Identificador de plan incorrecto".into());
    }
    command(&["/setactive", id])?;
    if current()? != id {
        return Err("Windows no confirmó el cambio de energía".into());
    }
    Ok(())
}
fn record() -> Result<PathBuf, String> {
    Ok(
        PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or("Sin carpeta local")?)
            .join("RetroLimpia5")
            .join("plan-anterior.txt"),
    )
}
fn action(op: &str, owner: Option<u64>) -> Result<Value, String> {
    let _guard = LOCK.lock().map_err(|_| "Estado de energía ocupado")?;
    if let Some(id) = owner {
        if id == 0 || ACTIVE.load(Ordering::SeqCst) != id {
            return Ok(Value::Null);
        }
    }
    let file = record()?;
    let now = current()?;
    match op {
        "status" => Ok(
            json!({"supported":command(&["/list"])?.contains(HIGH),"high":now==HIGH,"pending":file.exists(),"owned":ACTIVE.load(Ordering::SeqCst)!=0}),
        ),
        "start" => {
            if crate::suite::game_active() {
                return Err("Restaura el modo Juego avanzado primero".into());
            }
            if now == HIGH || !command(&["/list"])?.contains(HIGH) {
                return Err("El plan ya está activo o no está disponible".into());
            }
            fs::create_dir_all(file.parent().unwrap()).map_err(|e| e.to_string())?;
            let mut f = fs::OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(&file)
                .map_err(|_| "Revisa el plan anterior antes de iniciar otra sesión.")?;
            f.write_all(now.as_bytes())
                .and_then(|_| f.sync_all())
                .map_err(|e| e.to_string())?;
            drop(f);
            if current()? != now {
                return Err("El plan cambió antes de iniciar.".into());
            }
            set(HIGH)?;
            let id = NEXT.fetch_add(1, Ordering::SeqCst);
            ACTIVE.store(id, Ordering::SeqCst);
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_secs(1800));
                let _ = action("stop", Some(id));
            });
            Ok(json!(
                "Alto rendimiento activo durante un máximo de 30 minutos."
            ))
        }
        "stop" => {
            let saved = fs::read_to_string(&file)
                .map_err(|_| "No hay un registro de energía accesible.")?;
            if !guid(&saved) {
                return Err("Registro de energía incompleto. Revisa el plan desde Windows.".into());
            }
            let restore = should_restore(&now, &saved);
            if restore {
                set(&saved)?
            }
            fs::remove_file(file).map_err(|e| e.to_string())?;
            ACTIVE.store(0, Ordering::SeqCst);
            Ok(json!(if restore {
                "Plan anterior restaurado."
            } else {
                "Se conservó el plan actual de Windows."
            }))
        }
        _ => Err("Acción desconocida".into()),
    }
}
fn should_restore(now: &str, saved: &str) -> bool {
    now == HIGH && saved != HIGH && guid(saved)
}
pub fn close() {
    // Wait for any start operation to finish before reading its id.
    let id = LOCK
        .lock()
        .ok()
        .map(|_guard| ACTIVE.load(Ordering::SeqCst))
        .unwrap_or(0);
    let _ = action("stop", Some(id));
}
#[tauri::command]
pub async fn power(op: String) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || action(&op, None))
        .await
        .map_err(|e| e.to_string())?
}
#[test]
fn manual_choice_wins() {
    let other = "381b4222-f694-41f0-9685-ff5bb260df2e";
    assert!(should_restore(HIGH, other));
    assert!(!should_restore(other, HIGH));
    assert!(!should_restore(HIGH, "invalid"));
    assert!(!should_restore(HIGH, HIGH));
}
#[test]
fn status_only() {
    assert!(action("status", None).unwrap()["high"].is_boolean())
}

pub fn pending() -> bool {
    record().map(|p| p.exists()).unwrap_or(true)
}
