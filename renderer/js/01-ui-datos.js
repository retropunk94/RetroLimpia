'use strict';
// ============================================================ Utilidades UI
function toast(msg, type = 'ok') {
  if (type === 'err' && typeof retroReacciona === 'function') retroReacciona('preocupado', null, 3500);
  const el = document.createElement('div');
  el.className = 'toast ' + type; el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), 5200);
}
function setStatus(t) { $('#titlebarStatus').textContent = t || ''; }

// Tareas: solo una a la vez. Las de solo lectura se cancelan al instante;
// las que cambian el sistema se detienen al terminar el paso en curso (nunca a medias).
async function task(label, fn, opts = {}) {
  if (S.busy) { toast(L('Espera a que termine la tarea actual o cancélala.', 'Wait for the current task to finish or cancel it.'), 'err'); return; }
  S.cancelRequested = false;
  S.busy = { label, pct: 0, msg: '', start: Date.now(), cambios: !!opts.cambios };
  rl.setBusy && rl.setBusy(true);
  setStatus(label); render();
  const before = opts.cambios ? window.six?.sample() : null;
  let status='done';
  try { return await fn(); }
  catch (e) {
    status=isCancel(e) ? "cancel" : "error";
    if (isCancel(e)) toast(S.busy.partial ? L('Limpieza detenida. Ya se liberaron ', 'Cleanup stopped. Already freed ') + S.busy.partial : L('Tarea cancelada.', 'Task cancelled.'));
    else { console.error(e); toast(errorAmable(e), 'err'); }
  }
  finally { if(before) window.six?.record(label, before, status); S.busy = null; S.cancelRequested = false; rl.setBusy && rl.setBusy(false); setStatus(''); render(); }
}
// Errores en cristiano: qué pasó y qué puedes hacer, con el detalle técnico al final
function errorAmable(e) {
  const t = cleanErr(e), x = t.toLowerCase();
  const pista =
    /acceso denegado|access is denied|unauthorized|0x80070005|permiso|permission/.test(x) ? L('Windows no dio permiso. Prueba a reabrir RetroLimpia como administrador (botón 🛡️ arriba).', 'Windows did not allow it. Try reopening RetroLimpia as administrator (🛡️ button at the top).')
    : /tiempo de espera|timed? ?out|timeout/.test(x) ? L('Tardó demasiado. Suele pasar si el PC está muy ocupado: espera un poco y vuelve a intentarlo.', 'It took too long. This happens when the PC is very busy: wait a bit and try again.')
    : /internet|network|red |dns|resolve|connection|conexi/.test(x) ? L('Parece un problema de conexión. Revisa que tengas internet y vuelve a intentarlo.', 'Looks like a connection problem. Check your internet and try again.')
    : /en uso|being used|in use|bloquead|locked/.test(x) ? L('Algún archivo está en uso. Cierra los programas abiertos y vuelve a intentarlo.', 'A file is in use. Close open programs and try again.')
    : /espacio|disk full|not enough space/.test(x) ? L('Falta espacio en el disco. Libera algo en Limpieza y vuelve a intentarlo.', 'The disk is full. Free some space in Cleanup and try again.')
    : L('Vuelve a intentarlo. Si se repite, pulsa "Reportar un problema" y lo arreglamos.', 'Try again. If it happens again, press "Report a problem" and we will fix it.');
  return L('No se pudo terminar. ', 'Could not finish. ') + pista + (t ? ' (' + t.slice(0, 140) + ')' : '');
}
const taskC = (label, fn) => task(label, fn, { cambios: true });
const isCancel = (e) => S.cancelRequested || /CANCELADO/.test(String(e && e.message || e));
function checkCancel() { if (S.cancelRequested) throw new Error('CANCELADO'); }
async function cancelTask() {
  if (!S.busy || S.cancelRequested) return;
  const active = S.busy;
  S.cancelRequested = true;
  if (!S.busy.cambios || S.busy.cleanup || S.busy.rechecking) {
    S.busy.msg = L('Cancelación solicitada. Esperando un punto seguro…', 'Cancellation requested. Waiting for a safe point…');
    try { await rl.cancel(); } catch (err) { if (S.busy !== active) return; S.cancelRequested = false; toast(cleanErr(err), 'err'); }
  }
  else S.busy.msg = L('Cancelando al terminar el paso actual (para no dejar nada a medias)...', 'Cancelling after the current step (so nothing is left half-done)...');
  render();
  if (S.mon && !S.mon.done) renderMonitor();
}
function fmtQuieto(s) {
  return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2,'0') + ' s';
}
function activityText(start, last) {
  const now = Date.now();
  const elapsed = Math.max(0, Math.floor((now - start) / 1000));
  const quiet = Math.max(0, Math.floor((now - (last || start)) / 1000));
  const since = quiet >= 10 ? L(' · Sin nuevos datos desde hace ', ' · No new data for ') + fmtQuieto(quiet) : '';
  return L('Tiempo transcurrido ', 'Elapsed ') + fmtQuieto(elapsed) + since +
    (quiet >= 30 ? L(' · La respuesta tarda más de lo habitual. No podemos confirmar el avance.', ' · Taking longer than usual. Progress is unconfirmed.') : '');
}
function cleanupText(p) {
  if (!p || !Number.isInteger(p.files)) return '';
  return L('Categorías completadas ', 'Categories completed ') + p.done + '/' + p.total +
    L(' · Archivos revisados ', ' · Files checked ') + p.files.toLocaleString() + (p.estimated ? L(" de ~"," of ~") + p.estimated.toLocaleString() : "") +
    (p.removed ? L(' · Eliminados ', ' · Deleted ') + p.removed.toLocaleString() : '') +
    (p.bytes ? ' · ' + fmtBytes(p.bytes) : '') +
    (p.skipped ? L(' · Omitidos ', ' · Skipped ') + p.skipped : '');
}
function progressHTML() {
  const b = S.busy;
  if (!b) return '';
  const pct = Math.max(0, Math.min(99, Math.floor(b.pct || 0)));
  const details = cleanupText(b.detail);
  return `<div class="progress-card" data-task-progress><div class="msg"><span><b>${esc(b.label)}</b>${b.msg ? ' · ' + esc(b.msg) : ''}</span><span class="eta">${pct ? (b.detail?.estimated ? '≈ ' : '') + pct + '%' : L('En curso','In progress')}</span></div>
  <div class="prow"><div role="progressbar" aria-label="${esc(b.label)}" ${pct ? 'aria-valuenow="' + pct + '"' : ''} class="pbar ${pct ? '' : 'indet'}"><i style="width:${pct}%"></i></div>
  <button class="btn small danger" data-act="cancel" ${S.cancelRequested ? 'disabled' : ''}>${S.cancelRequested ? L('Cancelando...', 'Cancelling...') : L('Cancelar', 'Cancel')}</button></div>
  <div class="meta">${esc(details)}</div><div class="meta">${activityText(b.start, b.ultimo)}</div>${escenaTarea(b)}</div>`;
}
// Retro haciendo la tarea (elegida por el nombre de la tarea). Se dibuja una vez: updateProgressOnly no la toca.
function escenaTarea(b) {
  if (!window.rlEscena || modoMascota() === 'off') return '';
  return window.rlEscena.html(b.escena || [b.script, b.label].filter(Boolean).join(' '));
}
function updateProgressOnly() {
  const card = document.querySelector('[data-task-progress]');
  if (!card || !S.busy) return;
  const template = document.createElement('template');
  template.innerHTML = progressHTML();
  const next = template.content.firstElementChild;
  // Keep the cancel button, focus and running animation alive between ticks.
  const bar = card.querySelector('.pbar'), src = next.querySelector('.pbar');
  bar.className = src.className;
  bar.setAttribute('aria-label',src.getAttribute('aria-label'));
  bar.firstElementChild.style.width = src.firstElementChild.style.width;
  if (src.hasAttribute('aria-valuenow')) bar.setAttribute('aria-valuenow',src.getAttribute('aria-valuenow'));
  else bar.removeAttribute('aria-valuenow');
  for (const i of [0,2,3]) if (card.children[i].innerHTML !== next.children[i].innerHTML) card.children[i].innerHTML = next.children[i].innerHTML;
}
async function runCleanup(categorias) {
  const b = S.busy;
  b.cleanup = true;
  b.script = 'limpieza';
  b.ultimo = Date.now();
  try {
    checkCancel();
    const selected = (S.junk?.categorias || []).filter(c => categorias.includes(c.id));
    const estimados = selected.some(c => ['papelera', 'entrega'].includes(c.id)) ? 0 :
      selected.reduce((n,c) => n + (c.archivos || 0), 0);
    const result = await rl.run('limpieza', { accion:'limpiar', categorias, estimados });
    if (result.cancelado || S.cancelRequested) {
      S.junk = null;
      S.junkSel = new Set();
      S.cancelRequested = true;
      b.partial = fmtBytes(result.liberado || 0);
      checkCancel();
    }
    return result;
  } finally { b.cleanup = false; b.script = null; b.detail = null; }
}

