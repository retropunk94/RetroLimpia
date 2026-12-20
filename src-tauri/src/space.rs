//! Folder inventory. Only a native picker supplies the root. Never delete or follow junctions.
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    fs,
    io::Read,
    os::windows::fs::{MetadataExt, OpenOptionsExt},
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
};
static RUN: Mutex<()> = Mutex::new(());
static STOP: AtomicBool = AtomicBool::new(false);
fn check(stop: &AtomicBool) -> Result<(), String> {
    if stop.load(Ordering::Relaxed) {
        Err("Cancelado".into())
    } else {
        Ok(())
    }
}
#[tauri::command]
pub fn cancel_space() {
    STOP.store(true, Ordering::Relaxed)
}
#[tauri::command]
pub async fn explore(duplicates: bool) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let _lock = RUN.try_lock().map_err(|_| "Ya hay un análisis")?;
        STOP.store(false, Ordering::Relaxed);
        let Some(path) = rfd::FileDialog::new().pick_folder() else {
            return Ok(Value::Null);
        };
        inspect(&path, duplicates, &STOP)
    })
    .await
    .map_err(|e| e.to_string())?
}
fn digest(p: &Path, size: u64, stop: &AtomicBool) -> std::io::Result<[u8; 32]> {
    let mut file = fs::OpenOptions::new()
        .read(true)
        .share_mode(1)
        .custom_flags(0x00200000)
        .open(p)?;
    let m = file.metadata()?;
    if m.file_attributes() & 0x441400 != 0 || m.len() != size {
        return Err(std::io::Error::other("changed"));
    }
    let mut buf = vec![0; 131072];
    let mut hash = Sha256::new();
    loop {
        if stop.load(Ordering::Relaxed) {
            return Err(std::io::Error::other("cancel"));
        }
        let n = file.read(&mut buf)?;
        if n == 0 {
            break;
        }
        hash.update(&buf[..n]);
    }
    Ok(hash.finalize().into())
}
fn inspect(root: &Path, duplicates: bool, stop: &AtomicBool) -> Result<Value, String> {
    let meta = fs::symlink_metadata(root).map_err(|e| e.to_string())?;
    if !meta.is_dir() || meta.file_attributes() & 0x441400 != 0 {
        return Err("Elige una carpeta local sin enlaces".into());
    }
    if !root
        .ancestors()
        .all(|a| fs::symlink_metadata(a).is_ok_and(|m| m.file_attributes() & 0x400 == 0))
    {
        return Err("Ruta redirigida".into());
    }
    let mut todo = vec![root.to_path_buf()];
    let mut buckets = HashMap::<String, u64>::new();
    let mut sizes = HashMap::<u64, Vec<PathBuf>>::new();
    let (mut files, mut bytes, mut skipped, mut entries) = (0, 0u64, 0, 0);
    let mut limited = false;
    'walk: while let Some(dir) = todo.pop() {
        check(stop)?;
        if !fs::symlink_metadata(&dir)
            .is_ok_and(|m| m.is_dir() && m.file_attributes() & 0x441400 == 0)
        {
            skipped += 1;
            continue;
        }
        let Ok(list) = fs::read_dir(&dir) else {
            if dir == root {
                return Err("Carpeta inaccesible".into());
            }
            skipped += 1;
            continue;
        };
        for entry in list {
            check(stop)?;
            entries += 1;
            if entries > 100000 {
                limited = true;
                break 'walk;
            }
            let Ok(e) = entry else {
                skipped += 1;
                continue;
            };
            let Ok(m) = e.metadata() else {
                skipped += 1;
                continue;
            };
            if m.file_attributes() & 0x441400 != 0 {
                skipped += 1;
                continue;
            }
            let p = e.path();
            if m.is_dir() {
                todo.push(p);
                continue;
            }
            if !m.is_file() {
                continue;
            }
            let n = m.len();
            files += 1;
            bytes = bytes.saturating_add(n);
            let key = if dir == root {
                ".".into()
            } else {
                p.strip_prefix(root)
                    .unwrap()
                    .components()
                    .next()
                    .unwrap()
                    .as_os_str()
                    .to_string_lossy()
                    .into_owned()
            };
            *buckets.entry(key).or_default() += n;
            if duplicates && n > 0 {
                sizes.entry(n).or_default().push(p)
            }
        }
    }
    let mut hashed = 0u64;
    let mut matches = Vec::new();
    let mut candidates: Vec<_> = sizes.into_iter().filter(|(_, ps)| ps.len() > 1).collect();
    candidates.sort_by_key(|(n, _)| std::cmp::Reverse(*n));
    for (n, paths) in candidates {
        let mut groups = HashMap::<[u8; 32], Vec<PathBuf>>::new();
        for path in paths {
            check(stop)?;
            if n > 8_589_934_592u64 - hashed {
                limited = true;
                continue;
            }
            hashed += n;
            match digest(&path, n, stop) {
                Ok(h) => groups.entry(h).or_default().push(path),
                Err(_) => skipped += 1,
            }
        }
        for mut group in groups.into_values().filter(|g| g.len() > 1) {
            if matches.len() >= 100 {
                limited = true;
                break;
            }
            group.sort();
            let count = group.len();
            group.truncate(12);
            matches.push(json!({"size":n,"count":count,"paths":group}));
        }
    }
    check(stop)?;
    let mut rows: Vec<_> = buckets.into_iter().collect();
    rows.sort_by_key(|(_, n)| std::cmp::Reverse(*n));
    let buckets = rows.len();
    rows.truncate(20);
    Ok(
        json!({"root":root,"files":files,"bytes":bytes,"skipped":skipped,"limited":limited,"rows":rows,"buckets":buckets,"groups":matches}),
    )
}
#[test]
fn map_and_duplicates() {
    let tmp = std::env::temp_dir().join(format!("rl6-space-{}", std::process::id()));
    fs::create_dir(&tmp).unwrap();
    fs::create_dir(tmp.join("nested")).unwrap();
    for (p, txt) in [
        ("one", "abc"),
        ("two", "abd"),
        ("nested/three", "abc"),
        ("empty", ""),
    ] {
        fs::write(tmp.join(p), txt).unwrap();
    }
    let flag = AtomicBool::new(false);
    let v = inspect(&tmp, true, &flag).unwrap();
    assert_eq!(v["bytes"], 9);
    assert_eq!(v["files"], 4);
    assert_eq!(v["groups"].as_array().unwrap().len(), 1);
    assert_eq!(v["groups"][0]["count"], 2);
    assert_eq!(v["rows"][0][1], 6);
    assert_eq!(inspect(&tmp, false, &flag).unwrap()["groups"], json!([]));
    flag.store(true, Ordering::Relaxed);
    assert!(inspect(&tmp, true, &flag).is_err());
    for f in ["one", "two", "nested/three", "empty"] {
        fs::remove_file(tmp.join(f)).unwrap()
    }
    fs::remove_dir(tmp.join("nested")).unwrap();
    fs::remove_dir(tmp).unwrap();
}
