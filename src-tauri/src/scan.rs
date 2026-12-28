use serde::Serialize;
use serde_json::{json, Value};
use std::os::windows::fs::MetadataExt;
use std::{
    fs,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
    time::{Duration, Instant, SystemTime},
};

#[derive(Serialize)]
struct Group {
    name: String,
    files: usize,
    bytes: u64,
    candidates: usize,
    eligible: u64,
    skipped: usize,
}
#[derive(Clone)]
struct Item {
    group: usize,
    path: PathBuf,
    len: u64,
    modified: SystemTime,
}
static EPOCH: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
static PLAN: Mutex<Vec<Item>> = Mutex::new(Vec::new());
pub(crate) static LOCK: Mutex<()> = Mutex::new(());
static CANCEL: AtomicBool = AtomicBool::new(false);
fn normal(m: &fs::Metadata) -> bool {
    m.file_attributes() & (0x400 | 0x1000 | 0x4) == 0
}
pub(crate) fn accessible(p: &Path) -> bool {
    p.ancestors().filter(|a| a.parent().is_some()).all(|a| {
        fs::symlink_metadata(a).is_ok_and(|m| {
            if a == p {
                normal(&m)
            } else {
                m.is_dir() && m.file_attributes() & (0x400 | 0x1000) == 0
            }
        })
    })
}
fn eligible(age: Duration) -> bool {
    age >= Duration::from_secs(7 * 86400)
}
fn walk(root: &Path, g: &mut Group, plan: &mut Vec<Item>, id: usize) -> Result<(), String> {
    if !accessible(root) {
        if root.try_exists().unwrap_or(true) {
            g.skipped += 1
        }
        return Ok(());
    }
    let mut dirs = vec![root.to_owned()];
    while let Some(dir) = dirs.pop() {
        if CANCEL.load(Ordering::Relaxed) {
            return Err("Análisis cancelado".into());
        }
        if !fs::symlink_metadata(&dir).is_ok_and(|m| normal(&m) && m.is_dir()) {
            g.skipped += 1;
            continue;
        }
        let Ok(list) = fs::read_dir(dir) else {
            g.skipped += 1;
            continue;
        };
        for entry in list {
            if CANCEL.load(Ordering::Relaxed) {
                return Err("Análisis cancelado".into());
            }
            let Ok(f) = entry else {
                g.skipped += 1;
                continue;
            };
            let Ok(m) = f.metadata() else {
                g.skipped += 1;
                continue;
            };
            if !normal(&m) {
                g.skipped += 1;
                continue;
            }
            if m.is_dir() {
                dirs.push(f.path());
                continue;
            }
            if !m.is_file() {
                continue;
            }
            g.files += 1;
            g.bytes += m.len();
            let Ok(modified) = m.modified() else { continue };
            if eligible(modified.elapsed().unwrap_or_default())
                && m.len() > 0
                && !m.permissions().readonly()
            {
                g.candidates += 1;
                g.eligible += m.len();
                plan.push(Item {
                    group: id,
                    path: f.path(),
                    len: m.len(),
                    modified,
                })
            }
        }
    }
    Ok(())
}
fn group(name: &str) -> Group {
    Group {
        name: name.to_owned(),
        files: 0,
        bytes: 0,
        candidates: 0,
        eligible: 0,
        skipped: 0,
    }
}
#[cfg(test)]
pub fn bench(path: &Path) -> Value {
    let mut g = group("prueba");
    let t = Instant::now();
    walk(path, &mut g, &mut vec![], 0).unwrap();
    json!({"us":t.elapsed().as_micros(),"files":g.files,"bytes":g.bytes,"skipped":g.skipped})
}
#[tauri::command]
pub fn cancel() {
    CANCEL.store(true, Ordering::Relaxed)
}
#[tauri::command]
pub async fn scan(days: u64) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || scan_sync(days))
        .await
        .map_err(|e| e.to_string())?
}
fn scan_sync(days: u64) -> Result<Value, String> {
    if ![7, 14, 30, 90].contains(&days) {
        return Err("Antigüedad no válida".to_owned());
    }
    let _lock = LOCK.try_lock().map_err(|_| "Hay otra operación activa")?;
    CANCEL.store(false, Ordering::Relaxed);
    let epoch = EPOCH.fetch_add(1, Ordering::SeqCst) + 1;
    crate::vida::lock(&PLAN).clear();
    let t = Instant::now();
    let mut plan = vec![];
    let mut groups = vec![];
    for (name, paths) in roots()? {
        let mut g = group(name);
        let start = plan.len();
        for path in paths {
            walk(&path, &mut g, &mut plan, groups.len())?
        }
        if days > 7 {
            let mut keep = Vec::new();
            for candidate in plan.drain(start..) {
                if old_enough(&candidate, days) {
                    keep.push(candidate)
                } else {
                    g.candidates -= 1;
                    g.eligible -= candidate.len;
                }
            }
            plan.extend(keep);
        }
        groups.push(g)
    }
    plan.sort_unstable_by_key(|f| std::cmp::Reverse(f.len));
    *crate::vida::lock(&PLAN) = plan;
    Ok(json!({"groups":groups,"ms":t.elapsed().as_millis(),"epoch":epoch}))
}
fn old_enough(f: &Item, days: u64) -> bool {
    f.modified.elapsed().unwrap_or_default() >= Duration::from_secs(days * 86400)
}
fn validate(epoch: u64) -> Result<(), String> {
    if epoch == 0 || epoch != EPOCH.load(Ordering::SeqCst) {
        return Err("El análisis cambió. Vuelve a escanear.".into());
    }
    Ok(())
}
#[tauri::command]
pub fn preview(epoch: u64, ids: Vec<usize>, offset: usize, query: String) -> Result<Value, String> {
    let _guard = LOCK.try_lock().map_err(|_| "Hay otra operación activa")?;
    validate(epoch)?;
    let plan = crate::vida::lock(&PLAN);
    let needle = query.trim().to_lowercase();
    let mut rows = vec![];
    let mut count = 0;
    for (index, item) in plan.iter().enumerate() {
        if !ids.contains(&item.group) {
            continue;
        }
        let name = item.path.file_name().unwrap_or_default().to_string_lossy();
        if !needle.is_empty() && !name.to_lowercase().contains(&needle) {
            continue;
        }
        if count >= offset && rows.len() < 40 {
            rows.push(json!([
                index,
                item.group,
                name,
                item.len,
                item.modified.elapsed().unwrap_or_default().as_secs() / 86400
            ]))
        }
        count += 1;
    }
    Ok(json!({"count":count,"rows":rows}))
}
#[tauri::command]
pub async fn recycle(epoch: u64, ids: Vec<usize>, excluded: Vec<usize>) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let _lock = LOCK.try_lock().map_err(|_| "Hay otra operación activa")?;
        validate(epoch)?;
        EPOCH.fetch_add(1, Ordering::SeqCst);
        CANCEL.store(false, Ordering::Relaxed);
        let excluded: std::collections::HashSet<usize> = excluded.into_iter().collect();
        let plan = std::mem::take(&mut *crate::vida::lock(&PLAN));
        let (mut ok, mut skipped, mut bytes) = (0, 0, 0u64);
        let mut cancelled = 0;
        let mut receipt = crate::restore::Receipt::new()?;
        for (index, item) in plan.into_iter().enumerate() {
            if !ids.contains(&item.group) || excluded.contains(&index) {
                continue;
            }
            if CANCEL.load(Ordering::Relaxed) {
                cancelled += 1;
                continue;
            }
            let p = &item.path;
            if accessible(p)
                && fs::symlink_metadata(p).is_ok_and(|m| {
                    m.is_file()
                        && normal(&m)
                        && !m.permissions().readonly()
                        && m.len() == item.len
                        && m.modified().ok() == Some(item.modified)
                })
                && receipt.move_file(p, item.len)
            {
                ok += 1;
                bytes += item.len
            } else {
                skipped += 1
            }
        }
        let batch = receipt.finish();
        Ok(json!({"batch":batch,"cancelled":cancelled,"ok":ok,"skipped":skipped,"bytes":bytes}))
    })
    .await
    .map_err(|e| e.to_string())?
}
#[test]
fn protects_recent() {
    assert!(!eligible(Duration::from_secs(604799)));
    assert!(eligible(Duration::from_secs(604800)))
}
#[test]
fn counts_fixture() {
    let root = std::env::temp_dir().join(format!(
        "rl-test-{}-{}",
        std::process::id(),
        SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    std::fs::create_dir(&root).unwrap();
    let nested = root.join("archivos ñ");
    std::fs::create_dir(&nested).unwrap();
    for i in 1..=4 {
        std::fs::write(nested.join(format!("{i}.tmp")), vec![1u8; i]).unwrap();
    }
    let r = bench(&root);
    for i in 1..=4 {
        std::fs::remove_file(nested.join(format!("{i}.tmp"))).unwrap();
    }
    std::fs::remove_dir(nested).unwrap();
    std::fs::remove_dir(root).unwrap();
    assert_eq!(r["files"], 4);
    assert_eq!(r["bytes"], 10);
    assert_eq!(r["skipped"], 0)
}

#[test]
fn check_age_filter() {
    let item = Item {
        group: 0,
        path: "sample".into(),
        len: 45,
        modified: SystemTime::now() - Duration::from_secs(16 * 86400),
    };
    assert!(old_enough(&item, 14));
    assert!(!old_enough(&item, 30));
    assert!(validate(0).is_err())
}
#[test]
fn paginated_preview_and_readonly_smoke() {
    // Only read live caches. Never move the user's files during this test.
    let result = tauri::async_runtime::block_on(scan(14)).unwrap();
    let epoch = result["epoch"].as_u64().unwrap();
    let groups = result["groups"].as_array().unwrap();
    assert_eq!(groups.len(), 8);
    let n: u64 = groups
        .iter()
        .map(|g| g["candidates"].as_u64().unwrap())
        .sum();
    let files: u64 = groups.iter().map(|g| g["files"].as_u64().unwrap()).sum();
    let page = preview(epoch, (0..8).collect(), 0, String::new()).unwrap();
    assert_eq!(page["count"], n);
    assert_eq!(page["rows"].as_array().unwrap().len(), n.min(40) as usize);
    println!("Scan: {} ms, {files} files, {n} candidates", result["ms"]);
    let later = tauri::async_runtime::block_on(scan(90)).unwrap();
    assert_ne!(later["epoch"], epoch);
    assert!(preview(epoch, vec![0], 0, String::new()).is_err());
    assert!(tauri::async_runtime::block_on(scan(1)).is_err());
    let mut plan = crate::vida::lock(&PLAN);
    let test_epoch = EPOCH.fetch_add(1, Ordering::SeqCst) + 1;
    *plan = (0..91)
        .map(|i| Item {
            group: 0,
            path: format!("Test-{i}").into(),
            len: 100,
            modified: SystemTime::now(),
        })
        .collect();
    drop(plan);
    let last = preview(test_epoch, vec![0], 80, "test".into()).unwrap();
    assert_eq!(last["rows"].as_array().unwrap().len(), 11);
    assert_eq!(last["rows"][0][0], 80);
    assert_eq!(
        preview(test_epoch, vec![1], 0, "".into()).unwrap()["count"],
        0
    );
    crate::vida::lock(&PLAN).clear();
}

pub(crate) fn roots() -> Result<Vec<(&'static str, Vec<PathBuf>)>, String> {
    let local = PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or("Falta LocalAppData")?);
    let roaming = PathBuf::from(std::env::var_os("APPDATA").ok_or("Falta AppData")?);
    let groups=[
            ("DirectX", local.clone(), vec!["D3DSCache"]),
            (
                "NVIDIA y AMD",
                local.clone(),
                vec![
                    "NVIDIA/DXCache",
                    "NVIDIA/GLCache",
                    "AMD/DxCache",
                    "AMD/VkCache",
                ],
            ),
            (
                "Discord",
                roaming.clone(),
                vec!["discord/Cache/Cache_Data", "discord/GPUCache"],
            ),
            (
                "Steam",
                local.clone(),
                vec![
                    "Steam/htmlcache/Cache/Cache_Data",
                    "Steam/htmlcache/GPUCache",
                ],
            ),
            (
                "Chrome y Edge",
                local.clone(),
                vec![
                    "Google/Chrome/User Data/Default/Cache/Cache_Data",
                    "Microsoft/Edge/User Data/Default/Cache/Cache_Data",
                ],
            ),
 ("Brave y Opera",local.clone(),vec!["BraveSoftware/Brave-Browser/User Data/Default/Cache/Cache_Data","Opera Software/Opera Stable/Cache/Cache_Data","Opera Software/Opera GX Stable/Cache/Cache_Data"]),
 ("VS Code y Cursor",roaming.clone(),vec!["Code/Cache/Cache_Data","Code/GPUCache","Cursor/Cache/Cache_Data","Cursor/GPUCache"]),
 ("Teams",local.clone(),vec!["Packages/MSTeams_8wekyb3d8bbwe/LocalCache/Microsoft/MSTeams/EBWebView/Default/Cache/Cache_Data"]),
 ];
    Ok(groups
        .into_iter()
        .map(|(name, base, paths)| (name, paths.into_iter().map(|p| base.join(p)).collect()))
        .collect())
}
