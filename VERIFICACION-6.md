# RetroLimpia 6.0.4 para Windows

RetroLimpia de Retropunk94. La ventana abre en Revisar mi PC. Pulsa Ctrl + K para encontrar herramientas o Personalizar para cambiar la apariencia. En la barra de título, Retro ofrece consejos y permite repetir el recorrido. La primera visita muestra la presentación y el tour. El recorrido abreviado vuelve al cambiar la versión hasta completarlo o saltarlo.

## Funciones

- Se mantienen las 13 secciones, el panel rápido y los perfiles de usuario de la edición 5. El identificador de instalación y el directorio RetroLimpia 5 se mantienen por compatibilidad con su actualizador.
- Nova, claro, AMOLED, Cyberpunk, minimalista y clásico. Acento, transparencia de cuadros de diálogo, movimiento, escala, orden de secciones, favoritos y tarjetas del escritorio. La escala se aplica al contenido principal. Los perfiles Diario, Gaming, Streaming, Trabajo y Portátil cambian accesos y consejos. No aplican ajustes de energía ni cierran programas por sí solos.
- Personalizar permite importar y exportar el perfil activo. El archivo de configuración puede incluir rutas de juegos y preferencias de privacidad. Revísalo antes de compartirlo.
- Retro ofrece consejos por sección y perfil, recorrido completo o de novedades, modos activo, quieto y oculto, cuatro colores de visor y tres estilos de conversación. Los equipos con menos de 5 GiB de RAM en modo automático reducen animaciones. Se respeta la preferencia de movimiento reducido de Windows.
- Comparar guarda una primera medición en memoria hasta completar la segunda. Cada una promedia cuatro lecturas de uso de CPU y RAM en unos tres segundos. Mantén la misma carga y compara varias veces. Un uso menor no demuestra mayor rendimiento. Las acciones de cambio registran lecturas puntuales y las revisiones registran puntuación y hallazgos. Se conservan hasta 50 entradas en el almacenamiento local. No se envían a un servidor.
- El diagnóstico de carga busca varias muestras elevadas seguidas. Las temperaturas y la salud de discos dependen de los sensores y permisos disponibles. ACPI puede medir una zona térmica y no un núcleo de CPU. No se instalan controladores de sensores.
- Mapa de espacio y Duplicados analizan una carpeta elegida en el selector de Windows. El mapa muestra las 20 entradas más grandes del primer nivel por tamaño lógico. Se omiten enlaces y archivos sin conexión. Duplicados compara tamaños y SHA-256 de archivos no vacíos. Límite de 100 000 entradas, 8 GiB leídos, 100 grupos y 12 rutas visibles por grupo. Las coincidencias pueden incluir enlaces físicos. No hay borrado automático.
- Mantenimiento programa revisiones informativas de cachés y actualizaciones con la aplicación en la bandeja. Requiere habilitar el inicio con Windows. No se ejecuta como servicio con la sesión cerrada. No elimina archivos por su cuenta.

## Medición de laboratorio

En el equipo de desarrollo, siete pasadas por 5 000 archivos de 512 bytes en 50 directorios. La mediana de Get-PathSize en PowerShell fue de 195,8744 ms y la del recorrido Rust de 12,169 ms, con 2 560 000 bytes contados en cada ejecución. La relación de las medianas es 16,1 en esta tarea sintética. Son implementaciones diferentes y el orden fijo de las pasadas puede favorecer a la segunda por la caché del sistema. No es una mejora medida frente a la 5.1.1, que ya tenía el recorrido Rust. Repetir con tools/bench-lab.ps1.

## Distribución

En el ZIP portable, Iniciar.cmd selecciona el ejecutable de la arquitectura. El instalador offline incluye WebView2. La firma de Tauri protege el actualizador y no equivale a Authenticode del editor. El instalador conserva las claves de registro anteriores para actualizar la misma instalación. El nombre visible es RetroLimpia 6.

