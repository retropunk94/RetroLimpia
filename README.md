# RetroLimpia 6 · Rust y Tauri

[**Descargar RetroLimpia 6.0.6 para Windows x64**](https://github.com/retropunk94/RetroLimpia/releases/download/v6.0.6/RetroLimpia-6.0.6-x64-setup.exe) · [x86](https://github.com/retropunk94/RetroLimpia/releases/download/v6.0.6/RetroLimpia-6.0.6-x86-setup.exe) · [ARM64 (6.0.4)](https://github.com/retropunk94/RetroLimpia/releases/download/v6.0.4/RetroLimpia-6.0.4-arm64-setup.exe) · [Página oficial](https://retropunk94.github.io/RetroLimpia/)

**Novedades de la 6.0.6** · «Actualizar todo» ya no instala BIOS ni firmware, cerrar procesos no congela RetroLimpia y el punto de restauración tiene un límite de espera.

**Novedades de la 6.0.5** · Segunda vida para PCs viejitos o lentos (mejoras seguras con vuelta atrás) y el botón «Mi PC va lento AHORA». Desinstalar borra los rastros escondidos, «Acabo de formatear» tiene perfiles, diseño Grafito neón, cursor Retro y casi cero consumo minimizado.

Si BITS impide salir del Modo Juego de la 6.0.3, cierra la aplicación, instala la versión más reciente encima sin desinstalar y usa Restauración de emergencia.

Desde la 6.0.0 o 6.0.1, abre Ajustes, pulsa Buscar actualizaciones y confirma la instalación una vez. A partir de la 6.0.2, las instalaciones compatibles descargan las novedades en segundo plano y se reinician tras un minuto sin actividad en la aplicación, sin tareas ni modo juego. Puedes desactivar Actualizaciones automáticas en Ajustes. Se respeta la desactivación anterior.

**Si tienes la 4.0.15**, ábrela con Internet y deja que termine la cuenta atrás. La 4.0.16 es el puente que instala la 6 e importa tus ajustes compatibles; después la 6 se pone al día sola con la versión más reciente. No desinstales la 4 ni ejecutes el puente a mano. Las tareas, juegos y avisos pendientes pueden aplazar la actualización.

RetroLimpia 6 incluye mapa de espacio, búsqueda de duplicados, comparación de rendimiento, seis temas y cinco perfiles. Retro te guía por las novedades. [Guía y pruebas](VERIFICACION-6.md) · [Comunidad](https://discord.gg/55zDGujkgU)

## Compilación

El proceso de escritorio es Tauri. Rust coordina el panel rápido y ejecuta los módulos PowerShell integrados. build.rs combina renderer y suite en ui/suite durante la compilación. Edita las fuentes originales. El punto de entrada de Electron se conserva como referencia de la 4.

El código de la 6 está en src-tauri, ui, renderer y suite. Para compilar en Windows usa Rust MSVC, Windows SDK, WebView2 y Node. Ejecuta los comandos desde esta carpeta con PowerShell 7.

~~~powershell
npm install --prefix dist/qa @tauri-apps/cli@2.13.1 jsdom@26
node tools/test-lab.cjs
node tools/test-apoyo.cjs
node tools/test-six.cjs
cargo test --locked --manifest-path src-tauri/Cargo.toml
Set-Location src-tauri
& ../dist/qa/node_modules/.bin/tauri.cmd build --ci --bundles nsis -- --locked
~~~

Para compilación cruzada añade el destino de Rust y las herramientas C++ correspondientes. x86 requiere NASM y ARM64 requiere Clang y las bibliotecas de MSVC para ARM64. Usa --target i686-pc-windows-msvc o --target aarch64-pc-windows-msvc antes del separador --.

Para la entrega local, prepara las tres arquitecturas normales, los runtimes de Microsoft x86 y x64 en la caché de Tauri y el ARM64 en dist/qa/MicrosoftEdgeWebView2RuntimeInstallerARM64.exe. tools/armar-51.ps1 usa Python, 7-Zip completo en dist/qa/full7z, NSIS y la clave privada del mantenedor fuera del proyecto. Comprueba el contenido y la firma de Microsoft, genera seis instaladores y firma las actualizaciones. Ejecuta tools/test-update.ps1 para comprobar descarga y validación por bucle local sin instalar. Para x86 usa tools/test-update.ps1 -Arquitectura x86. Al preparar nuevas entregas verifica el modo pasivo de NSIS sin idioma previo y conserva el ajuste de tools/idiomas-nsis.ps1. El paquete fuente excluye claves y herramientas externas.
