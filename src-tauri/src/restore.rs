//! Local receipts can only refer to items in our fixed cache allowlist.
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::{HashMap, HashSet},
    fs::{self, File},
    io::{BufRead, BufReader, Seek, SeekFrom, Write},
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};
fn clock() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}
fn storage() -> Result<PathBuf, String> {
    let root = PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or("Falta LocalAppData")?)
        .join("RetroLimpia5/recibos");
    fs::create_dir_all(&root).map_err(|e| e.to_string())?;
    if !crate::scan::accessible(&root) {
        return Err("No se pueden guardar recibos en una ruta redirigida.".into());
    }
    Ok(root)
}
#[derive(Serialize, Deserialize)]
struct Row {
    path: PathBuf,
    size: u64,
    at: u64,
}
pub struct Receipt {
    file: File,
    id: String,
    path: PathBuf,
    total: usize,
}
impl Receipt {
    pub fn new() -> Result<Self, String> {
        let id = format!(
            "{}-{}",
            clock(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .subsec_nanos()
        );
        let path = storage()?.join(format!("{id}.jsonl"));
        let file = File::options()
            .create_new(true)
            .write(true)
            .open(&path)
            .map_err(|e| e.to_string())?;
        Ok(Self {
            file,
            id,
            path,
            total: 0,
        })
    }
    pub fn move_file(&mut self, path: &Path, size: u64) -> bool {
        let row = Row {
            path: path.to_owned(),
            size,
            at: clock(),
        };
        let Ok(s) = serde_json::to_string(&row) else {
            return false;
        };
        let Ok(offset) = self.file.stream_position() else {
            return false;
        };
        if writeln!(self.file, "{s}").is_err() || trash::delete(path).is_err() {
            let _ = self.file.set_len(offset);
            let _ = self.file.seek(SeekFrom::Start(offset));
            return false;
        }
        self.total += 1;
        true
    }
    pub fn finish(self) -> Option<String> {
        let _ = self.file.sync_all();
        drop(self.file);
        if self.total == 0 {
            let _ = fs::remove_file(self.path);
            None
        } else {
            Some(self.id)
        }
    }
}
fn safe_id(id: &str) -> bool {
    id.len() <= 30
        && id
            .split_once('-')
            .is_some_and(|(a, b)| a.parse::<u64>().is_ok() && b.parse::<u32>().is_ok())
}
fn recover(id: &str, allowed: &[PathBuf]) -> Result<Value, String> {
    if !safe_id(id) {
        return Err("Recibo inválido".into());
    }
    let path = storage()?.join(format!("{id}.jsonl"));
    if !crate::scan::accessible(&path) {
        return Err("No se encontró el recibo".into());
    }
    let mut rows = HashMap::new();
    for line in BufReader::new(File::open(&path).map_err(|e| e.to_string())?).lines() {
        let line = line.map_err(|e| e.to_string())?;
        let row: Row = serde_json::from_str(&line)
            .map_err(|_| "Recibo incompleto. Abre la Papelera para restaurar manualmente.")?;
        if !allowed
            .iter()
            .any(|d| row.path.starts_with(d) && row.path != *d)
            || row
                .path
                .components()
                .any(|c| c == std::path::Component::ParentDir)
        {
            return Err("Ruta fuera de las cachés.".into());
        }
        let parent = row.path.parent().ok_or("Recibo sin directorio")?;
        let name = row.path.file_name().ok_or("Recibo sin nombre")?;
        let key = if crate::scan::accessible(parent) {
            parent.canonicalize().ok().map(|base| {
                let text = base.to_string_lossy();
                PathBuf::from(text.strip_prefix(r"\\?\").unwrap_or(&text)).join(name)
            })
        } else {
            None
        };
        rows.insert(key.unwrap_or_else(|| row.path.clone()), row);
    }
    let mut matches = HashMap::new();
    let mut ambiguous = HashSet::new();
    for item in trash::os_limited::list().map_err(|e| e.to_string())? {
        let p = item.original_path();
        if let Some(r) = rows.get(&p) {
            if item.time_deleted >= r.at as i64 - 1
                && item.time_deleted <= r.at as i64 + 30
                && matches.insert(p.clone(), item).is_some()
            {
                ambiguous.insert(p);
            }
        }
    }
    let mut ok = 0;
    let mut conflict = 0;
    for (p, item) in matches {
        if !trash::os_limited::metadata(&item)
            .is_ok_and(|v| matches!(v.size,trash::TrashItemSize::Bytes(n) if n==rows[&p].size))
            || ambiguous.contains(&p)
            || p.try_exists().unwrap_or(true)
            || !crate::scan::accessible(&item.original_parent)
        {
            conflict += 1;
            continue;
        }
        if trash::os_limited::restore_all([item]).is_ok()
            && fs::symlink_metadata(&p).is_ok_and(|m| m.is_file() && m.len() == rows[&p].size)
        {
            ok += 1
        }
    }
    Ok(
        json!({"restored":ok,"conflicts":conflict,"unverified":rows.len().saturating_sub(ok+conflict)}),
    )
}
#[tauri::command]
pub async fn undo_clean(batch: String) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let _g = crate::scan::LOCK
            .try_lock()
            .map_err(|_| "Hay otra operación activa")?;
        let roots = crate::scan::roots()?
            .into_iter()
            .flat_map(|(_, p)| p)
            .collect::<Vec<_>>();
        recover(&batch, &roots)
    })
    .await
    .map_err(|e| e.to_string())?
}
#[test]
fn rejects_bad_ids() {
    assert!(!safe_id("../dir"));
    assert!(safe_id("1723242-56"))
}
#[test]
fn isolated_recycle_roundtrip() {
    let temp = std::env::temp_dir().join(format!(
        "RetroLimpiaTest-{}-{}",
        std::process::id(),
        clock()
    ));
    fs::create_dir(&temp).unwrap();
    let p = temp.join("ejemplo.tmp");
    fs::write(&p, b"test-restore").unwrap();
    let mut r = Receipt::new().unwrap();
    assert!(r.move_file(&p, 12));
    let id = r.finish().unwrap();
    assert!(!p.exists());
    assert!(recover(&id, &[]).is_err());
    fs::write(&p, b"new").unwrap();
    let roots = [temp.clone()];
    assert_eq!(recover(&id, &roots).unwrap()["restored"], 0);
    assert_eq!(fs::read(&p).unwrap(), b"new");
    fs::remove_file(&p).unwrap();
    let res = recover(&id, &roots).unwrap();
    assert_eq!(res["restored"], 1, "{res}");
    assert_eq!(fs::read(&p).unwrap(), b"test-restore");
    fs::remove_file(p).unwrap();
    fs::remove_dir(temp).unwrap();
    fs::remove_file(storage().unwrap().join(format!("{id}.jsonl"))).unwrap()
}