En la entrega anterior, el puente 4.0.16 instalaba la 6.0.0 desde la 4.0.15. En dos máquinas virtuales Windows 10 x64 con el proveedor de GitHub y un repositorio de ensayo, la migración se completó sin clics en 31 segundos. Se verificaron 27 valores en inglés y 29 en español, el inicio con Windows activado y desactivado, el archivo de preferencias original y la copia de recuperación. Para usuarios de la 5.1.1 se mantiene el canal de Tauri con confirmación.

Windows 10 y 11 con WebView2. El hardware ARM64 requiere validación nativa. El alcance de las pruebas se documenta en el informe de entrega.

## Actualización automática desde la 6.0.2

En la versión instalada se consulta GitHub tras iniciar y cada seis horas mientras la aplicación esté abierta. La opción está activa de forma predeterminada y conserva una desactivación anterior. Puedes cambiarla en Ajustes o en el panel rápido. Si la aplicación se cierra, la descarga en memoria se descarta. La versión portable requiere intervención manual.

Una descarga solo se acepta si coincide con la versión estable publicada, la dirección oficial, la firma de Tauri y el nombre firmado del instalador de la arquitectura correspondiente. El reinicio automático espera al menos un minuto sin interacción en RetroLimpia. Los diálogos, el modo juego, las tareas y los planes de energía pendientes pueden aplazarlo. La inactividad se mide dentro de la aplicación, no en el resto de Windows.

El instalador por usuario trabaja sobre la instalación existente. El supervisor conserva una copia del ejecutable anterior, espera a que termine el instalador y comprueba que la interfaz nueva confirma el arranque. Si el instalador falla o el nuevo proceso termina antes de confirmar, intenta restaurar el ejecutable y el número de versión y bloquea el reintento automático de esa versión. La recuperación no revierte todo Windows ni sustituye una copia de seguridad. Si un proceso sigue abierto pero no confirma el arranque en 100 segundos, se evita cerrarlo a la fuerza. La recuperación puede requerir intervención si Windows bloquea los archivos.

En la 6.0.0 y la 6.0.1 hay que confirmar una vez desde Ajustes. El puente de la 4.0.15 x64 conserva su flujo automático y ahora instala la 6.0.4.

## Pruebas de la 6.0.4

- Modo Juego deja de detener servicios de Windows. En PowerShell 5.1 y 7 se simuló un BITS que falla dos veces y vuelve a responder. Se comprobaron el reintento independiente, la recuperación del plan de energía y la conservación del estado ante fallos de escritura.
- Windows 10 x64 y x86 en máquinas virtuales. Una sesión antigua de prueba con BITS pendiente dejó de bloquear el modo normal. Se comprobó la instalación sobre la 6.0.3 con estado antiguo y, por separado, la actualización firmada desde la 6.0.3, el reinicio, el estado conservado, la instalación sin conexión y la desinstalación.
- Windows 11 ARM64 en GitHub Actions. Actualización desde la 6.0.3 con el instalador, comprobación de estado y prueba del actualizador firmado. En las tres arquitecturas pasaron 17 pruebas ordinarias de Rust y 60 comprobaciones de la aplicación.
- Drivers explica el código 10. La orientación para AMD PSP no sustituye una prueba en el equipo afectado. Sin el nombre de la detección del antivirus no se pudo reproducir el bloqueo comunicado en la 4.0.15.
- Puente de 4.0.15 a 6.0.4 por 4.0.16 en dos máquinas virtuales x64 con descarga local completa. Se leyeron desde disco 27 y 29 campos de preferencias de los perfiles de prueba. En x86 se rechazó el puente incompatible y se comprobó la instalación directa.

## Pruebas de la 6.0.3

