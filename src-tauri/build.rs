use std::{fs, path::Path};
fn copy(src: &Path, dst: &Path) {
    fs::create_dir_all(dst).unwrap();
    for e in fs::read_dir(src).unwrap() {
        let e = e.unwrap();
        let file = e.path();
        let to = dst.join(e.file_name());
        if file.is_dir() {
            copy(&file, &to)
        } else {
            fs::copy(file, to).unwrap();
        }
    }
}
fn main() {
    for dir in [
        "renderer",
        "suite",
        "scripts",
        "data",
        "ui/index.html",
        "package.json",
    ] {
        println!("cargo:rerun-if-changed=../{dir}");
    }
    let dst = Path::new("../ui/suite");
    copy(Path::new("../renderer"), dst);
    copy(Path::new("../suite"), dst);
    let index=fs::read_to_string("../renderer/index.html").unwrap()
 .replace("connect-src 'none'","connect-src ipc: http://ipc.localhost")
 .replace("<script src=\"js/00-estado.js\">",r#"<script src="../service.js"></script><script src="html2canvas.min.js"></script><script src="bridge.js"></script><script src="js/00-estado.js">"#)
 .replace("<script src=\"js/09-arranque.js\">", r#"<script src="six.js"></script><script src="js/09-arranque.js">"#)
 .replace("</head>",r#"<link rel="stylesheet" href="suite.css"><link rel="stylesheet" href="six.css"></head>"#)
 .replace("<div class=\"win-btns\">",r#"<button id="quickHome" hidden aria-hidden="true">← Panel rápido</button><button id="rlAdmin" data-act="rlAdmin" hidden>Administrador</button><div class="win-btns">"#);
    fs::write(dst.join("index.html"), index).unwrap();
    tauri_build::build()
}
