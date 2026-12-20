// RetroLimpia - proceso principal de Electron
// Abre la ventana, conecta la interfaz con el motor (scripts de PowerShell)
// y guarda los ajustes. No envía ningún dato a internet (sin telemetría).

const { app, BrowserWindow, ipcMain, shell, net, Tray, Menu, Notification, nativeImage, dialog, screen } = require('electron');
if (process.argv.includes('--graficos-basicos')) app.disableHardwareAcceleration();
const { execFile, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');
const engine = require('./engine');
const pkg = require('../package.json');
// Errores no previstos del proceso principal: se apuntan (diagnostico.log) en vez de perderse
process.on('uncaughtException', (e) => { try { diag('Error no previsto: ' + String(e && e.stack || e).slice(0, 400)); } catch {} });
process.on('unhandledRejection', (e) => { try { diag('Promesa sin control: ' + String(e && e.stack || e).slice(0, 300)); } catch {} });
// Si el programa se cae, Electron deja un informe de fallo SOLO en este PC (no se envía a ningún sitio)
try { require('electron').crashReporter.start({ uploadToServer: false }); } catch {}

const DEMO = process.argv.includes('--demo') || process.platform !== 'win32';
const BACKGROUND = process.argv.includes('--background');   // arrancado con Windows: sin ventana
let win = null;
let tray = null;
let quitting = false;
let installing = false;   // instalando una actualización: no relanzar nada mientras tanto
let timers = [];
let checking = false;

// ---------- Ajustes ----------
const settingsFile = () => path.join(app.getPath('userData'), 'ajustes.json');
const defaultSettings = {
  idioma: (app.getLocale() || 'es').toLowerCase().startsWith('es') ? 'es' : 'en',
  modoExperto: false,
  restosAutomaticos: true,
  puntoRestauracion: true,
  confianzaVista: false,
  diasCuarentena: 7,
  inicioWindows: false,
  recordatoriosPreguntado: false,
  frecuenciaDias: 3,
  ultimaRevision: 0,
  procesosAviso: false,
  bandejaAvisada: false,
  notificaciones: true,
  tourVisto: false,
  ultimoResumen: '',
  relanzarEnBandeja: false,
  ultimaVersion: '',
  modoLigero: 'auto',      // auto | on | off  (bajos recursos)
  mascota: 'activa',       // activa | tranquila | off
  mascotaPresentada: false,
  misJuegos: [], juegoAuto: false, juegoIntensidad: 'equilibrado', juegoCerrar: [], juegoReabrir: true, juegoPartidas: 0, formateoPasos: {},
  sonidoAvisos: true,
  wgSolos: {}, wgOk: {}, wgNoAplica: {}   // programas que se actualizan solos (winget no puede) · última versión que winget dijo instalar
};
function loadSettings() {
  try { return { ...defaultSettings, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; }
  catch { return { ...defaultSettings }; }
}
function saveSettings(s) {
  fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
  fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2), 'utf8');
  return s;
}
const T = (es, en) => (loadSettings().idioma === 'en' ? en : es);

// ---------- Datos (listas de bloatware, protegidos, inicio) ----------
function dataDir() {
  return app.isPackaged ? path.join(process.resourcesPath, 'data') : path.join(__dirname, '..', 'data');
}
// Equipo con pocos recursos: 4 GB de RAM o menos, o 2 núcleos o menos
const EQUIPO_LIMITADO = os.totalmem() <= 4.5 * 1024 ** 3 || (os.cpus() || []).length <= 2;
// Disco de Windows mecánico (HDD): también cuenta como equipo con pocos recursos (se averigua una vez y se guarda)
let discoLento = false;
const equipoLimitado = () => EQUIPO_LIMITADO || discoLento;
function ligeroActivo(s) { s = s || loadSettings(); return s.modoLigero === 'on' || (s.modoLigero !== 'off' && equipoLimitado()); }
function revisarDisco() {
  if (DEMO || process.platform !== 'win32') return;
  const s = loadSettings();
  if (s.discoTipo) { discoLento = s.discoTipo === 'HDD'; return; }
  // Una sola vez, un rato después de abrir, para no sumar trabajo al arranque
  setTimeout(() => {
    const cmd = "$n=(Get-Partition -DriveLetter $env:SystemDrive.Substring(0,1) -ErrorAction Stop).DiskNumber; $d=Get-PhysicalDisk -ErrorAction Stop | Where-Object { $_.DeviceId -eq [string]$n } | Select-Object -First 1; if ($d) { [string]$d.MediaType } else { 'Unspecified' }";
    execFile('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true, timeout: 30000 }, (err, out) => {
      const tipo = err ? '' : String(out || '').trim();
      if (!/^(HDD|SSD|SCM|Unspecified)$/.test(tipo)) return;   // si falla, se vuelve a intentar en el próximo arranque
      saveSettings({ ...loadSettings(), discoTipo: tipo });
      discoLento = tipo === 'HDD';
      if (discoLento) { diag('Disco de Windows mecánico (HDD): se usa el modo bajos recursos en automático'); engine.init({ ligero: ligeroActivo() }); }
    });
  }, 45000);
}
function loadData(name) {
  const safe = path.basename(name).replace(/[^a-z0-9_-]/gi, '');
  return JSON.parse(fs.readFileSync(path.join(dataDir(), safe + '.json'), 'utf8'));
}