// ============================================================ Datos
// PowerShell a veces devuelve un objeto suelto en vez de una lista: lo normalizamos siempre.
const arr = (x) => (Array.isArray(x) ? x : x == null ? [] : [x]);
const obj = (x) => (x && typeof x === 'object' ? x : {});
async function loadPrograms() { const r = obj(await rl.run('programas', {})); S.programs = { programas: arr(r.programas), apps: arr(r.apps) }; S.programsAt = Date.now(); }
// Si se instala o desinstala algo FUERA de RetroLimpia (Steam, Ajustes de Windows...), la lista se
// pone al día sola: al volver a la ventana o al entrar en Programas. Es silencioso: no borra la pantalla.
let refrescandoProgs = false;
async function refreshProgramsQuiet(motivo) {
  if (!S.programs || refrescandoProgs || S.busy || (S.mon && !S.mon.done)) return;
  if (Date.now() - (S.programsAt || 0) < 15000) return;
  refrescandoProgs = true;
  try {
    const antes = new Set(allPrograms().map((p) => p.id));
    const r = obj(await rl.run('programas', {}));
    S.programs = { programas: arr(r.programas), apps: arr(r.apps) }; S.programsAt = Date.now();
    const ahora = new Set(allPrograms().map((p) => p.id));
    [...S.sel].forEach((id) => { if (!ahora.has(id)) S.sel.delete(id); });
    const quitados = [...antes].filter((id) => !ahora.has(id)).length, nuevos = [...ahora].filter((id) => !antes.has(id)).length;
    if (quitados || nuevos) {
      if (S.view === 'programas') render();
      toast(L('Lista de programas al día', 'Program list updated') + (quitados ? L(` · ${quitados} ya no está(n)`, ` · ${quitados} removed`) : '') + (nuevos ? L(` · ${nuevos} nuevo(s)`, ` · ${nuevos} new`) : ''));
    }
  } catch { /* si falla, se intenta la próxima vez */ }
  finally { refrescandoProgs = false; }
}
window.addEventListener('focus', () => refreshProgramsQuiet('foco'));
// Después de cada acción que cambia el PC, se vuelven a leer las pestañas afectadas
// (en segundo plano: no bloquea nada y la pantalla no se queda en blanco).
const REFRESH = {
  programas: ['programs', () => loadPrograms()], inicio: ['startup', () => loadStartup()],
  actualizaciones: ['updates', () => loadUpdates()], drivers: ['drivers', () => loadDrivers()],
  hardware: ['hardware', () => loadHardware()], limpieza: ['junk', () => loadJunk()], cuarentena: ['quarantine', () => loadQuarantine()]
};
const VIEW_REFRESH = { programas: 'programas', arranque: 'inicio', actualizaciones: 'actualizaciones', drivers: 'drivers', hardware: 'hardware', limpieza: 'limpieza', deshacer: 'cuarentena' };
S.refreshing = new Set();
function refreshAfter(...keys) {
  setTimeout(async () => {
    for (const k of keys) {
      const def = REFRESH[k];
      if (!def || S.refreshing.has(k)) continue;
      if (!S[def[0]]) continue;            // aún no se había abierto: se cargará al entrar
      S.refreshing.add(k); if (VIEW_REFRESH[S.view] === k) render();
      try { await def[1](); } catch { /* se reintenta al volver a entrar */ }
      finally { S.refreshing.delete(k); render(); }
    }
  }, 0);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshProgramsQuiet('visible'); });
