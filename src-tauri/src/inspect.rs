use serde_json::Value;
use std::{
    io::Read,
    os::windows::process::CommandExt,
    process::{Command, Stdio},
    sync::Mutex,
    time::{Duration, Instant},
};
static LOCK: Mutex<()> = Mutex::new(());
fn run() -> Result<Value, String> {
    let _guard = LOCK
        .try_lock()
        .map_err(|_| "Ya hay una revisión en progreso.")?;
    let path =
        std::path::PathBuf::from(std::env::var_os("SystemRoot").ok_or("Windows no disponible")?)
            .join("System32/WindowsPowerShell/v1.0/powershell.exe");
    let mut proc = Command::new(path)
        .args([
            "-NoLogo",
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            include_str!("inspect.ps1"),
        ])
        .creation_flags(0x08000000)
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .stdin(Stdio::null())
        .spawn()
        .map_err(|e| e.to_string())?;
    let output = proc.stdout.take().ok_or("No se pudo leer el inventario")?;
    let reader = std::thread::spawn(move || {
        let mut bytes = Vec::new();
        output
            .take(4_194_304)
            .read_to_end(&mut bytes)
            .map(|_| bytes)
    });
    let start = Instant::now();
    loop {
        if let Some(status) = proc.try_wait().map_err(|e| e.to_string())? {
            if !status.success() {
                return Err(
                    "No se pudo consultar Windows. Comprueba el acceso de lectura a PowerShell."
                        .into(),
                );
            }
            break;
        }
        if start.elapsed() > Duration::from_secs(45) {
            let _ = proc.kill();
            let _ = proc.wait();
            return Err(
                "Windows no respondió en 45 segundos. Intenta la revisión de nuevo.".into(),
            );
        }
        std::thread::sleep(Duration::from_millis(80))
    }
    let bytes = reader
        .join()
        .map_err(|_| "Falló la lectura")?
        .map_err(|e| e.to_string())?;
    serde_json::from_slice(&bytes).map_err(|_| "Windows devolvió datos incompletos.".into())
}
#[tauri::command]
pub async fn inspect() -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(run)
        .await
        .map_err(|e| e.to_string())?
}
#[test]
fn inspect_read_only() {
    let data = run().unwrap();
    for n in [
        "issues", "events", "disks", "graphics", "updates", "screens", "skipped",
    ] {
        println!("{n}: {}", data[n].as_array().unwrap().len());
    }
    println!("Unavailable: {}", data["skipped"]);
}