- Windows 10 x64 y x86, en máquinas virtuales desechables sin red. Limpieza detectó un archivo bloqueado, liberó 77 bytes y recuperó los 55 restantes al reintentar. Modo Juego suave restauró el plan de energía. Se simularon errores persistentes en servicios, energía y archivo de recuperación, reutilización de identificadores de proceso y restauración de la prioridad original. Las sesiones anteriores a 6.0.3 no guardaban esa prioridad.
- Prueba de 5.000 archivos temporales, cancelación, recuento de bytes y reintento. La interfaz diferencia archivos en uso, solo lectura y acceso denegado. La nueva medición puede incluir archivos regenerados. Se reintentan categorías con omisiones y espacio medible tras confirmar. La papelera queda excluida del reintento.
- Windows 10 x64 y x86. Actualización desde 6.0.2 mediante el complemento de Tauri con servidor local, validación de firma, comprobación del ejecutable, reapertura, conservación del archivo de prueba, 60 comprobaciones normales y 60 compactas. Instalación sin conexión, 60 comprobaciones y desinstalación.
- Windows 11 ARM64 en un ejecutor nativo. Instalación sobre 6.0.2, estado local, huella del ejecutable y 60 comprobaciones en modo compacto. En las tres arquitecturas se ejecutaron 17 pruebas de Rust y la prueba del complemento de actualización con paquetes válidos, manipulados e interrumpidos.
- En Windows 10 x64 se probó la actualización automática desde una 6.0.2 instrumentada con origen local, preferencias sintéticas y la clave pública de producción. El paquete de destino fue el instalador firmado de distribución. Sin interacción tras el arranque, se comprobaron el recibo, el ejecutable y las preferencias persistidas de WebView2. La copia inicial desde el CD virtual heredaba el atributo de solo lectura y la 6.0.2 no pudo reemplazarla. Se repitió el ensayo conservando los atributos del archivo instalado. La actualización requiere acceso de escritura. Al inyectar un fallo después de instalar se recuperó la huella de la 6.0.2 y se bloqueó el reintento de esa versión. La primera lectura del registro de WebView2 no confirmó el perfil tras la reversión. Al repetir la prueba, el propio cliente recuperado leyó los seis ajustes personalizados antes de aplicar los valores predeterminados.
- El puente de la 4.0.15 x64 se probó desde un servidor de laboratorio en inglés y español. Se verificaron 27 y 29 campos respectivamente, el inicio con Windows, la copia de recuperación y el ejecutable. En x86 se confirmó el rechazo del puente incompatible y se usó el instalador directo.
- No se midieron los tirones del equipo que originó el reporte. La recuperación de emergencia aplica los cambios registrados sin reabrir programas y mantiene el archivo de recuperación si Windows rechaza un paso.

## Pruebas de la 6.0.2

- Windows 10 x86 y x64. Instalación desde la 6.0.1 mediante el complemento de Tauri en laboratorio, reapertura, archivo de control, hash, instalación sin conexión, desinstalación y 60 comprobaciones por modo. En Windows 11 ARM64 se probó la instalación sobre la 6.0.1 y se completaron las 60 comprobaciones compactas.
- Windows 10 x64. Dos migraciones desde la 4.0.15 mediante el puente de Electron y un servidor local. Se comprobaron 27 valores en inglés y 29 en español. En x86 se comprobó el rechazo de la versión antigua y la instalación directa.
- Dos máquinas Windows 10 x64 con compilaciones instrumentadas, fuente de prueba sin red y clave de laboratorio independiente. Se simuló una entrega posterior 6.0.3. Tras iniciar la 6.0.2, sin interacción, se verificó la actualización automática en una máquina. En la otra se provocó un fallo después de instalar y antes del primer arranque, y se comprobó la recuperación del ejecutable anterior por hash. En ambas se leyeron los ajustes originales antes de aplicar valores predeterminados, incluidos modo experto, frecuencia, cuarentena, mascota, restos y juego personalizado. No se distribuyen los paquetes ni la clave de ensayo.
- Se comprobaron también la desactivación, la actividad del usuario, los diálogos y las tareas pendientes con temporizadores simulados. Las pruebas no garantizan el comportamiento de todos los equipos ni la recuperación frente a un corte de energía.