async function loadHardware() {
  const r = obj(await rl.run('hardware', {}));
  S.hardware = { ...r, equipo: obj(r.equipo), sistema: obj(r.sistema), cpu: obj(r.cpu), ram: obj(r.ram), placa: obj(r.placa), bios: obj(r.bios), gpus: arr(r.gpus), discos: arr(r.discos), unidades: arr(r.unidades), bateria: r.bateria || null };
}
async function loadDrivers() { const r = obj(await rl.run('drivers', { accion: 'revisar' })); S.drivers = { drivers: arr(r.drivers), problemas: arr(r.problemas), respaldos: arr(r.respaldos) }; }
async function loadUpdates() {
  const r = obj(await rl.run('actualizaciones', { accion: 'buscar' }));
  const solos = { ...(S.settings.wgSolos || {}) }, okAntes = S.settings.wgOk || {};
  let cambio = false;
  // EA y la BIOS/firmware se actualizan solo con la herramienta del fabricante (la BIOS a medias puede dejar el PC sin arrancar)
  for (const app of arr(r.apps)) if (/^(ElectronicArts\.|EA\.Desktop|EA\.EAapp)/i.test(app.id)||/(^|\.)(bios|uefi|firmware)(\.|$)/i.test(app.id)||/^(EA (app|play|desktop)|Electronic Arts)/i.test(app.nombre)||/\b(BIOS|UEFI|firmware)\b/i.test(app.nombre)) solos[app.id]=app.nombre;
  // Si winget ya dijo "actualizado" a esa misma versión y vuelve a ofrecerla, es que el programa se actualiza solo (p. ej. G HUB)
  for (const a of arr(r.apps)) if (!solos[a.id] && okAntes[a.id] && okAntes[a.id] === a.nueva) { solos[a.id] = a.nombre || a.id; cambio = true; }
  if (cambio) S.settings = await rl.setSettings({ wgSolos: solos });
  const apps = arr(r.apps);
  S.updates = { windows: arr(r.windows), apps: apps.filter((a) => !solos[a.id]), solos: apps.filter((a) => solos[a.id]), wingetDisponible: !!r.wingetDisponible, error: r.error || '' };
}
// Drivers de Windows Update: explica para qué aparato es cada uno
const DRV_CLASE = {
  display: ['🎮', 'Tarjeta gráfica', 'Graphics card'], net: ['📶', 'Red / Wi-Fi', 'Network / Wi-Fi'], media: ['🔊', 'Sonido', 'Audio'],
  audioendpoint: ['🔊', 'Sonido', 'Audio'], bluetooth: ['🔵', 'Bluetooth', 'Bluetooth'], system: ['🧩', 'Chipset / placa base', 'Chipset / motherboard'],
  hidclass: ['🖱️', 'Teclado, ratón o mando', 'Keyboard, mouse or controller'], keyboard: ['⌨️', 'Teclado', 'Keyboard'], mouse: ['🖱️', 'Ratón / touchpad', 'Mouse / touchpad'],
  usb: ['🔌', 'Puertos USB', 'USB ports'], scsiadapter: ['💽', 'Controlador de discos', 'Storage controller'], hdc: ['💽', 'Controlador de discos', 'Storage controller'],
  diskdrive: ['💽', 'Disco', 'Drive'], camera: ['📷', 'Cámara', 'Camera'], image: ['📷', 'Cámara / escáner', 'Camera / scanner'], printer: ['🖨️', 'Impresora', 'Printer'],
  firmware: ['⚙️', 'Firmware (BIOS / UEFI)', 'Firmware (BIOS / UEFI)'], extension: ['🧩', 'Complemento de un driver', 'Driver add-on'], softwarecomponent: ['🧩', 'Componente de software de un driver', 'Driver software component'],
  biometric: ['👆', 'Lector de huella / cara', 'Fingerprint / face reader'], sensor: ['🧭', 'Sensores', 'Sensors'], battery: ['🔋', 'Batería', 'Battery'], monitor: ['🖥️', 'Monitor', 'Monitor'],
  otherhardware: ['🔧', 'Otro aparato', 'Other device'],
  securitydevices: ['🔐', 'Chip de seguridad (TPM)', 'Security chip (TPM)'], ports: ['🔌', 'Puertos', 'Ports'], mtd: ['💾', 'Memoria', 'Memory']
};
function driverQueEs(u) {
  const d = u && u.driver; if (!d) return '';
  const c = DRV_CLASE[String(d.clase || '').toLowerCase()];
  const partes = [];
  partes.push(c ? c[0] + ' ' + L(c[1], c[2]) : (d.clase ? '🧩 ' + d.clase : ''));
  if (d.fabricante) partes.push(d.fabricante);
  const txt = partes.filter(Boolean).join(' · ');
  if(/monitor/i.test(d.clase||''))return L('Propuesta de Windows Update para monitor. Pantalla detectada: ','Windows Update monitor offer. Display detected: ')+(d.dispositivo||L('sin coincidencia confirmada','no verified match'));
  const para = d.dispositivo || d.modelo;
  return txt + (para ? (txt ? ' · ' : '') + L('para: ', 'for: ') + para : '');
}
// Códigos de winget más comunes, explicados en cristiano
function wingetMotivo(code) {
  const c = (Number(code) >>> 0).toString(16).toUpperCase();
  const M = {
    '8A15002B': ['Windows dice que esta versión nueva no se puede aplicar a la que tienes instalada (pasa con programas que se actualizan solos o que tienen varias versiones). No hace falta hacer nada.', 'Windows says this new version cannot be applied to the one you have (common with self-updating apps or apps with several versions installed). Nothing to do.'],
    '8A150006': ['Su instalador falló. Suele pasar si el programa está abierto: ciérralo y vuelve a intentar.', 'Its installer failed. Usually because the program is open: close it and try again.'],
    '8A150101': ['Está abierto. Ciérralo y vuelve a intentar.', 'It is open. Close it and try again.'],
    '8A150102': ['Hay otra instalación en marcha. Espera a que termine y vuelve a intentar.', 'Another installation is running. Wait for it and try again.'],
    '8A150109': ['Se terminará de actualizar al reiniciar el PC.', 'It will finish updating after restarting the PC.'],
    '8A15010A': ['Pide reiniciar el PC antes de actualizarse.', 'It needs a PC restart before updating.'],
    '8A15010C': ['Se canceló la instalación.', 'The installation was cancelled.'],
    '8A150103': ['Un archivo del programa está en uso. Ciérralo y vuelve a intentar.', 'A program file is in use. Close it and try again.'],
    '8A150104': ['Le falta otro programa que necesita para instalarse.', 'It is missing another program it needs.'],
    '8A150105': ['No hay espacio suficiente en el disco.', 'Not enough disk space.'],
    '8A150106': ['No hay memoria suficiente. Cierra programas y vuelve a intentar.', 'Not enough memory. Close programs and try again.'],
    '8A150107': ['No hay conexión a internet.', 'No internet connection.'],
    '8A15010B': ['El instalador está reiniciando el PC.', 'The installer is restarting the PC.'],
    '8A15010D': ['Ya estaba instalado.', 'It was already installed.'],
    '8A15010E': ['Ya tienes una versión más nueva.', 'You already have a newer version.'],
    '8A15010F': ['Una política de Windows o de tu empresa bloquea esta instalación.', 'A Windows or company policy blocks this installation.'],
    '8A150110': ['Falló al instalar algo que necesita.', 'Failed to install something it needs.'],
    '8A150111': ['El programa está abierto. Ciérralo y vuelve a intentar.', 'The program is open. Close it and try again.'],
    '8A150113': ['Esta versión nueva no es compatible con tu Windows.', 'This new version is not compatible with your Windows.'],
    '8A150114': ['Este programa no se puede actualizar encima: hay que desinstalarlo e instalar la versión nueva desde su web.', 'This program cannot be updated in place: uninstall it and install the new version from its website.']
  };
  return M[c] ? L(...M[c]) : L('El instalador devolvió el código ', 'The installer returned code ') + '0x' + c;
}
// Apunta cada resultado de winget: recuerda lo que se actualiza solo y devuelve el motivo si falló
async function wingetResultados(resultados) {
  const solos = { ...(S.settings.wgSolos || {}) }, okv = { ...(S.settings.wgOk || {}) }, noAplica = { ...(S.settings.wgNoAplica || {}) };
  const fallos = [];
  for (const x of arr(resultados)) {
    const app = (S.updates && [...S.updates.apps, ...(S.updates.solos || [])].find((a) => a.id === x.id)) || { nombre: x.id, nueva: '' };
    if (x.ok) { if (app.nueva) okv[x.id] = app.nueva; continue; }
    // "No aplica" una vez puede ser casualidad (p. ej. .NET); si se repite con la misma versión, ya no se ofrece más
    if (((Number(x.codigo) >>> 0) === 0x8A15002B)) {
      if (app.nueva && noAplica[x.id] === app.nueva) solos[x.id] = app.nombre || x.id;
      else noAplica[x.id] = app.nueva || '?';
    }
    fallos.push({ id: x.id, nombre: app.nombre || x.id, motivo: wingetMotivo(x.codigo), solo: !!solos[x.id], info: (Number(x.codigo) >>> 0) === 0x8A15002B });
  }
  S.settings = await rl.setSettings({ wgSolos: solos, wgOk: okv, wgNoAplica: noAplica });
  if (S.updates) {
    const quitar = (a) => solos[a.id];
    S.updates.solos = [...(S.updates.solos || []), ...S.updates.apps.filter(quitar)];
    S.updates.apps = S.updates.apps.filter((a) => !quitar(a));
  }
  return fallos;
}
function wingetAvisar(fallos) {
  const reales = fallos.filter((f) => !f.solo);
  const solos = fallos.filter((f) => f.solo);
  if (solos.length) toast(L('Se actualizan solos (ya no te los mostraré): ', 'They update themselves (won\'t show them again): ') + solos.map((f) => f.nombre).join(', '));
  for (const f of reales) toast(f.nombre + ': ' + f.motivo, f.info ? undefined : 'err');
}
async function loadJunk() {
  const r = obj(await rl.run('limpieza', { accion: 'analizar' }));
  S.junk = { categorias: arr(r.categorias) };
  S.junkSel = new Set(S.junk.categorias.filter((c) => c.color === 'verde' && c.tamano > 0).map((c) => c.id));
}
async function loadStartup() { const r = obj(await rl.run('inicio', { accion: 'listar' })); S.startup = { elementos: arr(r.elementos) }; }
async function loadQuarantine() {
  const q = obj(await rl.run('cuarentena', { accion: 'listar' }));
  S.quarantine = { lotes: arr(q.lotes).map((l) => ({ ...l, items: arr(l.items) })) };
  const rp = obj(await rl.run('restauracion', { accion: 'listar' }));
  S.restorePoints = { puntos: arr(rp.puntos) };
}