// ---------- Ventana ----------
// ---------- Tamaño adaptable ----------
// La ventana nunca es más grande que la pantalla, y el contenido se escala solo
// (zoom) para que todo quepa igual en un portátil de 1366x768 que en un 4K.
const BASE_W = 1240, BASE_H = 800;
function areaTrabajo() {
  try { return screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea; }
  catch { return { x: 0, y: 0, width: 1366, height: 728 }; }
}
function ajustarZoom() {
  if (!win || win.isDestroyed()) return;
  const [w, h] = win.getContentSize();
  // Por debajo del tamaño de diseño se reduce el zoom (mínimo 70 %); por encima se queda al 100 %
  const z = Math.max(0.7, Math.min(1, w / (BASE_W - 60), h / (BASE_H - 60)));
  if (Math.abs(win.webContents.getZoomFactor() - z) > 0.01) win.webContents.setZoomFactor(z);
}
function createWindow() {
  const wa = areaTrabajo();
  const width = Math.min(BASE_W, Math.floor(wa.width * 0.94));
  const height = Math.min(BASE_H, Math.floor(wa.height * 0.94));
  win = new BrowserWindow({
    width, height,
    x: Math.round(wa.x + (wa.width - width) / 2),
    y: Math.round(wa.y + (wa.height - height) / 2),
    minWidth: Math.min(760, width),
    minHeight: Math.min(500, height),
    frame: false,
    backgroundColor: '#0d0b1a',
    show: false,
    title: 'RetroLimpia',
    icon: path.join(__dirname, '..', 'renderer', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.webContents.on('did-finish-load', ajustarZoom);
  win.on('resize', ajustarZoom);
  let congelada = 0;
  win.on('unresponsive', () => { congelada = Date.now(); diag('La ventana dejó de responder · en marcha: ' + queHace()); });
  win.on('responsive', () => { if (congelada) diag('La ventana volvió a responder tras ' + Math.round((Date.now() - congelada) / 1000) + ' s'); congelada = 0; });
  win.on('maximize', ajustarZoom); win.on('unmaximize', ajustarZoom);
  // Si la ventana quedó fuera de la pantalla (p. ej. al desconectar un monitor), se recoloca
  if (!global.__rlPantalla) { global.__rlPantalla = true; screen.on('display-removed', () => { try { if (win && !win.isDestroyed()) win.center(); } catch {} }); }
  // Red de seguridad: si Windows no avisa de que la ventana está lista, se muestra igual
  setTimeout(() => { if (win && !win.isDestroyed() && !win.isVisible() && !BACKGROUND_HIDDEN()) win.show(); }, 3000);
  win.webContents.on('render-process-gone', (e, d) => { diag('La ventana se cayó (' + (d && d.reason) + ', código ' + (d && d.exitCode) + ') y se recarga · en marcha: ' + queHace()); if (win && !win.isDestroyed()) win.reload(); });
  // Ningún enlace abre ventanas nuevas dentro de la app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  // Con los recordatorios activados, cerrar la ventana deja RetroLimpia en la bandeja
  win.on('close', (e) => {
    const s = loadSettings();
    if (!quitting && s.inicioWindows && tray) {
      e.preventDefault();
      // Amigable con el PC: en la bandeja se libera la ventana entera (unos 150 MB de RAM).
      // Solo se esconde si está trabajando, para no cortar la tarea a medias.
      if (rendererBusy) win.hide(); else { const w = win; win = null; w.destroy(); }
      setTimeout(installWhenIdle, 5000);
      if (!s.bandejaAvisada) {
        saveSettings({ ...s, bandejaAvisada: true });
        // este aviso es solo una vez y explica dónde quedó el programa: se muestra siempre
        notify(T('RetroLimpia sigue cuidando tu PC', 'RetroLimpia keeps looking after your PC'),
          T('Está en la bandeja (junto al reloj) para avisarte cuando toque limpiar o actualizar. Clic derecho en su icono para salir.', 'It is in the tray (next to the clock) to remind you when to clean or update. Right-click its icon to quit.'), null, true);
      }
    }
  });
  const esta = win;
  win.on('closed', () => { if (win === esta) { win = null; rendererBusy = false; } });
}
let wantHidden = false;
function BACKGROUND_HIDDEN() { return wantHidden; }
function showWindow() {
  wantHidden = false;
  if (!win) createWindow();
  else { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
}

// ---------- Iniciar con Windows ----------
// Se usa el Programador de tareas (y no la carpeta Inicio) porque RetroLimpia necesita
// permisos de administrador: así arranca sin que Windows pregunte en cada inicio.
const TASK_NAME = 'RetroLimpia (recordatorios)';
function exePath() { return process.execPath; }
function schtasks(args) {
  return new Promise((resolve) => {
    if (DEMO) return resolve(true);
    execFile('schtasks', args, { windowsHide: true }, (err) => resolve(!err));
  });
}
// Las tareas se crean desde XML: con "schtasks /Create" normal, Windows no las arranca con el portátil a batería,
// las mata al desconectar el cargador y también a las 72 horas (cierres "de golpe" sin ningún error).
const TAREA_VERSION = 2;
const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function tareaXml(disparador, comando, argumentos) {
  const usuario = xmlEsc((process.env.USERDOMAIN ? process.env.USERDOMAIN + '\\' : '') + os.userInfo().username);
  return `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <Triggers>${disparador.replace('{usuario}', usuario)}</Triggers>
  <Principals><Principal id="Author"><UserId>${usuario}</UserId><LogonType>InteractiveToken</LogonType><RunLevel>HighestAvailable</RunLevel></Principal></Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
    <Priority>6</Priority>
    <IdleSettings><StopOnIdleEnd>false</StopOnIdleEnd><RestartOnIdle>false</RestartOnIdle></IdleSettings>
  </Settings>
  <Actions Context="Author"><Exec><Command>${xmlEsc(comando)}</Command><Arguments>${xmlEsc(argumentos)}</Arguments></Exec></Actions>
</Task>`;
}
// Escribe el XML (UTF-16, como lo pide schtasks) y devuelve los argumentos para crear la tarea
function argsTarea(nombre, xml) {
  const f = path.join(os.tmpdir(), 'retrolimpia-tarea-' + process.pid + '.xml');
  fs.writeFileSync(f, '﻿' + xml, 'utf16le');
  return ['/Create', '/F', '/TN', nombre, '/XML', f];
}
function setAutostart(on) {
  if (!on) return schtasks(['/Delete', '/F', '/TN', TASK_NAME]).then(() => true);
  const xml = tareaXml('<LogonTrigger><Enabled>true</Enabled><UserId>{usuario}</UserId><Delay>PT1M</Delay></LogonTrigger>', exePath(), '--background');
  return schtasks(argsTarea(TASK_NAME, xml));
}
// Quien ya tenía el inicio con Windows activado se pasa una vez a la tarea nueva
function migrarTarea() {
  const s = loadSettings();
  if (DEMO || process.platform !== 'win32' || !s.inicioWindows || s.tareaVersion === TAREA_VERSION) return;
  setAutostart(true).then((ok) => {
    diag(ok ? 'Tarea de inicio con Windows renovada (ya no se para con batería ni a las 72 h)' : 'No se pudo renovar la tarea de inicio con Windows');
    if (ok) saveSettings({ ...loadSettings(), tareaVersion: TAREA_VERSION });
  });
}

// ---------- Bandeja, notificaciones y revisiones automáticas ----------
// Respeta el ajuste "Notificaciones". Solo lo que pide el usuario a mano (force) se muestra siempre.
function notify(title, body, onClick, force = false) {
  if (!Notification.isSupported()) return;
  if (!force && loadSettings().notificaciones === false) return;
  const n = new Notification({ title, body, icon: path.join(__dirname, '..', 'renderer', 'icon.png') });
  n.on('click', () => { showWindow(); if (onClick) onClick(); });
  n.show();
}
function createTray() {
  if (tray) return;
  const img = nativeImage.createFromPath(path.join(__dirname, '..', 'renderer', 'icon.png')).resize({ width: 16, height: 16 });
  tray = new Tray(img);
  tray.setToolTip('RetroLimpia');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: T('Abrir RetroLimpia', 'Open RetroLimpia'), click: showWindow },
    { label: T('Revisar ahora', 'Check now'), click: () => backgroundCheck(true) },
    { label: T('Notificaciones', 'Notifications'), type: 'checkbox', checked: loadSettings().notificaciones !== false, click: (m) => { saveSettings({ ...loadSettings(), notificaciones: m.checked }); if (win && !win.isDestroyed()) win.webContents.send('rl:settings', loadSettings()); } },
    { type: 'separator' },
    { label: T('Salir', 'Quit'), click: () => { quitting = true; app.quit(); } }
  ]));
  tray.on('click', showWindow);
}
function destroyTray() {
  timers.forEach(clearInterval); timers = [];
  if (tray) { tray.destroy(); tray = null; }
}
function startTimers() {
  if (timers.length) return;
  timers.push(setTimeout(() => backgroundCheck(false), 2 * 60 * 1000));
  timers.push(setInterval(() => backgroundCheck(false), 60 * 60 * 1000));
}
function fmtBytes(b) { return (b / 1024 ** 3 >= 1 ? (b / 1024 ** 3).toFixed(1) + ' GB' : Math.round(b / 1024 ** 2) + ' MB'); }

// Revisión ligera y de solo lectura: basura y actualizaciones. Avisa solo si hay algo que hacer.
async function backgroundCheck(force) {
  const s = loadSettings();
  if (checking) return;
  if (!force && Date.now() - (s.ultimaRevision || 0) < (s.frecuenciaDias || 3) * 864e5) return;
  checking = true;
  try {
    const [junk, upd] = await Promise.all([
      engine.run('limpieza', { accion: 'analizar' }).catch(() => null),
      engine.run('actualizaciones', { accion: 'buscar' }).catch(() => null)
    ]);
    const arr = (x) => (Array.isArray(x) ? x : x == null ? [] : [x]);
    const basura = arr(junk && junk.categorias).filter((c) => c.color === 'verde').reduce((a, c) => a + (c.tamano || 0), 0);
    const nWin = arr(upd && upd.windows).filter((u) => !u.opcional && !u.grande).length;
    const nApps = arr(upd && upd.apps).length;

    const partes = [];
    if (basura > 500 * 1024 ** 2) partes.push(T(`${fmtBytes(basura)} de archivos basura`, `${fmtBytes(basura)} of junk files`));
    if (nWin) partes.push(T(`${nWin} actualización(es) de Windows`, `${nWin} Windows update(s)`));
    if (nApps) partes.push(T(`${nApps} programa(s) por actualizar`, `${nApps} program(s) to update`));
    const resumen = partes.length ? partes.join(' · ') : T('Todo en orden', 'All good');
    saveSettings({ ...loadSettings(), ultimaRevision: Date.now(), ultimoResumen: resumen });
    // Aviso silencioso siempre disponible: pasando el ratón por el icono de la bandeja
    if (tray) tray.setToolTip(('RetroLimpia · ' + resumen).slice(0, 127));
    if (win && !win.isDestroyed()) win.webContents.send('rl:resumen', resumen);
    if (partes.length) {
      notify(T('Tu PC necesita un repaso', 'Your PC needs a tune-up'), resumen + T('. Haz clic para revisarlo.', '. Click to review.'), null, force);
    } else if (force) {
      notify(T('Todo en orden', 'All good'), T('No hay basura importante ni actualizaciones pendientes.', 'No significant junk or pending updates.'), null, true);
    }
    return resumen;
  } finally { checking = false; }
}