## Verificación de la 6.0.1

- En Windows 10 x86 y x64 se comprobó la actualización desde 6.0.0 con el complemento de Tauri y un origen local. Se verificaron el hash instalado, el nombre visible, la reapertura y la conservación de un archivo de control. Pasaron las 60 comprobaciones normales, compactas y de instalación offline en cada arquitectura. También se verificó la desinstalación.
- En dos sesiones de Windows 10 x64 la 4.0.15 original migró con el puente 4.0.16 sin intervención tras el inicio. Se comprobaron en disco 27 de 27 valores en inglés y 29 de 29 en español. Se utilizó el servidor de ensayo local. En x86 el puente rechazó la plataforma incompatible y el instalador directo completó 60 comprobaciones.
- En Windows 11 ARM64 se verificaron la instalación sobre 6.0.0, la identidad del ejecutable, un archivo de control y las 60 comprobaciones en modo compacto. El inventario tardó más de 45 segundos. Se recuperaron los datos disponibles y quedaron señaladas como pendientes las consultas de estado de discos, batería, eventos e historial de actualizaciones.
- En cada arquitectura pasaron 17 pruebas de Rust y 10 escenarios del complemento de actualización con un servidor local, incluidos el rechazo de un paquete alterado, la versión incorrecta y la descarga interrumpida. La aplicación distribuida usa HTTPS. La versión 6 busca al iniciar si el usuario lo activa y solicita confirmación antes de instalar.
- La prueba de limpieza se hizo en un directorio temporal con 5.000 archivos, uno bloqueado. Se verificaron la cancelación, la reanudación con una nueva limpieza y la suma de bytes. La detección de descargas de NVIDIA App es local. No consulta el catálogo completo ni instala controladores.

## Antecedentes de la 6.0.0

Las compilaciones x64 y x86 superaron las 60 comprobaciones de inicio, navegación, vistas en dos idiomas, panel rápido, personalización, herramientas y guía, en ventana normal y compacta con gráficos básicos. Ambas completaron 16 pruebas de Rust y 10 casos del actualizador mediante servidor local. Los ensayos de interfaz con datos simulados cubrieron temas, favoritos, orden, frecuencia, comparación, buscador, presentación de resultados y rutas con caracteres especiales.

En dos máquinas virtuales Windows 10 19044 x64 y x86, se instaló la 5.1.1 y se comprobó el salto a 6.0.0 con el complemento de Tauri. El programa de prueba sustituye el origen público y la acción de confirmar. Se comprobó la versión registrada, la reapertura, la eliminación del recibo pendiente, el hash del ejecutable y la conservación de un archivo de control. También se instalaron las variantes offline, se ejecutaron sus 60 comprobaciones y se desinstalaron. Los registros y una captura de la autoprueba se encuentran en pruebas. Las lecturas en directo se desactivan durante la autoprueba.

En la 6.0.0 no se probó ARM64 de forma nativa. No se probaron en todos los equipos sensores, cambios de controladores o desinstalaciones de programas de terceros. No se realizaron pagos reales. Las pruebas no garantizan ausencia de fallos.

## Revisión de la interfaz y del envío de reportes
En Windows 11 x64 se comprobó el envío desde la portable al foro privado. La publicación de prueba recibió la etiqueta Pendiente, una captura automática JPEG de 1190 × 790 y un registro TXT cuyo contenido coincidía con la vista previa. Se corrigió el fallo de captura al interpretar los colores del tema. La prueba incluyó el anuncio de novedades y el selector de tarjetas por Ko-fi y PayPal por StreamElements. No se realizó una transacción. Las pruebas de máquinas virtuales anteriores corresponden a la compilación previa a estos cambios.
