use semver::Version;
use serde_json::{json, Value};
use std::time::Duration;
use tauri_plugin_updater::UpdaterExt;
pub(crate) const KEY: &str = include_str!("../updater.pub");
const ENDPOINT: &str =
    "https://github.com/retropunk94/RetroLimpia/releases/latest/download/latest.json";
pub fn newer(v: &str) -> bool {
    Version::parse(v.strip_prefix('v').unwrap_or(v)).is_ok_and(|n| {
        n.pre.is_empty()
            && n.build.is_empty()
            && n > Version::parse(env!("CARGO_PKG_VERSION")).unwrap()
    })
}
fn latest() -> Result<(String, bool), String> {
    let agent: ureq::Agent = ureq::Agent::config_builder()
        .timeout_global(Some(Duration::from_secs(12)))
        .build()
        .into();
    let j: Value = agent
        .get("https://api.github.com/repos/retropunk94/RetroLimpia/releases/latest")
        .header("User-Agent", "RetroLimpia-5")
        .call()
        .map_err(|e| e.to_string())?
        .body_mut()
        .read_json()
        .map_err(|e| e.to_string())?;
    let tag = j["tag_name"].as_str().ok_or("Publicación inválida")?;
    if Version::parse(tag.strip_prefix('v').unwrap_or(tag)).is_err() {
        return Err("El número de versión no es válido.".into());
    }
    Ok((
        tag.to_owned(),
        j["assets"]
            .as_array()
            .is_some_and(|a| a.iter().any(|x| x["name"] == "latest.json")),
    ))
}
pub(crate) const ARCH: &str = if cfg!(target_arch = "x86") {
    "x86"
} else if cfg!(target_arch = "aarch64") {
    "arm64"
} else {
    "x64"
};
fn matches_release(tag: &str, version: &str, url: &str) -> bool {
    newer(version)&&tag==format!("v{version}")&&url==format!("https://github.com/retropunk94/RetroLimpia/releases/download/{tag}/RetroLimpia-{version}-{ARCH}-setup.exe")
}
static BACKGROUND: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
pub fn blocking() -> bool {
    busy() && !BACKGROUND.load(std::sync::atomic::Ordering::SeqCst)
}
static BUSY: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
pub fn busy() -> bool {
    BUSY.load(std::sync::atomic::Ordering::SeqCst)
}
struct Updating;
impl Drop for Updating {
    fn drop(&mut self) {
        BACKGROUND.store(false, std::sync::atomic::Ordering::SeqCst);
        BUSY.store(false, std::sync::atomic::Ordering::SeqCst);
    }
}
fn receipt() -> Result<std::path::PathBuf, String> {
    let dir =
        std::path::PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or("Falta LocalAppData")?)
            .join("RetroLimpia5");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("actualizacion-pendiente.txt"))
}
fn result_for(version: &str) -> String {
    if newer(version) {
        format!("La instalación de {version} no se confirmó. Sigues en {}. Comprueba si Windows bloqueó el instalador antes de reintentar.",env!("CARGO_PKG_VERSION"))
    } else {
        format!(
            "Actualización confirmada. Versión {}.",
            env!("CARGO_PKG_VERSION")
        )
    }
}
#[tauri::command]
pub fn update_result() -> Option<String> {
    if busy() || crate::self_test() {
        return None;
    }
    let path = receipt().ok()?;
    if let Some(note) = crate::delivery::failure_notice(&path) {
        return Some(note);
    }
    let value = std::fs::read_to_string(&path).ok()?;
    Version::parse(&value).ok()?;
    let mut note = result_for(&value);
    if !newer(&value) {
        if let Ok(notes) = std::fs::read_to_string(path.with_extension("notes")) {
            note.push_str(" ");
            note.push_str(&notes);
            let _ = std::fs::remove_file(path.with_extension("notes"));
        }
        let _ = std::fs::remove_file(path);
    }
    Some(note)
}
#[tauri::command]
pub async fn updates(
    app: tauri::AppHandle,
    install: Option<String>,
    automatic: Option<bool>,
) -> Result<Value, String> {
    let auto = automatic.unwrap_or(false);
    if auto && (crate::self_test() || !crate::delivery::installed() || install.is_some()) {
        return Ok(json!({"available":false,"portable":true}));
    }
    if BUSY.swap(true, std::sync::atomic::Ordering::SeqCst) {
        return Err("Hay otra comprobación en curso.".into());
    }
    let _job = Updating;
    BACKGROUND.store(auto, std::sync::atomic::Ordering::SeqCst);
    if install.is_some()
        && (crate::self_test()
            || crate::suite::active()
            || crate::power::pending()
            || crate::suite::game_active())
    {
        return Err(
            "Termina las tareas activas y restaura el plan de energía antes de instalar.".into(),
        );
    }
    let (tag, manifest) = tauri::async_runtime::spawn_blocking(latest)
        .await
        .map_err(|e| e.to_string())??;
    if !newer(&tag) || !manifest {
        if install.is_some() {
            return Err("La publicación cambió. Vuelve a comprobar.".into());
        }
        return Ok(json!({"version":tag,"available":false,"signed":false,"current":!newer(&tag)}));
    }
    let updater = app
        .updater_builder()
        .pubkey(KEY.trim())
        .endpoints(vec![ENDPOINT.parse().unwrap()])
        .map_err(|e| e.to_string())?
        .timeout(Duration::from_secs(120))
        .build()
        .map_err(|e| e.to_string())?;
    let u = updater
        .check()
        .await
        .map_err(|e| e.to_string())?
        .ok_or("El manifiesto no incluye una versión para este equipo.")?;
    if !matches_release(&tag, &u.version, u.download_url.as_str()) {
        return Err("El instalador no corresponde a la publicación oficial.".into());
    }
    if auto && crate::delivery::blocked(&u.version) {
        return Ok(json!({"available":false,"blocked":true}));
    }
    if auto || install.is_some() {
        let v = install.unwrap_or_else(|| u.version.clone());
        if v != u.version {
            return Err("La versión cambió. Vuelve a comprobar.".into());
        }
        let data = u
            .download(|_, _| {}, || {})
            .await
            .map_err(|e| e.to_string())?;
        if crate::delivery::installed() {
            let ready =
                crate::delivery::stage(u.version, u.signature, data, u.body.unwrap_or_default())?;
            if auto {
                return Ok(ready);
            }
            crate::delivery::apply_ready(app, false)?;
            return Ok(ready);
        }
        let _guard = crate::scan::LOCK
            .try_lock()
            .map_err(|_| "Espera a que termine la limpieza.")?;
        if crate::power::pending() || crate::suite::game_active() || crate::suite::active() {
            return Err("Restaura primero el plan de energía.".into());
        }
        let path = receipt()?;
        std::fs::write(&path, u.version.as_bytes()).map_err(|e| e.to_string())?;
        if let Err(e) = u.install(data) {
            let _ = std::fs::remove_file(path);
            return Err(format!(
                "Windows no pudo abrir el instalador. Se conserva la versión actual. {e}"
            ));
        }
    }
    Ok(json!({"version":u.version,"available":true,"signed":true}))
}
#[test]
fn release_rules() {
    assert!(result_for("99.0.0").contains("no se confirmó"));
    assert!(result_for(env!("CARGO_PKG_VERSION")).contains("confirmada"));
    let url=format!("https://github.com/retropunk94/RetroLimpia/releases/download/v99.0.0/RetroLimpia-99.0.0-{ARCH}-setup.exe");
    let good = url.as_str();
    assert!(matches_release("v99.0.0", "99.0.0", good));
    assert!(!matches_release("v5.0.2", "99.0.0", good));
    assert!(!matches_release(
        "v99.0.0",
        "99.0.0",
        "https://example.org/app.exe"
    ));
    assert!(!matches_release(
        "v99.0.0",
        "99.0.0",
        &url.replace(ARCH, "other")
    ));
    for bad in ["vv5.1.1", "v5.1.1", "5.1.1+build", "5.1.1-beta"] {
        assert!(!newer(bad))
    }
}
#[test]
#[ignore = "Conexión explícita a la publicación pública"]
fn github_read() {
    println!("Release: {:?}", latest().unwrap())
}
#[test]
#[ignore = "Necesita paquete firmado local"]
fn check_package() {
    use base64::Engine;
    use minisign_verify::{PublicKey, Signature};
    let decode = |s: &str| {
        String::from_utf8(
            base64::engine::general_purpose::STANDARD
                .decode(s.trim())
                .unwrap(),
        )
        .unwrap()
    };
    let path = std::env::var("RL_PACKAGE_TEST").unwrap();
    let data = std::fs::read(&path).unwrap();
    let public = PublicKey::decode(&decode(KEY)).unwrap();
    let sig = Signature::decode(&decode(
        &std::fs::read_to_string(format!("{path}.sig")).unwrap(),
    ))
    .unwrap();
    public.verify(&data, &sig, true).unwrap();
    let mut altered = data;
    altered[0] ^= 1;
    assert!(public.verify(&altered, &sig, true).is_err());
    assert!(sig
        .trusted_comment()
        .split_whitespace()
        .any(|s| s == concat!("version:", env!("CARGO_PKG_VERSION"))))
}
