//! Test-only loopback publisher. The release binary never accepts local feeds.
use serde_json::Value;
use std::{
    io::{Read, Write},
    net::TcpListener,
    time::Duration,
};
use tauri_plugin_updater::UpdaterExt;
#[test]
#[ignore = "Requiere instalador y latest.json locales"]
fn signed_round_trip() {
    let dir = std::path::PathBuf::from(std::env::var_os("RL_FEED").unwrap());
    let original: Value =
        serde_json::from_slice(&std::fs::read(dir.join("latest.json")).unwrap()).unwrap();
    let (platform_key, arch) = if cfg!(target_arch = "x86") {
        ("windows-i686", "x86")
    } else if cfg!(target_arch = "aarch64") {
        ("windows-aarch64", "arm64")
    } else {
        ("windows-x86_64", "x64")
    };
    let platform = &original["platforms"][platform_key];
    let filename = platform["url"]
        .as_str()
        .unwrap()
        .rsplit('/')
        .next()
        .unwrap();
    let data = std::fs::read(dir.join(filename)).unwrap();
    let mut ctx = tauri::generate_context!();
    ctx.config_mut().app.windows.clear();
    // Solo en este ensayo compilado con cfg(test), para el servidor de bucle local.
    ctx.config_mut().plugins.0.get_mut("updater").unwrap()["dangerousInsecureTransportProtocol"] = true.into();
    ctx.package_info_mut().version = semver::Version::parse("6.0.3").unwrap();
    let app = tauri::Builder::default()
        .any_thread()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .build(ctx)
        .unwrap();
    for mode in [
        "valid",
        "corrupt",
        "version",
        "same",
        "older",
        "interrupted",
        "malformed",
        "missing-platform",
        "declined",
        "retry",
    ] {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        let mut manifest = original.clone();
        manifest["platforms"][platform_key]["url"] = Value::String(format!("{base}/{filename}"));
        match mode {
            "same" => manifest["version"] = "6.0.3".into(),
            "older" => manifest["version"] = "4.0.15".into(),
            // Una versión distinta a la firmada, sea cual sea la publicada.
            "version" => manifest["version"] = "6.99.0".into(),
            _ => {}
        }
        let mut payload = data.clone();
        if mode == "corrupt" {
            payload[100] ^= 1
        }
        if mode == "missing-platform" {
            manifest["platforms"]
                .as_object_mut()
                .unwrap()
                .remove(platform_key);
        }
        let manifest = if mode == "malformed" {
            b"{".to_vec()
        } else {
            serde_json::to_vec(&manifest).unwrap()
        };
        let handle = std::thread::spawn(move || {
            for i in 0..if matches!(
                mode,
                "older" | "same" | "malformed" | "missing-platform" | "declined"
            ) {
                1
            } else {
                2
            } {
                let (mut stream, _) = listener.accept().unwrap();
                stream
                    .set_read_timeout(Some(Duration::from_secs(6)))
                    .unwrap();
                let mut request = [0u8; 8192];
                let len = stream.read(&mut request).unwrap();
                assert!(request[..len].starts_with(b"GET /"));
                let bytes = if i == 0 { &manifest } else { &payload };
                let mime = if i == 0 {
                    "application/json"
                } else {
                    "application/octet-stream"
                };
                write!(stream,"HTTP/1.1 200 OK\r\nConnection: close\r\nContent-Type: {mime}\r\nContent-Length: {}\r\n\r\n",bytes.len()).unwrap();
                if mode == "interrupted" && i == 1 {
                    stream.write_all(&bytes[..bytes.len() / 2]).unwrap();
                } else {
                    stream.write_all(bytes).unwrap();
                }
            }
        });
        let builder = app.updater_builder();
        let updater = builder
            .endpoints(vec![format!("{base}/latest.json").parse().unwrap()])
            .unwrap()
            .timeout(Duration::from_secs(10))
            .build()
            .unwrap();
        tauri::async_runtime::block_on(async {
            let checked = updater.check().await;
            if matches!(mode, "malformed" | "missing-platform") {
                assert!(checked.is_err() || checked.unwrap().is_none());
                return;
            }
            let update = checked.unwrap();
            if mode == "declined" {
                assert!(update.is_some());
                return;
            }
            if matches!(mode, "older" | "same") {
                assert!(update.is_none())
            } else {
                let u = update.unwrap();
                let downloaded = u.download(|_, _| {}, || {}).await;
                if matches!(mode, "valid" | "retry") {
                    let result = downloaded.unwrap();
                    assert_eq!(result, data);
                    // Exclusivo de la VM desechable sin red. La descarga ya pasó
                    // la verificación del plugin con la clave pública de producción.
                    if mode == "valid" && std::env::var("RL_VM_UPDATE").as_deref() == Ok("6.0.4") {
                        assert_eq!(std::env::var("COMPUTERNAME").unwrap(), "RLVM51");
                        assert_eq!(filename, format!("RetroLimpia-6.0.4-{arch}-setup.exe"));
                        assert_eq!(u.version, "6.0.4");
                        assert!(dir.join("Autounattend.xml").is_file());
                        let local =
                            std::path::PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap());
                        assert!(local.join("RetroLimpia 5/retrolimpia-next.exe").is_file());
                        std::fs::write(
                            local.join("RetroLimpia5/actualizacion-pendiente.txt"),
                            u.version.as_bytes(),
                        )
                        .unwrap();
                        u.install(result).unwrap();
                        panic!("El instalador no tomó el control");
                    }
                } else {
                    assert!(downloaded.is_err());
                    println!("Rechazo {mode}: {}", downloaded.unwrap_err())
                }
            }
        });
        handle.join().unwrap();
        println!("PASS {mode}");
    }
}