function allPrograms() {
  if (!S.programs) return [];
  return [...S.programs.programas, ...S.programs.apps].map((p) => ({ ...p, cls: classifyProgram(p) }));
}

async function restorePoint(motivo) {
  if (!S.settings.puntoRestauracion) return true;
  S.busy && (S.busy.msg = L('Creando punto de restauración...', 'Creating restore point...'));
  const r = await rl.run('restauracion', { accion: 'crear', motivo });
  if (!r.ok) {
    const m = r.mensaje === 'sin-admin' ? L('Para crear puntos de restauración hay que abrir RetroLimpia como administrador.', 'To create restore points, open RetroLimpia as administrator.')
      : r.mensaje === 'tiempo' ? L('Windows tardó demasiado en crear el punto de restauración.', 'Windows took too long to create the restore point.')
      : L('No se pudo crear el punto de restauración (puede que esté desactivado en Windows).', 'Could not create a restore point (it may be disabled).');
    toast(m + ' ' + L('Seguimos: todo va a la cuarentena igualmente.', 'Continuing: everything still goes to quarantine.'), 'err');
  }
  return true;
}

// Intenta arreglar un dispositivo con error (apagar/encender, reinstalar driver, volver a detectar). Devuelve un texto claro.
async function arreglarDispositivo(id) {
  const p = (S.drivers?.problemas || []).find((x) => x.id === id) || { dispositivo: id };
  if (S.busy) { S.busy.msg = p.dispositivo; render(); }
  const r = obj(await rl.run('drivers', { accion: 'reparar', id }));
  const nombre = r.nombre || p.dispositivo;
  if (r.ok) return { ok: true, texto: '✅ ' + nombre + ': ' + L('ya funciona.', 'works now.') };
  if (r.mensaje) return { ok: false, texto: nombre + ': ' + r.mensaje };
  if (r.despues === 14 || r.antes === 14) return { ok: false, texto: nombre + ': ' + L('reinicia el PC para terminar de arreglarlo.', 'restart the PC to finish fixing it.') };
  if (r.critico) return { ok: false, texto: nombre + ': ' + L('por seguridad, este tipo de pieza no se reinstala sola. Instala su driver desde Windows Update (abajo) o desde la web de la marca.', 'for safety, this kind of part is not reinstalled automatically. Install its driver from Windows Update (below) or the brand website.') };
  return { ok: false, texto: nombre + ': ' + L('no se arregló solo. Reinicia el PC; si sigue, desconéctalo y vuelve a conectarlo o instala su driver desde la web de la marca.', 'it did not fix itself. Restart the PC; if it persists, unplug and replug it or install its driver from the brand website.') };
}

