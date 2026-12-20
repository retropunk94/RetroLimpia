//! Per-user NSIS delivery. The previous executable doubles as a short-lived supervisor.
use crate::updates::{newer, ARCH, KEY};
use base64::{engine::general_purpose::STANDARD, Engine};
use minisign_verify::{PublicKey, Signature};
use serde_json::{json, Value};
use std::{
    fs,
    io::Write,
    os::windows::fs::OpenOptionsExt,
    path::{Path, PathBuf},
    process::Command,
    sync::Mutex,
    thread::sleep,
    time::{Duration, Instant},
};
use winreg::{enums::*, RegKey};
const VER: &str = env!("CARGO_PKG_VERSION");
const UNINSTALL: &str = r"Software\Microsoft\Windows\CurrentVersion\Uninstall\RetroLimpia 5";
struct Package {
    version: String,
    sig: String,
    data: Vec<u8>,
    notes: String,
}
static READY: Mutex<Option<Package>> = Mutex::new(None);
fn err(e: impl ToString) -> String {
    e.to_string()
}
fn base() -> Result<PathBuf, String> {
    let p = PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or("Falta LocalAppData")?)
        .join("RetroLimpia5");
    fs::create_dir_all(&p).map_err(err)?;
    Ok(p)
}
fn registry() -> std::io::Result<RegKey> {
    RegKey::predef(HKEY_CURRENT_USER).open_subkey(UNINSTALL)
}
fn target() -> Option<PathBuf> {
    let loc: String = registry().ok()?.get_value("InstallLocation").ok()?;
    let root = PathBuf::from(loc.trim_matches('"'));
    if !root.is_absolute() || !root.join("uninstall.exe").is_file() {
        return None;
    }
    Some(root.join("retrolimpia-next.exe"))
}
fn registered() -> Option<String> {
    registry().ok()?.get_value("DisplayVersion").ok()
}
pub fn installed() -> bool {
    registered().as_deref() == Some(VER)
        && target().is_some_and(|p| std::env::current_exe().is_ok_and(|e| e == p))
}
fn decode(s: &str) -> Result<String, String> {
    String::from_utf8(STANDARD.decode(s.trim()).map_err(err)?).map_err(err)
}
fn verify(ver: &str, sig: &str, data: &[u8]) -> Result<(), String> {
    if !newer(ver) || ver.starts_with('v') {
        return Err("Versión no válida".into());
    }
    let key = PublicKey::decode(&decode(KEY)?).map_err(err)?;
    let signature = Signature::decode(&decode(sig)?).map_err(err)?;
    key.verify(data, &signature, true).map_err(err)?;
    for field in [
        format!("version:{ver}"),
        format!("file:RetroLimpia-{ver}-{ARCH}-setup.exe"),
    ] {
        if !signature.trusted_comment().split('\t').any(|s| s == field) {
            return Err("Firma de otra versión o arquitectura".into());
        }
    }
    Ok(())
}
pub fn blocked(ver: &str) -> bool {
    base().is_ok_and(|d| fs::read_to_string(d.join("failed-release")).is_ok_and(|v| v == ver))
}
pub fn stage(version: String, sig: String, data: Vec<u8>, notes: String) -> Result<Value, String> {
    verify(&version, &sig, &data)?;
    let result = json!({"version":version,"available":true,"signed":true,"ready":true});
    *READY.lock().map_err(err)? = Some(Package {
        version,
        sig,
        data,
        notes: notes.chars().take(300).collect(),
    });
    Ok(result)
}
#[tauri::command]
pub fn discard_ready() {
    if let Ok(mut p) = READY.lock() {
        *p = None;
    }
}
fn helper(d: &Path) -> PathBuf {
    d.join(format!("recovery-{VER}.exe"))
}
const RECEIPT: &str = "actualizacion-pendiente.txt";
pub fn failure_notice(path: &Path) -> Option<String> {
    let notice = path.with_extension("failure");
    let version = fs::read_to_string(&notice).ok()?;
    let _ = fs::remove_file(notice);
    Some(format!("No se completó la actualización a {version}. Sigues en {VER}. Puedes reintentar desde Ajustes."))
}
#[tauri::command]
pub fn apply_ready(app: tauri::AppHandle, automatic: bool) -> Result<(), String> {
    let _guard = crate::scan::LOCK
        .try_lock()
        .map_err(|_| "Hay una tarea activa")?;
    if !installed()
        || crate::self_test()
        || crate::power::pending()
        || crate::suite::game_active()
        || crate::suite::active()
    {
        return Err("Esperando a que terminen las tareas".into());
    }
    let mut pending = READY.lock().map_err(err)?;
    let pkg = pending.as_ref().ok_or("No hay descarga pendiente")?;
    if automatic && blocked(&pkg.version) {
        return Err("Instalación automática suspendida".into());
    }
    let d = base()?;
    let receipt = d.join(RECEIPT);
    let exe = std::env::current_exe().map_err(err)?;
    let backup = helper(&d);
    if backup.exists() {
        fs::remove_file(&backup).map_err(err)?;
    }
    fs::copy(&exe, &backup).map_err(err)?;
    let setup = d.join("verified-update.exe");
    if setup.exists() {
        fs::remove_file(&setup).map_err(err)?;
    }
    let mut f = fs::File::create_new(&setup).map_err(err)?;
    f.write_all(&pkg.data).map_err(err)?;
    f.sync_all().map_err(err)?;
    drop(f);
    fs::write(receipt.with_extension("notes"), &pkg.notes).map_err(err)?;
    fs::write(&receipt, &pkg.version).map_err(err)?;
    let mut cmd = Command::new(&backup);
    cmd.arg("--rl-apply").arg(&pkg.version).arg(&pkg.sig);
    if std::env::args().any(|s| s == "--bandeja") {
        cmd.arg("--bandeja");
    }
    if let Err(e) = cmd.spawn() {
        let _ = fs::remove_file(receipt);
        return Err(err(e));
    }
    *pending = None;
    app.exit(0);
    Ok(())
}
fn launch(exe: &Path) -> std::io::Result<std::process::Child> {
    let mut cmd = Command::new(exe);
    if std::env::args().any(|s| s == "--bandeja") {
        cmd.arg("--bandeja");
    }
    cmd.spawn()
}
fn replace_previous(exe: &Path, backup: &Path) -> std::io::Result<()> {
    let tmp = exe.with_extension("rl-recover");
    if tmp.exists() {
        fs::remove_file(&tmp)?;
    }
    fs::copy(backup, &tmp)?;
    fs::rename(tmp, exe)?;
    RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey_with_flags(UNINSTALL, KEY_SET_VALUE)?
        .set_value("DisplayVersion", &VER)
}
fn run_supervisor() -> Result<(), String> {
    let d = base()?;
    let backup = helper(&d);
    if std::env::current_exe().map_err(err)? != backup || registered().as_deref() != Some(VER) {
        return Err("Origen desconocido".into());
    }
    let exe = target().ok_or("Instalación desconocida")?;
    let mut args = std::env::args().skip(2);
    let version = args.next().ok_or("Versión")?;
    let sig = args.next().ok_or("Firma")?;
    let receipt = d.join(RECEIPT);
    let setup = d.join("verified-update.exe");
    if fs::read_to_string(&receipt).map_err(err)? != version
        || fs::read(&exe).map_err(err)? != fs::read(&backup).map_err(err)?
    {
        return Err("Origen modificado".into());
    }
    let start = Instant::now();
    while fs::OpenOptions::new().write(true).open(&exe).is_err() {
        if start.elapsed() > Duration::from_secs(30) {
            return Err("La aplicación sigue abierta".into());
        }
        sleep(Duration::from_millis(200));
    }
    let mut changed = false;
    let result = (|| -> Result<(), String> {
        let lock = fs::OpenOptions::new()
            .read(true)
            .share_mode(1)
            .open(&setup)
            .map_err(err)?;
        verify(&version, &sig, &fs::read(&setup).map_err(err)?)?;
        let mut installer = Command::new(&setup)
            .args(["/S", "/UPDATE"])
            .spawn()
            .map_err(err)?;
        changed = true;
        let status = installer.wait().map_err(err)?;
        drop(lock);
        if !status.success() || registered().as_deref() != Some(&version) {
            return Err("Instalación incompleta".into());
        }
        let mut child = launch(&exe).map_err(err)?;
        let started = Instant::now();
        loop {
            if !receipt.exists() {
                return Ok(());
            }
            if child.try_wait().map_err(err)?.is_some() {
                return Err("No abrió la aplicación".into());
            }
            if started.elapsed() > Duration::from_secs(100) {
                // Never terminate an interactive process to force a rollback.
                fs::write(d.join("failed-release"), &version).map_err(err)?;
                return Ok(());
            }
            sleep(Duration::from_millis(400));
        }
    })();
    let _ = fs::remove_file(&setup);
    if let Err(reason) = result {
        let _ = fs::write(d.join("failed-release"), &version);
        let _ = fs::write(receipt.with_extension("failure"), &version);
        let _ = fs::remove_file(&receipt);
        let _ = fs::remove_file(receipt.with_extension("notes"));
        if changed {
            replace_previous(&exe, &backup).map_err(err)?;
        }
        launch(&exe).map_err(err)?;
        return Err(reason);
    }
    Ok(())
}
pub fn supervise() {
    if let Err(e) = run_supervisor() {
        if let Ok(d) = base() {
            let _ = fs::write(d.join("recovery.log"), e);
        }
    }
}
