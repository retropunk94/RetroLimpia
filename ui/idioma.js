// Panel rápido en inglés. El panel está escrito en español; si eliges English en Ajustes,
// cada texto que aparece en pantalla se cambia por su traducción (también los que llegan
// después, como avisos o resultados). Los números se conservan: "# días" → "# days".
(function () {
  const EN = {
    "# ARCHIVOS ANALIZADOS · # MS": "# FILES SCANNED · # MS",
    "# GiB en total": "# GiB in total",
    "# GiB libres": "# GiB free",
    "# KiB en # candidatos": "# KiB in # candidates",
    "# KiB para revisar": "# KiB to review",
    "# archivos candidatos en # ms. Revisa las categorías antes de limpiar.": "# candidate files in # ms. Review the categories before cleaning.",
    "# con aviso": "# with warnings",
    "# de # archivos": "# of # files",
    "# de # procesos": "# of # processes",
    "# días": "# days",
    "# entradas": "# entries",
    "# hilos": "# threads",
    "# ms · # días · # archivos candidatos": "# ms · # days · # candidate files",
    "# puntos para revisar": "# points to review",
    "# resultados sin éxito completo. Comprueba su estado actual.": "# results not fully successful. Check their current status.",
    "A · Referencia": "A · Baseline",
    "ALMACENAMIENTO": "STORAGE",
    "Abrir Windows Update ↗": "Open Windows Update ↗",
    "Abrir consejos de Retro": "Open Retro's tips",
    "Activado": "On",
    "Activar # minutos": "Turn on for # minutes",
    "Actividad en vivo": "Live activity",
    "Actualizaciones": "Updates",
    "Actualizaciones automáticas": "Automatic updates",
    "Actualizar": "Refresh",
    "↻ Actualizar": "↻ Refresh",
    "Actualizar información del equipo": "Refresh PC information",
    "Adaptadores registrados. Puede haber entradas históricas.": "Registered adapters. There may be old entries.",
    "Alto rendimiento disponible.": "High performance available.",
    "Analiza ocho grupos de cachés. No se vacía la Papelera ni se borran archivos automáticamente.": "Scans eight cache groups. The Recycle Bin is not emptied and nothing is deleted automatically.",
    "Analizar cachés": "Scan caches",
    "Antes de jugar": "Before you play",
    "Antigüedad mínima": "Minimum age",
    "Antigüedad mínima de # días · # entradas omitidas. Selecciona solo las cachés que quieras revisar.": "Minimum age # days · # entries skipped. Select only the caches you want to review.",
    "Análisis completo · # ms": "Scan complete · # ms",
    "Avisos del proveedor de sincronización": "Sync provider notifications",
    "B · Con cambios": "B · With changes",
    "Borrar historial local": "Clear local history",
    "Borrar sesiones": "Clear sessions",
    "Buscar actualización": "Check for update",
    "Buscar por proceso o PID…": "Search by process or PID…",
    "Buscar proceso": "Search process",
    "COMPROBACIONES SIN AVISOS": "CHECKS WITHOUT WARNINGS",
    "CONTROL PERSONAL": "PERSONAL CONTROL",
    "Cambiar filtro": "Change filter",
    "Cerrar ×": "Close ×",
    "Compara dos CSV de tiempos de fotograma. Admite MsBetweenPresents o FrameTime en milisegundos. Elige la misma aplicación en ambas capturas. Máximo # MiB por archivo.": "Compare two frame-time CSVs. Supports MsBetweenPresents or FrameTime in milliseconds. Pick the same app in both captures. Up to # MiB per file.",
    "Compara dos partidas": "Compare two sessions",
    "Comparar FPS desde CSV ↗": "Compare FPS from CSV ↗",
    "Comprueba discos, controladores y reinicios. Tú eliges qué cambiar.": "Checks drives, drivers and restarts. You choose what to change.",
    "Con errores": "With errors",
    "Configuración de Windows ↗": "Windows Settings ↗",
    "Configurar pantallas ↗": "Display settings ↗",
    "Consejos de Retro ✦": "Retro's tips ✦",
    "Consejos de Windows": "Windows tips",
    "Controladores": "Drivers",
    "Correcto": "OK",
    "Cuando analices tu PC, aquí verás las candidatas a limpieza y el tiempo del análisis.": "When you scan your PC, you will see cleanup candidates and scan time here.",
    "Código #": "Code #",
    "DIAGNÓSTICO LOCAL": "LOCAL DIAGNOSIS",
    "DISCO C:": "DRIVE C:",
    "Desactiva la preferencia de instalación silenciosa de contenido sugerido.": "Turns off silent installation of suggested content.",
    "Desactiva las sugerencias de aplicaciones en el menú Inicio.": "Turns off app suggestions in the Start menu.",
    "Desactivado": "Off",
    "Desactivar": "Turn off",
    "Descarga firmada y reinicio tras un minuto sin actividad en la aplicación, sin tareas ni modo juego.": "Signed download and restart after one idle minute in the app, with no tasks or game mode running.",
    "Descargar e instalar versión firmada": "Download and install signed version",
    "Diagnóstico": "Diagnostics",
    "Discos y batería": "Drives and battery",
    "Dispositivos": "Devices",
    "El plan Alto rendimiento puede aumentar consumo y temperatura. Solo se cambia al pulsar el botón. Se intenta recuperar al cerrar o tras # minutos. Si hay un cierre inesperado, revisa el aviso al volver a abrir.": "The High performance plan can raise power use and temperature. It only changes when you press the button. It is restored on close or after # minutes. If the app closes unexpectedly, check the notice when you reopen it.",
    "Elige qué revisar": "Choose what to review",
    "Energía temporal": "Temporary power",
    "Entradas del registro Run. Pueden estar desactivadas. Consulta su estado en Windows.": "Run registry entries. They may be disabled. Check their status in Windows.",
    "Equipo completo": "Whole PC",
    "Equipo completo · # muestras · # % CPU · # GiB": "Whole PC · # samples · # % CPU · # GiB",
    "Esperando archivo…": "Waiting for file…",
    "Estado físico · Espacio · Reinicio": "Health · Space · Restart",
    "FPS = # / intervalo medio. #% low usa la media del # % de intervalos más lentos. P# es el tiempo que no supera el # % de las muestras. Los intervalos entre presentaciones no miden directamente lo que muestra la pantalla.": "FPS = # / average interval. #% low uses the mean of the slowest # % of intervals. P# is the time that # % of samples stay under. Present intervals do not directly measure what the screen shows.",
    "FPS y tirones": "FPS & stutter",
    "Falta un controlador. Comprueba primero Windows Update y el fabricante del equipo.": "A driver is missing. Check Windows Update and your PC maker first.",
    "Filtra por nombre o editor": "Filter by name or publisher",
    "Filtrar inventario": "Filter inventory",
    "Gestionar en Windows ↗": "Manage in Windows ↗",
    "Historial completo ↗": "Full history ↗",
    "Historial de Windows Update · # entradas": "Windows Update history · # entries",
    "Historial de actualizaciones": "Update history",
    "Identificador publicitario": "Advertising ID",
    "Importa dos capturas para comparar. Los archivos se procesan en tu equipo.": "Import two captures to compare. Files are processed on your PC.",
    "Iniciar medición": "Start measuring",
    "Instalación de apps sugeridas": "Suggested app installs",
    "Inventario": "Inventory",
    "La consulta usa GitHub. Las versiones de la aplicación y las actualizaciones de Windows se consultan por separado.": "The check uses GitHub. App versions and Windows updates are checked separately.",
    "La fecha de un driver no indica por sí sola que esté obsoleto. En Surface prioriza las actualizaciones de Microsoft.": "A driver's date alone does not mean it is outdated. On Surface, prefer Microsoft updates.",
    "La fecha por sí sola no confirma que falte una actualización. En Surface comprueba Windows Update y el modelo del equipo antes de cambiar un controlador.": "The date alone does not confirm an update is missing. On Surface, check Windows Update and your model before changing a driver.",
    "Limita el uso del identificador publicitario de tu cuenta por las aplicaciones.": "Limits apps' use of your account's advertising ID.",
    "Limpieza": "Cleanup",
    "Los shaders ahorran trabajo a la GPU. Si el juego funciona bien, conserva sus cachés.": "Shaders save the GPU work. If the game runs well, keep their caches.",
    "MEMORIA RAM": "RAM",
    "MI EQUIPO": "MY PC",
    "Mayor tamaño primero": "Largest first",
    "Medir una partida →": "Measure a session →",
    "Memoria": "Memory",
    "Mi equipo": "My PC",
    "Modo Juego": "Game Mode",
    "Modo Juego de Windows ↗": "Windows Game Mode ↗",
    "Mover a la Papelera": "Move to Recycle Bin",
    "No disponible": "Not available",
    "No hay alertas en las lecturas disponibles. Revisa la actividad antes y después de tu próxima partida.": "No alerts in the available readings. Check activity before and after your next session.",
    "No se encontraron entradas.": "No entries found.",
    "Nombre": "Name",
    "Oculta recomendaciones del proveedor en el Explorador de archivos.": "Hides provider recommendations in File Explorer.",
    "Optimizar mi PC →": "Optimize my PC →",
    "Ordenar por": "Sort by",
    "Otro consejo": "Another tip",
    "PROCESADOR": "PROCESSOR",
    "Pantalla activa según WMI": "Active display according to WMI",
    "Pantallas y gráficos": "Displays and graphics",
    "Pausar lista": "Pause list",
    "Preferencia verificada en el registro. Puede tardar en reflejarse en Windows.": "Preference verified in the registry. It may take a while to show in Windows.",
    "Privacidad": "Privacy",
    "Privacidad y sugerencias": "Privacy and suggestions",
    "Proceso a medir": "Process to measure",
    "Procesos": "Processes",
    "Programas": "Programs",
    "Programas de escritorio registrados. El tamaño es una estimación del instalador.": "Registered desktop programs. Size is the installer's estimate.",
    "Puede causar tirones al regenerar shaders.": "May cause stutter while shaders are rebuilt.",
    "RAM física": "Physical RAM",
    "RENDIMIENTO EN JUEGOS": "GAMING PERFORMANCE",
    "RETRO / DIAGNÓSTICO": "RETRO / DIAGNOSIS",
    "RETRO · CONSEJO": "RETRO · TIP",
    "Reanudar lista": "Resume list",
    "Reduce los mensajes de sugerencias del sistema.": "Reduces system suggestion messages.",
    "Reducir movimiento": "Reduce motion",
    "Activar movimiento": "Turn on motion",
    "Registra CPU y memoria cada # segundos. Puedes aislar un juego sin cerrar Discord, OBS ni otros procesos.": "Logs CPU and memory every # seconds. You can isolate a game without closing Discord, OBS or other apps.",
    "Reinicio": "Restart",
    "Reinicios y apagados · # eventos": "Restarts and shutdowns · # events",
    "Repetir revisión": "Check again",
    "Repite la medición sobre el mismo proceso para comparar.": "Repeat the measurement on the same process to compare.",
    "Restaurar": "Restore",
    "Restaurar este lote": "Restore this batch",
    "Resumen": "Overview",
    "Revisa discos, controladores, pantallas conectadas, reinicios y actualizaciones. No se instalará nada.": "Checks drives, drivers, connected displays, restarts and updates. Nothing will be installed.",
    "Revisar": "Review",
    "Revisar cachés →": "Review caches →",
    "Revisar mi PC": "Check my PC",
    "Revisar mi PC →": "Check my PC →",
    "Revisar selección": "Review selection",
    "Revisar selección · # KiB": "Review selection · # KiB",
    "SESIÓN DE JUEGO": "GAME SESSION",
    "Se muestran hasta # resultados históricos. Una actualización fallida puede haber sido reemplazada.": "Up to # past results are shown. A failed update may have been replaced since.",
    "Segunda vida para tu PC": "A second life for your PC",
    "Serie #": "Series #",
    "Sin datos para mostrar.": "No data to show.",
    "Sin señales detectadas": "No signals detected",
    "Sistema": "System",
    "Solo se modifican ajustes de tu cuenta. El efecto depende de la versión y de las políticas de Windows.": "Only your account's settings change. The effect depends on the Windows version and policies.",
    "Sugerencias en Inicio": "Start menu suggestions",
    "Termina la sesión o limpieza antes de instalar.": "Finish the session or cleanup before installing.",
    "Termina primero la operación o la sesión.": "Finish the current operation or session first.",
    "Terminar medición": "Stop measuring",
    "Todas las herramientas ↗": "All tools ↗",
    "Tu PC, bajo control": "Your PC, under control",
    "Ver cachés": "View caches",
    "Ver detalle →": "View details →",
    "Ver diagnóstico →": "View diagnosis →",
    "Ver inicio": "View startup",
    "Ver procesos ↗": "View processes ↗",
    "Ver programas": "View programs",
    "Volver": "Back",
    "Volver a comprobar": "Check again",
    "Windows Update y mantenimiento del sistema": "Windows Update and system maintenance",
    "¿Mejoraron los tirones?": "Did stutter improve?",
    "¿Qué necesita tu equipo?": "What does your PC need?",
    "¿Va lento o ya tiene sus años? Te digo qué lo frena y lo optimizo paso a paso. Todo se puede deshacer.": "Slow or getting old? I tell you what slows it down and optimize it step by step. Everything can be undone.",
    "Última publicación estable · v#. No se ofrece un paquete compatible con esta versión.": "Latest stable release · v#. No compatible package is offered for this version.",
    "Últimas mediciones": "Latest measurements",
    "Últimos # días, hasta # eventos. Un mismo episodio puede generar varios. Un apagado inesperado por sí solo no identifica la causa.": "Last # days, up to # events. One episode can create several. An unexpected shutdown alone does not identify the cause.",
    "Últimos análisis": "Latest scans",
    "● Monitoreo local": "● Local monitoring",
    "♥ Donar": "♥ Donate",
    "Conectando…": "Connecting…",
    "Consultando Windows…": "Asking Windows…",
    "Consultar plan": "Check plan",
    "Leyendo el registro de Windows…": "Reading the Windows registry…",
    "Medir": "Measure",
    "Comparar capturas": "Compare captures",
    "¿Hay tirones?": "Stuttering?",
    "Revisa el #% low junto con los FPS medios. Un promedio alto puede esconder pausas largas.": "Check the #% low next to average FPS. A high average can hide long pauses.",
  };
  const NUM = /\d+(?:[.,]\d+)*/g;
  // Conserva los espacios de los bordes (separan palabras de otros textos) y normaliza los de dentro
  const envolver = (t, nuevo) => (t.match(/^[\s\u00a0]*/)[0] + nuevo + t.match(/[\s\u00a0]*$/)[0]);
  const traducir = (t) => {
    const limpio = t.replace(/[\s\u00a0]+/g, " ").trim();
    if (!limpio) return null;
    if (EN[limpio]) return envolver(t, EN[limpio]);
    const nums = limpio.match(NUM);
    if (!nums) return null;
    const plantilla = EN[limpio.replace(NUM, "#")];
    if (!plantilla) return null;
    let i = 0;
    return envolver(t, plantilla.replace(/#/g, () => (i < nums.length ? nums[i++] : "#")));
  };
  const ATR = ["title", "aria-label", "placeholder"];
  function pasar(raiz) {
    if (raiz.nodeType === 3) { const n = traducir(raiz.nodeValue); if (n && n !== raiz.nodeValue) raiz.nodeValue = n; return; }
    if (raiz.nodeType !== 1 || raiz.closest?.("script,style,svg")) return;
    for (const a of ATR) if (raiz.hasAttribute?.(a)) { const n = traducir(raiz.getAttribute(a)); if (n) raiz.setAttribute(a, n); }
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let x;
    while ((x = w.nextNode())) {
      if (x.nodeType === 3) { if (!x.parentElement?.closest("script,style,svg")) { const n = traducir(x.nodeValue); if (n && n !== x.nodeValue) x.nodeValue = n; } }
      else for (const a of ATR) if (x.hasAttribute(a)) { const n = traducir(x.getAttribute(a)); if (n) x.setAttribute(a, n); }
    }
  }
  let obs = null;
  function activar() {
    document.documentElement.lang = "en";
    pasar(document.body);
    obs = new MutationObserver((cambios) => {
      for (const c of cambios) {
        if (c.type === "characterData") pasar(c.target);
        else if (c.type === "attributes") pasar(c.target);
        else c.addedNodes.forEach(pasar);
      }
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATR });
  }
  window.rlPanelIdioma = { traducir, EN };
  (async () => {
    try { const s = await window.rl?.getSettings?.(); if (s?.idioma === "en") activar(); } catch (_) {}
  })();
})();
