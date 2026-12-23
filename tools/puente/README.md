# Puente de RetroLimpia 4.0.15 x64 a 6.0.4

No ejecutar el EXE del puente como instalador nuevo. La aplicación anterior lo inicia desde la copia que verifica con SHA-512. Para una instalación nueva corresponde el instalador de la 6.

## Preparación

1. Desde la raíz, compilar Tauri para las tres arquitecturas y ejecutar `./tools/armar-51.ps1` con la clave local de publicación. Los instaladores silenciosos deben omitir el selector de idioma.
2. Ejecutar `node tools/puente/test.cjs` y `./tools/puente/build.ps1` con PowerShell 7. Verificar los archivos de dist/puente-604/4.0.16. El script valida la firma de Tauri antes de incorporar el instalador x64. El transporte antiguo depende de la huella SHA-512 de latest.yml. No hay firma Authenticode del puente.
3. En el laboratorio aislado dist/qa/vm51, ejecutar `python ../../../tools/puente/vm.py x64` o `x64-es` o `x86` con los discos de laboratorio de Windows 10 preparados, QEMU WHPX, pycdlib, Pillow y el instalador oficial en ../bridge/old.exe. El laboratorio usa discos temporales, sin adaptador de red. Confirmar el inicio del guion de preparación como administrador solo dentro del invitado. El registro serie empieza con BOOT. A partir de START se observa sin intervenir.

## Funcionamiento

La versión 4 original consulta latest.yml. El instalador del puente verifica el registro y los recursos de la 4.0.15. El lanzador inicia el instalador de la 6 en la sesión de usuario. La 6 lee el JSON de Electron, conserva los valores compatibles, da prioridad a un perfil de Tauri existente y confirma la escritura en el almacenamiento de WebView2. El recibo local puente-4.ok solo contiene versión, cantidad de campos y si existía un perfil previo. No incluye rutas de juegos ni valores de preferencias.

Solo después de recibir confirmación, el puente conserva el binario original como RetroLimpia-4.0.15.exe y deja un lanzador 4.0.16 en la ruta anterior para reutilizar los accesos directos. El perfil antiguo queda en AppData. La tarea de recordatorios antigua puede seguir registrada, pero el lanzador ignora --background. La versión 6 usa el inicio de sesión de Windows del usuario. No se migran marcas de sesión o actualización temporales. Los formatos inválidos se filtran.

## Distribución

El canal estable tiene que servir juntos latest.yml con el instalador 4.0.16 y latest.json con los instaladores firmados de Tauri bajo el tag v6.0.4. Conservar los archivos de Electron en futuras publicaciones mientras se dé soporte a la 4.0.15. Para futuras versiones hay que repetir la prueba del proveedor GitHub real en un repositorio de ensayo y revisar los equipos compartidos, las rutas personalizadas, los errores de arranque y las políticas empresariales. No sustituir los archivos de una versión ya publicada.

La 4.0.15 necesita privilegios de administrador y una sesión activa. La instalación automática respeta el aplazamiento, las partidas en curso y los diálogos de la aplicación. Pueden intervenir Windows o sus políticas. Se requiere WebView2 o acceso a su instalador. El puente se dirige al paquete x64 oficial. Para Windows de 32 bits corresponde la instalación directa de la 6 x86.

## Laboratorio de la versión 6

El guion de la VM prepara la instalación y sustituye únicamente el proveedor de actualización del invitado por un servidor local en 127.0.0.1. No modificar app-update.yml en equipos reales. El proveedor devuelve 404 para el mapa diferencial opcional, lo que permite probar la descarga completa. El perfil de WebView2 previo se aísla en el disco temporal.

Desde dist/qa/vm51, cuando aparezca el escritorio en view.png, escribir verify en control.txt. Para x64-es usar el sufijo es y para x86 el sufijo 86 en los dos nombres de archivo. Aceptar el aviso de preparación del laboratorio en la máquina virtual. En x86 cerrar el aviso de incompatibilidad del instalador original. En x64 no interactuar desde START hasta DONE. Apagar con system_powerdown en el mismo archivo de control. El perfil inglés incluye inicio con Windows y el español lo desactiva. Los registros se llaman bridge6-x64.log, bridge6-x64es.log y bridge6-x86.log.

La versión antigua requiere una sesión activa y privilegios suficientes. Un aviso de confianza pendiente, una partida o una tarea activa pueden aplazar la instalación. El puente mantiene la entrada de instalación antigua y la nueva instalación por usuario. Conservar el directorio interno RetroLimpia 5 por compatibilidad con Tauri.

## Ensayo local anterior de la 6.0.1

En dos sesiones independientes de Windows 10 19044 x64, la 4.0.15 oficial descargó el puente 4.0.16 y se abrió la 6.0.1 sin instalar la 5.1.1. No hubo intervención desde el arranque de la 4.0.15. La preparación previa del laboratorio se hizo con permisos de administrador. El tiempo se mide desde START hasta el recibo de importación. No estima los tiempos de una descarga por Internet.

| Perfil | Inicio con Windows | Cuarentena | Campos de prueba encontrados en disco | Tiempo |
| --- | --- | --- | --- | --- |
| Inglés | Activado | 19 días | 27 de 27 | 28 s |
| Español | Desactivado | 23 días | 29 de 29 | 26 s |

En ambos casos se comprobó el JSON original salvo la marca de versión, el recibo de 29 claves importadas, el registro de inicio de Windows, la copia del ejecutable anterior, la coincidencia del ejecutable nuevo con el extraído del instalador firmado y la permanencia de la 6 abierta tras 12 segundos. El ayudante de Electron anotó el cierre normal de su lanzador, mientras retrolimpia-next siguió abierto. Se mostró el tour al terminar. Los registros de esta prueba están en dist/puente-601/pruebas.

En Windows 10 x86 la 4.0.15 oficial exige 64 bits. Se comprobó el rechazo del puente y la instalación directa de la 6 x86 con 60 comprobaciones correctas. La prueba del puente se hizo con el proveedor local. ARM64 se comprobó por separado con el instalador nativo. No se ha verificado un reinicio completo de Windows ni la recuperación de archivos en cuarentena. El servidor local provocó deliberadamente un 404 del mapa diferencial y Electron descargó correctamente el paquete completo.

## Validación en GitHub

Para repetir el ensayo se necesita una versión de prueba v6.0.4 en retropunk94/rl6-update-lab-4015 con los dos archivos del puente. La prueba sin credenciales requiere acceso público durante la descarga. No cambiar la visibilidad ni publicar sin autorización.

En dist/qa/vm51 ejecutar el guion vm.py con github o github-es. Los sufijos de control son gh y ghes. Estas dos variantes habilitan la red de QEMU y omiten el puente, latest.yml y el instalador de la 6 de la imagen de laboratorio. new.exe solo se usa para comparar la huella. Dentro del invitado se sustituye el nombre del repositorio en app-update.yml y se consulta el feed real. No se inicia el servidor local. Aprobar la preparación antes de START. Tras DONE apagar las máquinas y conservar los registros de serie y las capturas.

Al repetir el ensayo, guardar en dist/puente-604/pruebas-github el informe, los registros y las respuestas de GitHub antes y después. Desde la raíz del proyecto ejecutar python tools/puente/verify-github.py para cotejar las huellas, las etapas y los resultados. El contador de GitHub es informativo.
