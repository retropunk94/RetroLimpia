//! Per-user reversible preferences. The front end cannot supply keys or values.
use serde_json::{json, Value};
use std::{
    io::{ErrorKind, Result as IoResult},
    sync::Mutex,
};
use winreg::{enums::*, RegKey};
static LOCK: Mutex<()> = Mutex::new(());
const ROOT: &str = r"Software\Microsoft\Windows\CurrentVersion";
const SAVED: &str = r"Software\Retropunk94\RetroLimpia5\Preferencias";
const ITEMS: [(&str, &str, &str); 5] = [
    ("ads", "AdvertisingInfo", "Enabled"),
    ("tips", "ContentDeliveryManager", "SoftLandingEnabled"),
    (
        "suggestions",
        "ContentDeliveryManager",
        "SystemPaneSuggestionsEnabled",
    ),
    (
        "silent",
        "ContentDeliveryManager",
        "SilentInstalledAppsEnabled",
    ),
    (
        "sync",
        r"Explorer\Advanced",
        "ShowSyncProviderNotifications",
    ),
];
fn read(key: &RegKey, name: &str) -> IoResult<Option<u32>> {
    match key.get_raw_value(name) {
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
        Ok(v) if v.vtype == REG_DWORD => key.get_value(name).map(Some),
        _ => Err(std::io::Error::new(
            ErrorKind::InvalidData,
            "Tipo de preferencia incompatible",
        )),
    }
}
fn optional(hive: &RegKey, path: &str, name: &str) -> IoResult<Option<u32>> {
    match hive.open_subkey(path) {
        Ok(k) => read(&k, name),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
}
fn change(
    hive: &RegKey,
    path: &str,
    key: &str,
    saved: &str,
    id: &str,
    op: &str,
) -> Result<(), String> {
    let err = |e: std::io::Error| e.to_string();
    let before = optional(hive, path, key).map_err(err)?;
    let backup = optional(hive, saved, id).map_err(err)?;
    let (mem, _) = hive.create_subkey(saved).map_err(err)?;
    let (target, _) = hive.create_subkey(path).map_err(err)?;
    match op {
        "off" if backup.is_none() && matches!(before, None | Some(1)) => {
            mem.set_value(id, &before.unwrap_or(2)).map_err(err)?;
            if read(&target, key).map_err(err)? != before {
                return Err("Windows modificó esta preferencia durante la operación.".into());
            }
            target.set_value(key, &0u32).map_err(err)?;
            if read(&target, key).map_err(err)? != Some(0) {
                return Err("No se verificó el cambio".into());
            }
        }
        "restore" if matches!(backup, Some(1 | 2)) => {
            let desired = if backup == Some(2) { None } else { Some(1) };
            if before == Some(0) {
                if let Some(value) = desired {
                    target.set_value(key, &value).map_err(err)?
                } else {
                    target.delete_value(key).map_err(err)?
                }
            } else if before != desired {
                return Err(
                    "Otra aplicación cambió este valor. Se conserva la configuración actual."
                        .into(),
                );
            }
            if read(&target, key).map_err(err)? != desired {
                return Err("No se pudo confirmar la restauración".into());
            }
            mem.delete_value(id).map_err(err)?;
        }
        _ => return Err("No se permite la acción en el estado actual".into()),
    }
    Ok(())
}
#[tauri::command]
pub fn preferences(id: String, op: String) -> Result<Value, String> {
    let _guard = LOCK.try_lock().map_err(|_| "Preferencias ocupadas")?;
    let hive = RegKey::predef(HKEY_CURRENT_USER);
    if op != "list" {
        let (_, dir, key) = ITEMS
            .iter()
            .find(|v| v.0 == id)
            .ok_or("Preferencia no válida")?;
        change(&hive, &format!(r"{ROOT}\{dir}"), key, SAVED, &id, &op)?
    }
    let mut result = json!({});
    for (name, dir, key) in ITEMS {
        let current = optional(&hive, &format!(r"{ROOT}\{dir}"), key);
        let saved = optional(&hive, SAVED, name);
        result[name] = match (current, saved) {
            (Ok(state), Ok(previous)) => {
                json!({"state":state,"saved":previous.is_some(),"locked":state.is_some_and(|v|v>1)})
            }
            _ => json!({"locked":true}),
        }
    }
    Ok(result)
}
#[test]
fn reversible_in_temporary_key() {
    let h = RegKey::predef(HKEY_CURRENT_USER);
    let test = format!(
        r"Software\Retropunk94\RetroLimpiaTest{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    );
    assert!(h.open_subkey(&test).is_err());
    let (root, _) = h.create_subkey(&test).unwrap();
    for expected in [None, Some(1u32)] {
        let (t, _) = root.create_subkey("fixture").unwrap();
        if let Some(n) = expected {
            t.set_value("value", &n).unwrap()
        }
        change(&root, "fixture", "value", "backup", "demo", "off").unwrap();
        assert_eq!(read(&t, "value").unwrap(), Some(0));
        assert!(change(&root, "fixture", "value", "backup", "demo", "off").is_err());
        t.set_value("value", &8u32).unwrap();
        assert!(change(&root, "fixture", "value", "backup", "demo", "restore").is_err());
        assert_eq!(read(&t, "value").unwrap(), Some(8));
        t.set_value("value", &0u32).unwrap();
        change(&root, "fixture", "value", "backup", "demo", "restore").unwrap();
        assert_eq!(read(&t, "value").unwrap(), expected)
    }
    drop(root);
    h.delete_subkey_all(&test).unwrap();
}
