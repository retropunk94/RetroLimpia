use serde_json::{json, Value};
use winreg::{enums::*, RegKey};
fn read(k: &RegKey, key: &str) -> String {
    k.get_value::<String, _>(key).unwrap_or_default()
}
pub fn summary() -> Value {
    let hive = RegKey::predef(HKEY_LOCAL_MACHINE);
    let mut video = Vec::new();
    if let Ok(class) = hive.open_subkey(
        r"SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}",
    ) {
        for n in class
            .enum_keys()
            .flatten()
            .filter(|n| n.len() == 4 && n.chars().all(|c| c.is_ascii_digit()))
        {
            if let Ok(k) = class.open_subkey(n) {
                let name = read(&k, "DriverDesc");
                let ver = read(&k, "DriverVersion");
                if !name.is_empty() {
                    video.push((name, ver, read(&k, "ProviderName")))
                }
            }
        }
    }
    video.sort();
    video.dedup();
    let mut model = String::new();
    if let Ok(b) = hive.open_subkey(r"HARDWARE\DESCRIPTION\System\BIOS") {
        model = format!(
            "{} {}",
            read(&b, "SystemManufacturer"),
            read(&b, "SystemProductName")
        )
        .trim()
        .to_owned()
    }
    let mut reboot = vec![];
    let mut unknown = false;
    for (key, name) in [
        (
            r"SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update\RebootRequired",
            "Windows Update",
        ),
        (
            r"SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootPending",
            "Componentes de Windows",
        ),
    ] {
        match hive.open_subkey(key) {
            Ok(_) => reboot.push(name),
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => unknown = true,
            _ => {}
        }
    }
    json!({"video":video,"model":model,"reboot":reboot,"unknown":unknown})
}
#[test]
fn read_only() {
    let d = summary();
    assert!(d["video"].is_array());
    assert!(d["reboot"].is_array());
    println!("Video entries: {}", d["video"].as_array().unwrap().len())
}