// Una sola instancia abierta
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // Doble clic con RetroLimpia ya abierto (o en la bandeja): se muestra la ventana.
  // Se espera a "ready" por si el primer arranque aún no terminó de cargar.
  app.on('second-instance', () => {
    app.whenReady().then(() => {
      if (installing) return;                       // se está actualizando: volverá a abrirse solo
      if (quitting) { app.relaunch(); return; }     // se estaba cerrando: vuelve a abrirse al salir
      showWindow();
    });
  });
  app.whenReady().then(() => {
    // Cada paso va protegido: si uno falla, la ventana y el actualizador arrancan igual.
    // (Antes, un fallo aquí dejaba el programa abierto pero sin ventana y sin actualizarse.)
    // Marca de sesión: si al arrancar sigue ahí, la vez anterior se cerró de golpe (fallo)
    // Si el PC se reinició o apagó después de abrir RetroLimpia, no fue un cierre inesperado del programa
    // Tampoco cuenta el cierre para instalar una actualización (lo marca doInstall con "actualizando").
    try {
      let tras = false;
      try { tras = Date.now() - fs.statSync(marcaActualizando()).mtimeMs < 15 * 60 * 1000; fs.unlinkSync(marcaActualizando()); } catch { /* no hubo actualización */ }
      if (!tras && fs.existsSync(sesionFlag())) {
        const marca = fs.statSync(sesionFlag()).mtimeMs, arranquePC = Date.now() - os.uptime() * 1000;
        // El PC no se reinició desde entonces... salvo con el "inicio rápido" de Windows, que al apagar
        // no reinicia ese contador: lo confirma el registro de Windows (apagados y arranques) antes de darlo por fallo
        if (arranquePC < marca) {
          sesionAnterior = leerSesion();
          cierreRaro = true;
          cierreConfirmado = apagadoDesde(marca).then((apagado) => {
            if (apagado) { cierreRaro = false; diag('La vez anterior no fue un cierre de RetroLimpia: ' + apagado); }
            else { diag('La vez anterior se cerró de golpe'); try { pistasCierre(sesionAnterior); } catch {} }
          });
        }
      }
      if (tras) diag('Reabierto después de actualizar');
      fs.writeFileSync(sesionFlag(), '');
      latido();
      setInterval(latido, 5 * 60 * 1000);
    } catch {}
    // Al apagar o reiniciar Windows se quita la marca: no cuenta como cierre inesperado
    try { require('electron').powerMonitor.on('shutdown', () => { diag('Windows se apaga o reinicia'); try { fs.unlinkSync(sesionFlag()); } catch {} }); } catch {}
    // Diagnóstico de cierres: suspensión (tapa del portátil), procesos internos caídos y errores no previstos
    try {
      const pm = require('electron').powerMonitor;
      pm.on('suspend', () => diag('El PC se suspende · en marcha: ' + queHace()));
      pm.on('resume', () => diag('El PC vuelve de la suspensión'));
    } catch {}
    diag('Abierto v' + pkg.version + ' (proceso ' + process.pid + (BACKGROUND ? ', en segundo plano' : '') + ')');
    const paso = (nombre, fn) => { try { return fn(); } catch (e) { updLog('Arranque, fallo en ' + nombre + ': ' + (e && e.stack || e)); } };
    paso('disco', () => revisarDisco());
    paso('tarea', () => migrarTarea());
    paso('motor', () => engine.init({ ligero: ligeroActivo(), demo: DEMO, scriptsDir: app.isPackaged ? path.join(process.resourcesPath, 'scripts') : path.join(__dirname, '..', 'scripts') }));
    // OJO: el instalador quita la sección "build" de package.json, así que el id va escrito aquí
    paso('appId', () => { if (process.platform === 'win32') app.setAppUserModelId('com.retropunk94.retrolimpia'); });
    let s = paso('ajustes', () => loadSettings()) || { ...defaultSettings };
    // relanzarEnBandeja guarda la hora: solo vale justo después de una actualización
    const recien = typeof s.relanzarEnBandeja === 'number' && Date.now() - s.relanzarEnBandeja < 10 * 60 * 1000;
    const enBandeja = BACKGROUND || recien;
    if (s.relanzarEnBandeja) s = paso('ajustes2', () => saveSettings({ ...s, relanzarEnBandeja: false })) || s;
    if (s.inicioWindows || enBandeja) paso('bandeja', () => { createTray(); startTimers(); });
    if (!enBandeja) paso('ventana', () => createWindow());
    paso('actualizador', () => initUpdater());
    paso('juego', () => juegoWatch());
    // Mantenimiento silencioso: vacía la cuarentena vieja al arrancar
    paso('cuarentena', () => engine.run('cuarentena', { accion: 'purgar', dias: s.diasCuarentena }).catch(() => {}));
  }).catch((e) => { updLog('Arranque: ' + (e && e.stack || e)); try { if (!win) createWindow(); } catch {} });
  app.on('before-quit', () => { quitting = true; diag('RetroLimpia se cierra con normalidad'); try { fs.unlinkSync(sesionFlag()); } catch {} });
  app.on('child-process-gone', (e, d) => { if (d && d.reason !== 'clean-exit') diag('Proceso interno caído: ' + d.type + ' (' + d.reason + ', código ' + d.exitCode + ')'); });
  app.on('window-all-closed', () => { if (!tray) app.quit(); });
}

ipcMain.handle('rl:autostart', async (e, on, dias) => {
  const ok = await setAutostart(!!on);
  const s = saveSettings({ ...loadSettings(), inicioWindows: !!on && ok, tareaVersion: TAREA_VERSION, recordatoriosPreguntado: true, frecuenciaDias: Number(dias) || loadSettings().frecuenciaDias });
  if (s.inicioWindows) { createTray(); startTimers(); } else destroyTray();
  return { ok, settings: s };
});
ipcMain.handle('rl:checkNow', () => backgroundCheck(true));