// Antes de instalar un driver de tarjeta gráfica: la pantalla parpadea y suele pedir reiniciar. Se avisa una vez.
function avisoGrafica(ids) {
  const lista = (S.updates?.windows || []).filter((u) => u.tipo === 'driver' && (!ids || ids.includes(u.id)));
  if (lista.some(u=>/monitor/i.test(u.driver?.clase||'')&&!u.driver?.dispositivo)){alert(L('No se pudo verificar el monitor. Comprueba el modelo en Pantallas antes de instalar.','Monitor not verified. Check Display settings before installing.'));return false}
  const grafica = lista.find((u) => /^display$/i.test(u.driver?.clase || '') || /display|graphics|radeon|nvidia|geforce|intel.*(uhd|iris|hd graphics)/i.test(u.titulo));
  if (!grafica) return true;
  return confirm(L(`Vas a instalar un driver de la tarjeta gráfica:\n${grafica.titulo}\n\nDurante la instalación la pantalla se pondrá negra o parpadeará unos segundos (es normal) y probablemente te pida reiniciar el PC. Guarda lo que estés haciendo antes de seguir.\n\n¿Continuar?`, `You are about to install a graphics card driver:\n${grafica.titulo}\n\nDuring the install the screen will go black or flicker for a few seconds (this is normal) and it will probably ask you to restart. Save your work before continuing.\n\nContinue?`));
}

// Cuando RetroLimpia te necesita (p. ej. la ventana propia de un desinstalador): sonido corto + aviso de Windows
function avisarAtencion(nombre) {
  rl.atencion(L(`${nombre} necesita que sigas los pasos en su ventana`, `${nombre} needs you to follow the steps in its window`));
  if (S.settings.sonidoAvisos === false) return;
  try {
    const ac = new AudioContext();
    [[880, 0], [1320, 0.18]].forEach(([f, t]) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = f; o.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(0.0001, ac.currentTime + t); g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + t + 0.16);
      o.start(ac.currentTime + t); o.stop(ac.currentTime + t + 0.18);
    });
    setTimeout(() => ac.close().catch(() => {}), 800);
  } catch { /* sin audio: no pasa nada */ }
}
