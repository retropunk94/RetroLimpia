use serde_json::{json, Value};
use std::collections::BTreeSet;
use winreg::{enums::*, RegKey};

#[tauri::command]
pub async fn inventory() -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let mut apps = BTreeSet::new();
        let mut startup = BTreeSet::new();
        for (root, scope) in [
            (HKEY_CURRENT_USER, "Usuario"),
            (HKEY_LOCAL_MACHINE, "Equipo"),
        ] {
            let hive = RegKey::predef(root);
            for view in [KEY_WOW64_64KEY, KEY_WOW64_32KEY] {
                let flags = KEY_READ | view;
                if let Ok(uninstall) = hive.open_subkey_with_flags(
                    r"Software\Microsoft\Windows\CurrentVersion\Uninstall",
                    flags,
                ) {
                    for key in uninstall.enum_keys().flatten() {
                        let Ok(app) = uninstall.open_subkey_with_flags(key, flags) else {
                            continue;
                        };
                        let Ok(title) = app.get_value::<String, _>("DisplayName") else {
                            continue;
                        };
                        if title.trim().is_empty()
                            || title.to_lowercase().contains("retrolimpia")
                            || app
                                .get_value::<u32, _>("SystemComponent")
                                .unwrap_or_default()
                                == 1
                        {
                            continue;
                        }
                        let read = |key: &str| app.get_value::<String, _>(key).unwrap_or_default();
                        apps.insert((
                            title,
                            read("DisplayVersion"),
                            read("Publisher"),
                            scope,
                            app.get_value::<u32, _>("EstimatedSize").unwrap_or_default() as u64
                                * 1024,
                        ));
                    }
                }
                if let Ok(run) = hive
                    .open_subkey_with_flags(r"Software\Microsoft\Windows\CurrentVersion\Run", flags)
                {
                    for (name, _) in run.enum_values().flatten() {
                        if !name.is_empty() {
                            startup.insert((name, scope));
                        }
                    }
                }
            }
        }
        json!({"apps":apps,"startup":startup})
    })
    .await
    .map_err(|e| e.to_string())
}
#[tauri::command]
pub fn settings(page: String) -> Result<(), String> {
    let uri = match page.as_str() {
        "bin" => "shell:RecycleBinFolder",
        "apps" => "ms-settings:appsfeatures",
        "startup" => "ms-settings:startupapps",
        "updateHistory" => "ms-settings:windowsupdate-history",
        "display" => "ms-settings:display",
        "storage" => "ms-settings:storagesense",
        "privacy" => "ms-settings:privacy",
        "updates" => "ms-settings:windowsupdate",
        "game" => "ms-settings:gaming-gamemode",
        _ => return Err("Página desconocida".into()),
    };
    let root = std::env::var_os("SystemRoot").ok_or("Windows no disponible")?;
    std::process::Command::new(std::path::PathBuf::from(root).join("explorer.exe"))
        .arg(uri)
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}