// ---------- Comunicación con la interfaz ----------
// ---- Diagnóstico de cuelgues: qué estaba haciendo el programa si la ventana se congela o un paso tarda demasiado.
// Se guarda en %APPDATA%\RetroLimpia\diagnostico.log (pequeño) y va dentro de los reportes.
const enMarcha = new Map(); let nRun = 0;
function diag(msg) {
  try {
    const f = path.join(app.getPath('userData'), 'diagnostico.log');
    try { if (fs.statSync(f).size > 200 * 1024) fs.writeFileSync(f, fs.readFileSync(f, 'utf8').slice(-60 * 1024)); } catch { /* aún no existe */ }
    fs.appendFileSync(f, '[' + new Date().toISOString().replace('T', ' ').slice(0, 19) + '] ' + msg + '\n');
  } catch { /* sin disco: no pasa nada */ }
}
function queHace() {
  if (!enMarcha.size) return 'nada en marcha';
  return [...enMarcha.values()].map((r) => r.script + (r.accion ? '/' + r.accion : '') + ' hace ' + Math.round((Date.now() - r.inicio) / 1000) + ' s' + (r.msg ? ' · "' + r.msg + '"' : '')).join(' | ');
}
// Lecturas idénticas pedidas a la vez (p. ej. el análisis y la pestaña que se abre) se hacen UNA sola vez y se comparte
// el resultado: en PCs lentos lanzar dos veces lo mismo duplicaba el trabajo y el tiempo.
const LECTURAS = { programas: '', hardware: '', reinicios: '', restos: '', drivers: 'revisar', inicio: 'listar', limpieza: 'analizar', actualizaciones: 'buscar', privacidad: 'listar', cuarentena: 'listar', restauracion: 'listar', procesos: 'listar' };
const enVuelo = new Map();
ipcMain.handle('rl:run', (e, script, params) => {
  const accion = params && params.accion ? String(params.accion) : '';
  const esLectura = Object.prototype.hasOwnProperty.call(LECTURAS, script) && (LECTURAS[script] === accion || (LECTURAS[script] === '' && !accion));
  if (!esLectura) return ejecutar(e, script, params);
  const clave = script + '|' + JSON.stringify(params || {});
  if (enVuelo.has(clave)) return enVuelo.get(clave);
  const pr = ejecutar(e, script, params).finally(() => enVuelo.delete(clave));
  enVuelo.set(clave, pr);
  return pr;
});
async function ejecutar(e, script, params) {
  const id = ++nRun;
  const info = { script, accion: params && params.accion ? String(params.accion) : '', inicio: Date.now(), msg: '' };
  enMarcha.set(id, info);
  const prog = (p) => { if (p && p.msg) info.msg = String(p.msg).slice(0, 120); if (!e.sender.isDestroyed()) e.sender.send('rl:progress', { script, ...p }); };
  try {
    if (script === 'modojuego' && params && params.accion !== 'listar' && params.accion !== 'estado') return await runJuego(params, prog);
    return await engine.run(script, params || {}, prog);
  } finally {
    enMarcha.delete(id);
    const s = Math.round((Date.now() - info.inicio) / 1000);
    if (s >= 120) diag('Paso lento: ' + script + (info.accion ? '/' + info.accion : '') + ' tardó ' + s + ' s' + (info.msg ? ' · último aviso: "' + info.msg + '"' : ''));
  }
}
ipcMain.handle('rl:cancel', () => engine.cancelAll());
ipcMain.handle('rl:data', (e, name) => loadData(name));
ipcMain.handle('rl:settings:get', () => loadSettings());
ipcMain.handle('rl:settings:set', (e, s) => {
  const nuevo = saveSettings({ ...loadSettings(), ...s });
  if ('modoLigero' in (s || {})) engine.init({ ligero: ligeroActivo(nuevo) });
  if ('juegoAuto' in (s || {}) || 'misJuegos' in (s || {})) juegoWatch();
  return nuevo;
});
ipcMain.handle('rl:info', async () => ({
  version: pkg.version,
  repo: pkg.retrolimpia.repo,
  kofi: pkg.retrolimpia.kofi || '',
  stripe: pkg.retrolimpia.stripe || '',
  paypal: pkg.retrolimpia.paypal || '',
  discord: pkg.retrolimpia.discord || '',
  reportes: !!pkg.retrolimpia.reportes,
  cierreRaro: await cierreRaroFinal(),
  juegoActivo: !DEMO && fs.existsSync(path.join(process.env.ProgramData || 'C:\\ProgramData', 'RetroLimpia', 'modojuego-estado.json')),
  equipoLimitado: equipoLimitado(),
  discoLento,
  demo: DEMO,
  plataforma: process.platform,
  esAdmin: DEMO ? true : await engine.isAdmin(),
  faltan: engine.faltantes(),
  equipo: os.hostname()
}));
ipcMain.handle('rl:open', (e, url) => {
  if (typeof url === 'string' && (/^https:\/\//i.test(url) || /^ms-windows-store:\/\/pdp\/\?ProductId=[A-Z0-9]{12}$/.test(url))) return shell.openExternal(url);
  return false;
});
ipcMain.handle('rl:openFolder', (e, which) => {
  const base = path.join(process.env.ProgramData || os.tmpdir(), 'RetroLimpia');
  const map = { cuarentena: 'Cuarentena', drivers: 'RespaldoDrivers', informes: 'Informes', logs: 'logs' };
  const p = path.join(base, map[which] || '');
  fs.mkdirSync(p, { recursive: true });
  return shell.openPath(p);
});
ipcMain.handle('rl:reveal', (e, ruta) => {
  // Muestra en el Explorador una carpeta o archivo (solo rutas que existen)
  if (typeof ruta !== 'string' || !/^[a-z]:\\/i.test(ruta)) return false;
  if (!fs.existsSync(ruta)) return false;
  shell.showItemInFolder(ruta);
  return true;
});
ipcMain.handle('rl:saveReport', async (e, html) => {
  const dir = path.join(app.getPath('documents'), 'RetroLimpia');
  fs.mkdirSync(dir, { recursive: true });
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
  const file = path.join(dir, `Informe-${stamp}.html`);
  fs.writeFileSync(file, html, 'utf8');
  shell.openPath(file);
  return file;
});
// ---------- Actualizaciones de RetroLimpia ----------
// Todo automático, sin pasos para el usuario: electron-updater descarga solo lo que
// cambió y lo instala en silencio.
// Si la ventana está abierta, la interfaz muestra una cuenta atrás (con "Más tarde").
// Si está en la bandeja o cerrada, se instala sola en cuanto no haya ninguna tarea en marcha.
let autoUpdater = null;
let updateState = { estado: 'nada' };
let rendererBusy = false;
function sendUpdate(st) {
  updateState = { ...updateState, aviso: undefined, ...st };   // el aviso para la persona solo vale para ese estado
  if (win && !win.isDestroyed()) win.webContents.send('rl:update', updateState);
}
ipcMain.on('rl:busy', (e, busy) => { rendererBusy = !!busy; });
// RetroLimpia necesita a la persona: parpadea en la barra de tareas y, si no está mirando, aviso de Windows
ipcMain.on('rl:atencion', (e, texto) => {
  if (!win || win.isDestroyed()) return;
  if (!win.isFocused()) { win.flashFrame(true); notify('RetroLimpia', String(texto).slice(0, 200), null, true); }
});

// Cuando la actualización está lista y nadie está mirando, se instala sola
function installWhenIdle() {
  if (updateState.estado !== 'lista') return;
  const visible = win && !win.isDestroyed() && win.isVisible();
  if (visible) return;               // con ventana abierta decide la cuenta atrás de la interfaz
  if (rendererBusy) return setTimeout(installWhenIdle, 30 * 1000);
  // Nunca se actualiza en mitad de una partida: espera a que el Modo Juego termine
  if (juegoEstado()) return setTimeout(installWhenIdle, 60 * 1000);
  saveSettings({ ...loadSettings(), relanzarEnBandeja: tray ? Date.now() : false });
  doInstall();
}
// ---------- Instalar la actualización de forma segura ----------
// La descarga queda en una carpeta en la que cualquier programa puede escribir. Para que nadie pueda
// cambiar el instalador justo antes de ejecutarlo como administrador: se copia a una carpeta nueva de
// RetroLimpia en ProgramData (creada por el administrador: otros usuarios no pueden tocar lo que hay dentro),
// se comprueba la huella (SHA-512) DE ESA COPIA y se ejecuta exactamente esa copia.
// (No se cambian permisos de ninguna carpeta: solo se usa lo que Windows ya protege.)
const RL_DATA = path.join(process.env.ProgramData || 'C:\\ProgramData', 'RetroLimpia');
function carpetaSegura(prefijo) {
  fs.mkdirSync(RL_DATA, { recursive: true });
  for (const d of fs.readdirSync(RL_DATA)) if (d.startsWith(prefijo + '-')) { try { fs.rmSync(path.join(RL_DATA, d), { recursive: true, force: true }); } catch {} }
  return fs.mkdtempSync(path.join(RL_DATA, prefijo + '-'));
}
function sha512Archivo(f) {
  const h = require('crypto').createHash('sha512'); const fd = fs.openSync(f, 'r'); const buf = Buffer.alloc(1024 * 1024);
  try { let n; while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) h.update(buf.subarray(0, n)); } finally { fs.closeSync(fd); }
  return h.digest('base64');
}
function instaladorSeguro(origen, huella) {
  if (!origen || !huella || !fs.existsSync(origen)) throw new Error('no hay instalador o huella para comprobar');
  const dir = carpetaSegura('actualizacion');
  const copia = path.join(dir, path.basename(origen).replace(/[^\w.\-]/g, '_'));
  fs.copyFileSync(origen, copia);
  if (sha512Archivo(copia) !== huella) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} throw new Error('la huella del instalador no coincide: descartado por seguridad'); }
  return copia;
}
let descargaOficial = null;   // { archivo, huella } que deja electron-updater

function doInstall() {
  diag('Se cierra para instalar la actualización');
  try { fs.unlinkSync(sesionFlag()); } catch {}
  // Plan B: instalador descargado por nosotros
  // Plan B (descargado por nosotros) u oficial (electron-updater): los dos se instalan desde una copia comprobada
  const fuente = fallbackFile && fs.existsSync(fallbackFile.archivo || '') ? fallbackFile : descargaOficial;
  if (!fuente) { updLog('No hay instalador descargado'); return false; }
  let copia;
  try { copia = instaladorSeguro(fuente.archivo, fuente.huella); }
  catch (e) {
    updLog('Instalación cancelada: ' + (e && e.message || e));
    sendUpdate({ estado: 'error', aviso: 'La actualización no pasó la comprobación de seguridad y no se instaló. Se volverá a descargar.' });
    fallbackFile = null; descargaOficial = null;
    return false;
  }
  quitting = true; installing = true;
  updLog('Instalando copia comprobada ' + copia);
  try { fs.writeFileSync(marcaActualizando(), pkg.version); } catch {}
  try {
    relaunchHelper(4);
    // /S = silencioso; --updated = es una actualización (conserva accesos directos y ajustes)
    spawn(copia, ['/S', '--updated'], { detached: true, stdio: 'ignore' }).unref();
    setTimeout(() => app.exit(0), 500);
    return true;
  } catch (e) {
    // Windows no dejó abrir el instalador (casi siempre el "Control inteligente de aplicaciones" o un antivirus):
    // se deshace todo lo preparado para que no se abra otro RetroLimpia ni se pierdan las pistas de esta sesión
    updLog('No se pudo lanzar el instalador: ' + e);
    quitting = false; installing = false;
    try { fs.unlinkSync(marcaActualizando()); } catch {}
    try { fs.writeFileSync(sesionFlag(), ''); latido(); } catch {}
    schtasks(['/End', '/TN', 'RetroLimpia-Reabrir']).then(() => schtasks(['/Delete', '/F', '/TN', 'RetroLimpia-Reabrir']));
    sendUpdate({ estado: 'error', aviso: 'Windows no dejó abrir el instalador de la actualización. Suele ser el "Control inteligente de aplicaciones" de Seguridad de Windows o el antivirus. Puedes descargar la versión nueva desde la web de RetroLimpia.' });
    return false;
  }
}

// Registro del actualizador: si algo falla queda escrito en %APPDATA%\RetroLimpia\actualizador.log
function updLog(msg) {
  try { fs.appendFileSync(path.join(app.getPath('userData'), 'actualizador.log'), `[${new Date().toISOString()}] v${pkg.version} ${msg}\n`); } catch {}
}
let updaterTries = 0;
function initUpdater() {
  if (DEMO || !app.isPackaged) return;
  try { ({ autoUpdater } = require('electron-updater')); }
  catch (e) {
    autoUpdater = null;
    updLog('No se pudo cargar electron-updater: ' + (e && e.stack || e));
    // Nunca se deja al usuario sin actualizaciones: plan B propio y nuevo intento más tarde
    if (++updaterTries < 3) setTimeout(initUpdater, 60 * 1000);
    setTimeout(() => fallbackCheck().catch((er) => updLog('Plan B: ' + er)), 8000);
    return;
  }
  autoUpdater.logger = { info: () => {}, debug: () => {}, warn: (m) => updLog('aviso: ' + m), error: (m) => updLog('error: ' + m) };
  autoUpdater.autoDownload = true;
  autoUpdater.disableDifferentialDownload = true; // Evita reintentos por rangos HTTP incompatibles.
  autoUpdater.autoInstallOnAppQuit = false;   // instalar al cerrar dejaba el programa "sin abrir" un rato: se instala con su ventana
  autoUpdater.on('checking-for-update', () => { if (updateState.estado !== 'lista') sendUpdate({ estado: 'buscando' }); });
  autoUpdater.on('update-not-available', () => sendUpdate({ estado: 'al-dia', revisado: Date.now() }));
  autoUpdater.on('update-available', (i) => sendUpdate({ estado: 'descargando', version: i.version, pct: 0 }));
  autoUpdater.on('download-progress', (p) => sendUpdate({ estado: 'descargando', pct: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', (i) => {
    if (!newer(i.version, pkg.version)) { updLog('Versión repetida o inválida, se omite'); sendUpdate({ estado: 'al-dia' }); return; }
    const f = (i.files || []).find((x) => /\.exe$/i.test(x.url)) || {};
    descargaOficial = { archivo: i.downloadedFile, huella: f.sha512 || i.sha512 };
    sendUpdate({ estado: 'lista', version: i.version }); installWhenIdle();
  });
  autoUpdater.on('error', (e) => {
    updLog('error del actualizador: ' + (e && e.message || e));
    if (updateState.estado !== 'lista') sendUpdate({ estado: 'error', mensaje: String(e && e.message || e).slice(0, 200) });
    // Si el actualizador oficial falla, se intenta con el plan B (misma descarga, comprobada igual)
    if (updateState.estado !== 'lista' && updateState.estado !== 'descargando') setTimeout(() => fallbackCheck().catch((er) => updLog('Plan B: ' + er)), 5000);
  });
  setTimeout(() => autoUpdater.checkForUpdates().catch(() => {}), 5000);
  setInterval(() => autoUpdater.checkForUpdates().catch(() => {}), 6 * 60 * 60 * 1000);
}

// ---------- Reportar un problema ----------
// Nada se envía solo: la persona ve lo que se manda y pulsa Enviar.
// El reporte va a un intermediario (Cloudflare) que lo pasa a un canal privado de Discord.
let cierreRaro = false, sesionAnterior = null, cierreConfirmado = Promise.resolve();
// Hasta que se confirma (unos segundos como mucho), quien pregunte por el cierre raro espera la respuesta buena
const cierreRaroFinal = () => Promise.race([cierreConfirmado, new Promise((ok) => setTimeout(ok, 8000))]).then(() => cierreRaro);
function sesionFlag() { return path.join(app.getPath('userData'), 'sesion.abierta'); }
// ---------- Cierres de golpe: pistas para saber por qué ----------
// Latido cada 5 min en la marca de sesión: cuándo seguía vivo por última vez y qué hacía.
// Solo se escribe si la marca existe: al cerrar bien (o apagar Windows) se borra y no debe volver.
function latido() {
  try { if (fs.existsSync(sesionFlag())) fs.writeFileSync(sesionFlag(), JSON.stringify({ t: Date.now(), hace: queHace(), juego: !!juegoEstado() })); } catch {}
}
function leerSesion() {
  try { const j = JSON.parse(fs.readFileSync(sesionFlag(), 'utf8')); return typeof j === 'number' ? { t: j } : j; } catch { return null; }
}
const hora = (t) => new Date(t).toISOString().replace('T', ' ').slice(0, 19);
// Informes de fallo de Electron (solo en este PC, no se envían): si hay uno nuevo, el programa se cayó solo.
// Se guardan los 5 más recientes para no llenar el disco.
function informesFallo(desde) {
  const dmps = [];
  const mirar = (dir, nivel) => { try { for (const n of fs.readdirSync(dir)) { const p = path.join(dir, n), st = fs.statSync(p); if (st.isDirectory() && nivel < 2) mirar(p, nivel + 1); else if (n.endsWith('.dmp')) dmps.push({ p, t: st.mtimeMs, kb: Math.round(st.size / 1024) }); } } catch {} };
  mirar(app.getPath('crashDumps'), 0);
  dmps.sort((a, b) => b.t - a.t);
  for (const d of dmps.slice(5)) { try { fs.unlinkSync(d.p); } catch {} }
  return dmps.filter((d) => d.t > desde).map((d) => hora(d.t) + ' · ' + d.kb + ' KB');
}
// Consulta corta al registro de eventos de Windows (texto en UTF-8 para que lleguen bien los acentos)
function consultaWindows(ps) {
  if (DEMO || process.platform !== 'win32') return Promise.resolve('');
  return new Promise((ok) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8;' + ps],
    { windowsHide: true, timeout: 30000 }, (err, out) => ok(String(out || '').trim().slice(0, 900))));
}
const desdePs = (ms) => `$d=[DateTimeOffset]::FromUnixTimeMilliseconds(${Math.floor(ms) || 0}).LocalDateTime;`;
// Errores de RetroLimpia que Windows apuntó en su registro (Error de aplicación / no responde) desde la última señal de vida
function erroresWindows(desde) {
  return consultaWindows(desdePs(desde) +
    `Get-WinEvent -FilterHashtable @{LogName='Application';Id=1000,1002;StartTime=$d} -MaxEvents 50 -ErrorAction SilentlyContinue |` +
    ` Where-Object { $_.Message -match 'RetroLimpia' } | Select-Object -First 3 |` +
    ` ForEach-Object { $_.TimeCreated.ToString('yyyy-MM-dd HH:mm') + ' (' + $_.Id + ') ' + ((($_.Message -split '\\r?\\n') | Select-Object -First 4) -join ' ') }`);
}
// ¿Se apagó, reinició o arrancó Windows desde la última señal de vida? (arranque, apagado pedido, apagado limpio,
// apagado inesperado o corte de luz). Con el inicio rápido el contador de tiempo encendido no se reinicia, pero esto sí queda.
const APAGADOS = { 27: 'Windows arrancó de nuevo', 1074: 'Windows se apagó o reinició', 6006: 'Windows se apagó', 6008: 'el PC se apagó sin avisar', 41: 'el PC se apagó sin avisar (corte de luz o botón de encendido)' };
function apagadoDesde(desde) {
  return consultaWindows(desdePs(desde) +
    `Get-WinEvent -FilterHashtable @(@{LogName='System';ProviderName='Microsoft-Windows-Kernel-Boot';Id=27;StartTime=$d},` +
    `@{LogName='System';Id=1074,6006,6008;StartTime=$d},@{LogName='System';ProviderName='Microsoft-Windows-Kernel-Power';Id=41;StartTime=$d})` +
    ` -ErrorAction SilentlyContinue | Sort-Object TimeCreated | Select-Object -First 1 | ForEach-Object { [string]$_.Id + ' ' + $_.TimeCreated.ToString('yyyy-MM-dd HH:mm') }`)
    .then((t) => { const m = /^(\d+) (.+)$/.exec(t); return m ? (APAGADOS[m[1]] || 'Windows se apagó') + ' (' + m[2] + ')' : ''; });
}
function pistasCierre(ses) {
  const desde = (ses && Number(ses.t)) || 0;
  if (desde) diag('Última señal de vida: ' + hora(desde) + ' · hacía: ' + (ses.hace || '?') + (ses.juego ? ' · con el Modo Juego activo' : ''));
  const dmps = informesFallo(desde);
  diag(dmps.length ? 'Informe de fallo de Electron: ' + dmps.join(', ') + ' (el programa se cayó solo)' : 'Sin informe de fallo: lo cerró algo de fuera (Administrador de tareas, un antivirus, falta de memoria...)');
  if (!DEMO) erroresWindows(desde).then((t) => diag('Registro de Windows: ' + (t || 'sin errores de RetroLimpia')));
}
function marcaActualizando() { return path.join(app.getPath('userData'), 'actualizando'); }
function anonimizar(txt) {
  let t = String(txt || '');
  const reemplazos = [];
  try { const u = os.userInfo().username; if (u && u.length > 1) reemplazos.push([u, '<usuario>']); } catch {}
  try { const h = os.hostname(); if (h && h.length > 1) reemplazos.push([h, '<equipo>']); } catch {}
  // Solo la palabra completa: si el PC se llama "SA", no se debe estropear "Assassin's" ni "revisado"
  const escRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const [a, b] of reemplazos) t = t.replace(new RegExp('(^|[^A-Za-z0-9_])' + escRe(a) + '(?=$|[^A-Za-z0-9_])', 'gi'), '$1' + b);
  // correos (las IP no: confundía números de versión como 14.1.0.3 con direcciones)
  t = t.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '<correo>');
  return t;
}
function cola(file, lineas) {
  try { const l = fs.readFileSync(file, 'utf8').split(/\r?\n/); return l.slice(-lineas).join('\n'); } catch { return ''; }
}
function nombreWindows() {
  const r = os.release(); const build = Number(r.split('.')[2] || 0);
  return (build >= 22000 ? 'Windows 11' : 'Windows 10') + ' (' + r + ', ' + os.arch() + ')';
}
function datosEquipo() {
  const c = os.cpus() || [];
  return (c[0] ? c[0].model.trim() + ' · ' + c.length + ' hilos' : 'CPU ?') + ' · RAM ' + Math.round(os.totalmem() / 1073741824) + ' GB';
}
ipcMain.handle('rl:report:prepare', async () => {
  await cierreRaroFinal();
  const partes = [];
  partes.push('RetroLimpia ' + pkg.version + (app.isPackaged ? '' : ' (desarrollo)') + ' · ' + nombreWindows());
  partes.push('Equipo: ' + datosEquipo());
  let admin = 'demo'; if (!DEMO) { try { admin = (await engine.isAdmin()) ? 'sí' : 'no'; } catch { admin = '?'; } }
  partes.push('Administrador: ' + admin + ' · Cierre inesperado la vez anterior: ' + (cierreRaro ? 'SÍ' : 'no'));
  partes.push('Actualizador: ' + JSON.stringify(updateState));
  const upd = cola(path.join(app.getPath('userData'), 'actualizador.log'), 120);
  if (upd) partes.push('\n===== actualizador.log (últimas líneas) =====\n' + upd);
  const rl = cola(path.join(app.getPath('userData'), 'relanzar.log'), 30);
  if (rl) partes.push('\n===== relanzar.log (reapertura tras actualizar) =====\n' + rl);
  const dg = cola(path.join(app.getPath('userData'), 'diagnostico.log'), 50);
  if (dg) partes.push('\n===== diagnostico.log (cuelgues y pasos lentos) =====\n' + dg);
  if (enMarcha.size) partes.push('En marcha ahora: ' + queHace());
  try {
    const dir = path.join(process.env.ProgramData || os.tmpdir(), 'RetroLimpia', 'logs');
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.log')).sort().slice(-2);
    for (const f of files) partes.push('\n===== logs/' + f + ' (últimas líneas) =====\n' + cola(path.join(dir, f), 250));
  } catch {}
  return { log: anonimizar(partes.join('\n')), version: pkg.version, windows: nombreWindows(), equipo: datosEquipo(), cierreRaro };
});
ipcMain.handle('rl:report:capture', async () => {
  if (!win || win.isDestroyed()) return null;
  try {
    let img = await win.webContents.capturePage();
    const sz = img.getSize();
    if (sz.width > 1920) img = img.resize({ width: 1920 });
    return img.toDataURL();
  } catch { return null; }
});
// ---------- Modo Juego automático ----------
// Solo si el usuario lo activa y tiene juegos en su lista. Cada 15 s mira la lista de procesos
// con "tasklist" (unos milisegundos, sin PowerShell) y nada más: casi no gasta.
let juegoTimer = null, juegoMirando = false, juegoAusente = 0;
const juegoEstadoFile = () => path.join(process.env.ProgramData || 'C:\\ProgramData', 'RetroLimpia', 'modojuego-estado.json');
function juegoEstado() { try { return JSON.parse(fs.readFileSync(juegoEstadoFile(), 'utf8').replace(/^\uFEFF/, '')); } catch { return null; } }
const juegoEnviar = (ev) => { if (win && !win.isDestroyed()) win.webContents.send('rl:juego', ev); };
// Todo lo del Modo Juego (botón y automático) va en fila: nunca dos a la vez
let juegoCola = Promise.resolve();
function runJuego(params, onProgress, opts) {
  const p = juegoCola.then(() => engine.run('modojuego', params, onProgress || (() => {}), opts));
  juegoCola = p.catch(() => {});
  return p;
}
async function juegoRestaurarAuto() {
  const s = loadSettings();
  const r = await runJuego({ accion: 'restaurar', reabrir: s.juegoReabrir !== false }, null, { sinCancelar: true });
  const partidas = (Number(s.juegoPartidas) || 0) + (r && r.nada ? 0 : 1);
  saveSettings({ ...loadSettings(), juegoPartidas: partidas });
  juegoEnviar({ activo: false, partidas });
}
function juegoWatch() {
  if (juegoTimer) { clearInterval(juegoTimer); juegoTimer = null; }
  if (DEMO) return;
  const s = loadSettings(), est = juegoEstado();
  const hayJuegos = Array.isArray(s.misJuegos) && s.misJuegos.length;
  // Se apagó el automático (o se quitaron los juegos) con una partida automática en marcha: se restaura ya
  if (est && est.auto && (!s.juegoAuto || !hayJuegos)) { juegoRestaurarAuto().catch((e) => updLog('Modo Juego: ' + e.message)); return; }
  // El vigilante también corre si quedó una partida automática de antes (p. ej. tras reiniciar RetroLimpia)
  if ((s.juegoAuto && hayJuegos) || (est && est.auto)) { juegoTimer = setInterval(juegoTick, 15000); setTimeout(juegoTick, 3000); }
}
function juegoTick() {
  if (juegoMirando || installing) return;
  juegoMirando = true;
  execFile('tasklist', ['/FO', 'CSV', '/NH'], { windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, async (err, out) => {
    try {
      if (err) return;
      const abiertos = new Set(String(out).split(/\r?\n/).map((l) => (l.match(/^"([^"]+)"/) || [])[1]).filter(Boolean).map((n) => n.toLowerCase()));
      const s = loadSettings(), est = juegoEstado();
      const lista = Array.isArray(s.misJuegos) ? s.misJuegos : [];
      const juego = lista.find((g) => abiertos.has(path.basename(g.ruta).toLowerCase()));
      if (juego) juegoAusente = 0;
      if (juego && !est && s.juegoAuto) {
        const r = await runJuego({ accion: 'activar', auto: true, intensidad: s.juegoIntensidad || 'equilibrado', cerrar: s.juegoCerrar || [], juego: path.basename(juego.ruta), juegos: lista.map((g) => path.basename(g.ruta)) }, null, { sinCancelar: true });
        if (!r || r.yaActivo || r.ok === false) return;
        juegoEnviar({ activo: true, juego: juego.nombre, estado: r.estado });
        notify('RetroLimpia', T(`Modo Juego activo para ${juego.nombre}. Se apagará solo al cerrarlo.`, `Game Mode on for ${juego.nombre}. It turns off when you close it.`));
      } else if (!juego && est && est.auto) {
        // Dos comprobaciones seguidas sin el juego (30 s): así un launcher que abre el juego y se cierra no lo apaga
        if (++juegoAusente < 2) return;
        juegoAusente = 0;
        await juegoRestaurarAuto();
        if (!s.juegoAuto) juegoWatch();
      }
    } catch (e) { updLog('Modo Juego automático: ' + (e && e.message || e)); }
    finally { juegoMirando = false; }
  });
}
// ---------- Exportar / importar la configuración (para llevarla a otro PC) ----------
// Solo se guardan preferencias: nada de rutas privadas, historial ni datos del equipo.
const CONFIG_CLAVES = ['idioma', 'modoExperto', 'restosAutomaticos', 'puntoRestauracion', 'diasCuarentena', 'frecuenciaDias', 'modoLigero', 'mascota', 'misJuegos', 'juegoAuto', 'juegoIntensidad', 'juegoCerrar', 'juegoReabrir'];
ipcMain.handle('rl:config:export', async (e, extra) => {
  const s = loadSettings();
  const datos = { app: 'RetroLimpia', tipo: 'configuracion', version: pkg.version, fecha: new Date().toISOString(), ajustes: {}, privacidad: Array.isArray(extra && extra.privacidad) ? extra.privacidad.filter((x) => typeof x === 'string').slice(0, 50) : [] };
  for (const k of CONFIG_CLAVES) if (k in s) datos.ajustes[k] = s[k];
  const r = await dialog.showSaveDialog(win, { title: T('Guardar mi configuración', 'Save my settings'), defaultPath: path.join(app.getPath('documents'), 'RetroLimpia-configuracion.json'), filters: [{ name: 'RetroLimpia', extensions: ['json'] }] });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, JSON.stringify(datos, null, 2), 'utf8');
  return { ruta: r.filePath };
});
ipcMain.handle('rl:config:import', async () => {
  const r = await dialog.showOpenDialog(win, { title: T('Cargar una configuración', 'Load settings'), properties: ['openFile'], filters: [{ name: 'RetroLimpia', extensions: ['json'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  let d;
  try { if (fs.statSync(r.filePaths[0]).size > 512 * 1024) throw 0; d = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8').replace(/^\uFEFF/, '')); } catch { return { error: T('Ese archivo no es una configuración de RetroLimpia.', 'That file is not a RetroLimpia settings file.') }; }
  if (!d || d.app !== 'RetroLimpia' || d.tipo !== 'configuracion' || typeof d.ajustes !== 'object') return { error: T('Ese archivo no es una configuración de RetroLimpia.', 'That file is not a RetroLimpia settings file.') };
  const nuevos = {};
  for (const k of CONFIG_CLAVES) if (k in d.ajustes) nuevos[k] = d.ajustes[k];
  // Juegos: solo los que existen en este PC
  if (Array.isArray(nuevos.misJuegos)) nuevos.misJuegos = nuevos.misJuegos.filter((g) => g && typeof g.ruta === 'string' && /\.exe$/i.test(g.ruta) && fs.existsSync(g.ruta)).map((g) => ({ ruta: g.ruta, nombre: String(g.nombre || path.basename(g.ruta)).slice(0, 80) }));
  if (Array.isArray(nuevos.juegoCerrar)) nuevos.juegoCerrar = nuevos.juegoCerrar.filter((x) => typeof x === 'string' && /^[\w .\-]{1,60}$/.test(x));
  const s = saveSettings({ ...loadSettings(), ...nuevos });
  if ('modoLigero' in nuevos) engine.init({ ligero: ligeroActivo(s) });
  juegoWatch();
  return { ajustes: s, privacidad: Array.isArray(d.privacidad) ? d.privacidad.filter((x) => typeof x === 'string' && /^[a-z_]{2,40}$/.test(x)) : [], juegosQuitados: (Array.isArray(d.ajustes.misJuegos) ? d.ajustes.misJuegos.length : 0) - (nuevos.misJuegos || []).length };
});
ipcMain.handle('rl:pickExe', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: T('Elige el juego o emulador (.exe)', 'Choose the game or emulator (.exe)'),
    properties: ['openFile'], filters: [{ name: T('Programas', 'Programs'), extensions: ['exe'] }]
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const f = r.filePaths[0];
  // "duckstation-qt-x64-ReleaseLTCG" -> "Duckstation"; "Game.exe" -> nombre de su carpeta
  const limpiar = (n) => n.split(/[-_. ]+/).filter((w) => w && !/^(qt|x64|x86|amd64|win64|win32|64|32|bit|release.*|shipping|dx\d+|vulkan|launcher|game|client|start|play|bin|binaries)$/i.test(w)).join(' ');
  let nombre = limpiar(path.basename(f, path.extname(f)));
  if (!nombre) nombre = limpiar(path.basename(path.dirname(f))) || path.basename(f, path.extname(f));
  nombre = nombre.charAt(0).toUpperCase() + nombre.slice(1);
  return { ruta: f, nombre };
});
ipcMain.handle('rl:report:pickImage', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Elige una captura de pantalla',
    properties: ['openFile'],
    filters: [{ name: 'Imágenes', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }]
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const f = r.filePaths[0];
  const st = fs.statSync(f);
  if (st.size > 7 * 1024 * 1024) return { error: 'La imagen pesa más de 7 MB. Elige una más pequeña.' };
  const ext = path.extname(f).slice(1).toLowerCase().replace('jpg', 'jpeg');
  return { dataUrl: 'data:image/' + ext + ';base64,' + fs.readFileSync(f).toString('base64'), nombre: path.basename(f) };
});
ipcMain.handle('rl:report:send', async (e, r) => {
  const url = pkg.retrolimpia.reportes;
  if (!url || DEMO) return { ok: false, error: DEMO ? 'En modo demostración no se envían reportes.' : 'Sin dirección de reportes.' };
  try {
    const fd = new FormData();
    fd.append('datos', JSON.stringify({
      version: pkg.version, windows: nombreWindows(), equipo: datosEquipo(),
      seccion: String(r.seccion || '').slice(0, 60),
      descripcion: anonimizar(String(r.descripcion || '').slice(0, 3500)),
      contacto: String(r.contacto || '').slice(0, 100)
    }));
    if (r.log) fd.append('log', new Blob([anonimizar(String(r.log)).slice(0, 1900000)], { type: 'text/plain' }), 'log.txt');
    if (r.imagen && /^data:image\/(png|jpeg|webp|gif);base64,/.test(r.imagen)) {
      const tipo = r.imagen.slice(5, r.imagen.indexOf(';'));
      const buf = Buffer.from(r.imagen.split(',')[1], 'base64');
      if (buf.length > 7 * 1024 * 1024) return { ok: false, error: 'La captura pesa más de 7 MB.' };
      fd.append('captura', new Blob([buf], { type: tipo }), 'captura.' + tipo.split('/')[1]);
    }
    // fetch de Node (undici): maneja FormData con archivos de forma nativa
    const res = await globalThis.fetch(url, { method: 'POST', body: fd });
    const j = await res.json().catch(() => ({ ok: false, error: 'Respuesta no válida (' + res.status + ')' }));
    return j;
  } catch (err) { return { ok: false, error: 'No se pudo enviar. ¿Hay conexión a internet? (' + (err && err.message || err) + ')' }; }
});

// ---------- Plan B: actualizar sin electron-updater ----------
// Descarga el instalador de la última versión desde GitHub, comprueba su huella SHA-512
// (la misma que publica latest.yml) y lo deja listo para instalarse en silencio.
let fallbackFile = null;
let fallbackBusy = false;
async function fallbackCheck() {
  if (!app.isPackaged || DEMO || fallbackBusy || updateState.estado === 'lista') return false;
  fallbackBusy = true;
  try {
    const j = await latestRelease();
    const v = String(j.tag_name || '').replace(/^v/i, '');
    if (!newer(v, pkg.version)) { sendUpdate({ estado: 'al-dia', revisado: Date.now() }); return false; }
    const assets = j.assets || [];
    const exe = assets.find((a) => /^RetroLimpia-Instalador-.*\.exe$/i.test(a.name));
    const yml = assets.find((a) => a.name === 'latest.yml');
    if (!exe || !yml) throw new Error('la versión ' + v + ' aún no tiene sus archivos');
    const ymlTxt = await (await net.fetch(yml.browser_download_url)).text();
    const m = ymlTxt.match(/^sha512:\s*(\S+)/m);
    if (!m) throw new Error('latest.yml sin huella');
    sendUpdate({ estado: 'descargando', version: v, pct: 0 });
    const r = await net.fetch(exe.browser_download_url);
    if (!r.ok) throw new Error('descarga ' + r.status);
    const total = Number(r.headers.get('content-length')) || exe.size || 0;
    const file = path.join(os.tmpdir(), exe.name);
    const hash = require('crypto').createHash('sha512');
    const out = fs.createWriteStream(file);
    const reader = r.body.getReader();
    let got = 0, lastPct = -1;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const b = Buffer.from(value);
      hash.update(b); got += b.length;
      if (!out.write(b)) await new Promise((res) => out.once('drain', res));
      const pct = total ? Math.floor((got / total) * 100) : 0;
      if (pct !== lastPct) { lastPct = pct; sendUpdate({ estado: 'descargando', version: v, pct }); }
    }
    await new Promise((res, rej) => out.end((e) => (e ? rej(e) : res())));
    if (hash.digest('base64') !== m[1]) { try { fs.unlinkSync(file); } catch {} throw new Error('la huella no coincide: descarga descartada'); }
    fallbackFile = { archivo: file, huella: m[1] };
    updLog('Plan B listo: ' + file);
    sendUpdate({ estado: 'lista', version: v });
    installWhenIdle();
    return true;
  } catch (e) {
    updLog('Plan B falló: ' + (e && e.message || e));
    if (updateState.estado !== 'lista') sendUpdate({ estado: 'error', mensaje: String(e && e.message || e).slice(0, 200) });
    return false;
  } finally { fallbackBusy = false; }
}
function relaunchHelper(extraWait) {
  // Reabre RetroLimpia al terminar la actualización.
  // Antes era un proceso "hijo" del programa, y el instalador lo cerraba junto con RetroLimpia
  // (por eso no se volvía a abrir). Ahora es una tarea programada de Windows, independiente,
  // con permisos de administrador (sin aviso escondido) y con su propio registro: relanzar.log
  // El script corre como administrador: va en una carpeta nueva que otros programas no pueden tocar.
  // El registro (relanzar.log) sigue en AppData para poder leerlo fácil.
  let dir; try { dir = carpetaSegura('reabrir'); } catch { dir = app.getPath('userData'); }
  const script = path.join(dir, 'relanzar.ps1');
  const log = path.join(app.getPath('userData'), 'relanzar.log');
  const q = (x) => String(x).replace(/'/g, "''");
  const ps = [
    "$ErrorActionPreference = 'SilentlyContinue'",
    `$exe = '${q(process.execPath)}'`,
    `$log = '${q(log)}'`,
    "function L($m) { Add-Content -LiteralPath $log -Value ('[{0:yyyy-MM-dd HH:mm:ss}] {1}' -f (Get-Date), $m) }",
    "L 'Ayudante iniciado: esperando a que se cierre RetroLimpia y termine el instalador'",
    `Wait-Process -Id ${process.pid} -Timeout 90`,
    `Start-Sleep -Seconds ${extraWait || 2}`,
    "$t = [Diagnostics.Stopwatch]::StartNew()",
    "while ($t.Elapsed.TotalSeconds -lt 300) {",
    "  $inst = Get-Process | Where-Object { $_.ProcessName -like 'RetroLimpia-Instalador*' -or $_.ProcessName -eq 'installer' -or $_.ProcessName -eq 'elevate' -or $_.ProcessName -like 'Un_A*' -or $_.ProcessName -like 'Au_*' }",
    "  if (-not $inst) { break }",
    "  Start-Sleep -Seconds 1",
    "}",
    "L ('Instalador terminado tras {0} s' -f [int]$t.Elapsed.TotalSeconds)",
    "Start-Sleep -Seconds 2",
    "$ok = $false",
    "for ($i = 1; $i -le 5 -and -not $ok; $i++) {",
    "  if (Test-Path -LiteralPath $exe) {",
    "    try {",
    "      $p = Start-Process -FilePath $exe -PassThru -ErrorAction Stop; L ('RetroLimpia abierto (intento ' + $i + ', proceso ' + $p.Id + ')')",
    // Se vigila 40 s: si algo lo cierra nada más abrir (antivirus, otro programa...), se apunta y se vuelve a abrir
    "      if ($p.WaitForExit(40000)) {",
    "        L ('Se cerró a los pocos segundos (código ' + $p.ExitCode + ')')",
    "        if ($p.ExitCode -eq 0) { L 'Se cerró con normalidad (lo cerró la persona): no se reabre'; $ok = $true }",
    "        elseif (Get-Process | Where-Object { $_.Path -eq $exe }) { L 'Pero ya hay otro RetroLimpia abierto: todo bien'; $ok = $true }",
    "        else { Start-Sleep -Seconds 3 }",
    "      } else { L 'Sigue abierto tras 40 s: todo bien'; $ok = $true }",
    "    } catch { L ('No se pudo abrir (intento ' + $i + '): ' + $_.Exception.Message); Start-Sleep -Seconds 3 }",
    "  } else { L 'Todavía no existe el programa, esperando...'; Start-Sleep -Seconds 3 }",
    "}",
    "schtasks.exe /Delete /F /TN 'RetroLimpia-Reabrir' | Out-Null"
  ].join('\r\n');
  try {
    fs.writeFileSync(script, '﻿' + ps, 'utf8');
    try { fs.unlinkSync(log); } catch {}
    const { execFileSync } = require('child_process');
    // Disparador que nunca llega: la tarea solo se lanza a mano con /Run
    const xml = tareaXml('<TimeTrigger><StartBoundary>2099-01-01T00:00:00</StartBoundary><Enabled>true</Enabled></TimeTrigger>',
      'powershell.exe', `-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "${script}"`);
    execFileSync('schtasks', argsTarea('RetroLimpia-Reabrir', xml), { windowsHide: true });
    execFileSync('schtasks', ['/Run', '/TN', 'RetroLimpia-Reabrir'], { windowsHide: true });
    updLog('Ayudante de reapertura programado');
    return true;
  } catch (e) {
    updLog('No se pudo programar la reapertura (' + (e && e.message || e) + '); se usa el método directo');
    // Plan B: proceso suelto (sin esperar a que no haya ningún RetroLimpia abierto)
    spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', script], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    return false;
  }
}

async function latestRelease() {
  const r = await net.fetch(`https://api.github.com/repos/${pkg.retrolimpia.repo}/releases/latest`, { headers: { 'User-Agent': 'RetroLimpia' } });
  if (!r.ok) throw new Error('GitHub ' + r.status);
  return r.json();
}
async function checkManually() {
  if (autoUpdater) {
    try {
      const r = await autoUpdater.checkForUpdates();
      const v = r && r.updateInfo && r.updateInfo.version;
      return { modo: 'auto', disponible: !!(v && newer(v, pkg.version)), version: v, estado: updateState.estado };
    } catch (e) { return { modo: 'auto', disponible: false, error: String(e.message || e) }; }
  }
  // Versión instalada sin actualizador oficial: plan B (descarga e instala sola)
  if (app.isPackaged && !DEMO) {
    if (updateState.estado === 'lista' || updateState.estado === 'descargando') return { modo: 'auto', disponible: true, version: updateState.version, estado: updateState.estado };
    try {
      const j = await latestRelease();
      const ultima = String(j.tag_name || '').replace(/^v/i, '');
      const hay = newer(ultima, pkg.version);
      if (hay) fallbackCheck().catch(() => {});
      return { modo: 'auto', disponible: hay, version: ultima };
    } catch { return { modo: 'auto', disponible: false, error: 'sin conexión' }; }
  }
  // Modo desarrollo: solo consultar la última versión publicada
  try {
    const j = await latestRelease();
    const ultima = String(j.tag_name || '').replace(/^v/i, '');
    return { modo: 'manual', disponible: newer(ultima, pkg.version), version: ultima, url: j.html_url };
  } catch { return { modo: 'manual', disponible: false, error: 'sin conexión' }; }
}
ipcMain.handle('rl:checkUpdate', () => checkManually());
// "auto" = la versión instalada se actualiza sola (con el actualizador oficial o con el plan B)
ipcMain.handle('rl:updateState', () => ({ ...updateState, auto: !!autoUpdater || (app.isPackaged && !DEMO) }));
ipcMain.handle('rl:installUpdate', () => {
  if (updateState.estado !== 'lista') return false;
  saveSettings({ ...loadSettings(), relanzarEnBandeja: false });
  return doInstall();
});

function newer(a, b) {
  if (!/^\d+\.\d+\.\d+$/.test(a)) return false;
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) > (pb[i] || 0)) return true; if ((pa[i] || 0) < (pb[i] || 0)) return false; }
  return false;
}
ipcMain.on('rl:win', (e, action) => {
  if (!win) return;
  if (action === 'min') win.minimize();
  else if (action === 'max') win.isMaximized() ? win.unmaximize() : win.maximize();
  else if (action === 'close') win.close();
});
