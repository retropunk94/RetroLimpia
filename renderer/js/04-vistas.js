'use strict';
// ============================================================ Vistas
const ICONS = {
  segunda: '<path d="M12 2c3.5 2.2 5 5.6 5 9.4L14.6 16H9.4L7 11.4C7 7.6 8.5 4.2 12 2z"/><circle cx="12" cy="9" r="1.8"/><path d="M9.4 16L7 20l3.2-1.2M14.6 16l2.4 4-3.2-1.2M12 18v4"/>',
  formateo: '<path d="M12 3l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 8.3l5-.7z"/>',
  juego: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3"/><circle cx="16" cy="11.5" r="1"/><circle cx="18" cy="13.5" r="1"/>',
  privacidad: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  inicio: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  programas: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 17.5h7M17.5 14v7"/>',
  limpieza: '<path d="M14 3l7 7M4 20l7-7M9.5 8.5l6 6-2.5 5.5-9-9z"/><path d="M5 4v3M3.5 5.5h3"/>',
  arranque: '<path d="M12 3v8"/><path d="M6.3 6.3a8 8 0 1 0 11.4 0"/>',
  hardware: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx=".5"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  drivers: '<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/>',
  actualizaciones: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>',
  deshacer: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  procesos: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'
};
const NAV = [
  ['inicio', 'Revisar mi PC', 'Check my PC'],
  ['segunda', 'Segunda vida', 'Second life'],
  ['programas', 'Programas y bloatware', 'Programs & bloatware'],
  ['limpieza', 'Limpieza', 'Cleanup'],
  ['arranque', 'Arranque de Windows', 'Windows startup'],
  ['privacidad', 'Privacidad', 'Privacy'],
  ['juego', 'Modo Juego', 'Game Mode'],
  ['formateo', 'Acabo de formatear', 'Fresh install'],
  'sep',
  ['hardware', 'Hardware y salud', 'Hardware & health'],
  ['drivers', 'Drivers', 'Drivers'],
  ['actualizaciones', 'Actualizaciones', 'Updates'],
  ['procesos', 'Procesos (avanzado)', 'Processes (advanced)'],
  'sep',
  ['deshacer', 'Deshacer y cuarentena', 'Undo & quarantine'],
  ['ajustes', 'Ajustes', 'Settings']
];

function navCount(id) {
  if (id === 'programas' && S.programs) { const n = allPrograms().filter((p) => p.cls.color === 'verde').length; return n ? [n, ''] : null; }
  if (id === 'limpieza' && S.junk) { const t = S.junk.categorias.reduce((a, c) => a + c.tamano, 0); return t > 0 ? [fmtBytes(t), ''] : null; }
  if (id === 'drivers' && S.drivers) { const n = S.drivers.problemas.filter((p) => p.codigo !== 45).length; return n ? [n, 'alerta'] : null; }
  if (id === 'actualizaciones' && S.updates) { const n = S.updates.windows.length + S.updates.apps.length; return n ? [n, ''] : null; }
  if (id === 'hardware' && S.hardware) { const n = hardwareAdvice(S.hardware).filter((a) => a.nivel === 'importante').length; return n ? [n, 'alerta'] : null; }
  return null;
}
function renderNav() {
  $('#nav').innerHTML = (window.six?.navigation() || NAV).map((n) => {
    if (n === 'sep') return '<div class="nav-sep"></div>';
    const [id, es, en] = n; const c = navCount(id);
    return `<button class="nav-item ${S.view === id ? 'active' : ''}" data-nav="${id}"><svg viewBox="0 0 24 24">${ICONS[id]}</svg><span>${L(es, en)}</span>${c ? `<span class="count ${c[1]}">${esc(c[0])}</span>` : ''}</button>`;
  }).join('') + `<div class="nav-foot">${window.rlSupport.methods(S.info).length ? `<div class="donate"><div class="d-title"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.1 5.2 3 1.6-1.9 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z"/></svg>${L('Tu donación lo mantiene vivo', 'Your donation keeps it alive')}</div>
    <p>${L('No hay empresa detrás: hay una persona que le dedica sus noches. Si te ayudó, donar, por poco que sea, lo mantiene vivo para todos.', 'No company behind it: one person giving it their nights. If it helped you, donating, however little, keeps it alive for everyone.')}</p>
    <button class="donate-btn big-donate" data-act="donateAsk">${L('♥ Donar', '♥ Donate')}</button><div class="d-note">${L('Cada donación cuenta 💜', 'Every donation counts 💜')}</div></div>` : ''}<div class="side-row">${S.info.reportes ? `<button class="side-mini" data-act="reportOpen" title="${L('Envíanos lo que pasó, con captura y registro técnico', 'Send us what happened, with screenshot and technical log')}">🐞 <span>${L('Reportar un problema', 'Report a problem')}</span></button>` : ''}${/^https:\/\//.test(S.info.discord || '') ? `<button class="side-mini discord" data-open="${S.info.discord}" title="${L('Únete a la comunidad en Discord', 'Join the community on Discord')}">${DISCORD_ICON}<span>${L('Únete al Discord', 'Join our Discord')}</span></button>` : ''}</div>${repoUrl() ? `<button class="gh-btn" data-open="${repoUrl()}" title="${L('Revisar el código abierto en GitHub', 'Review the open source code on GitHub')}">${GH_ICON}<span>${L('Ver el código en GitHub', 'View code on GitHub')}</span></button>` : ''}<div class="trust">${L('Sin telemetría · Código abierto', 'No telemetry · Open source')}</div>${L('Revisa los cambios antes de confirmar.', 'Review changes before confirming.')}</div>`;
}

function head(title, desc, right = '') {
  return `<div class="view-head"><div><h1>${title}</h1><p>${desc}</p></div><div>${right}</div></div><!--guia-->`;
}
function banners() {
  let h = '';
  if (S.info.demo) h += `<div class="banner info"><div class="grow"><b>${L('Modo demostración', 'Demo mode')}</b> · ${L('Los datos son de ejemplo y no se cambia nada en este equipo.', 'Sample data; nothing on this computer is changed.')}</div></div>`;
  if (S.info.faltan && S.info.faltan.length) h += `<div class="banner warn"><div class="grow"><b>🛡️ ${L('Tu antivirus bloqueó parte de RetroLimpia', 'Your antivirus blocked part of RetroLimpia')}</b> · ${L('Faltan archivos: ', 'Missing files: ')}${esc(S.info.faltan.join(', '))}. ${L('Es un falso aviso: añade la carpeta de RetroLimpia a las excepciones del antivirus (o restaura los archivos de su cuarentena) y vuelve a instalarlo desde la web. Lo demás sigue funcionando.', 'It is a false alarm: add the RetroLimpia folder to your antivirus exclusions (or restore the files from its quarantine) and reinstall it from the website. Everything else keeps working.')}</div></div>`;
  if (!S.info.esAdmin && (!window.six || ['programas','drivers','actualizaciones','arranque','privacidad','segunda'].includes(S.view))) h += `<div class="banner warn"><div class="grow"><b>${L('Abre RetroLimpia como administrador', 'Run RetroLimpia as administrator')}</b> · ${L('Sin permisos de administrador no puede desinstalar ni actualizar drivers. Pulsa el botón y Windows te preguntará si das permiso (o haz clic derecho en su icono y elige "Ejecutar como administrador").', 'Without admin rights it cannot uninstall or update drivers. Press the button and Windows will ask for permission (or right-click its icon and choose "Run as administrator").')}</div>${rl.admin ? `<button class="btn small primary" data-act="rlAdmin">🛡️ ${L('Reabrir como administrador', 'Reopen as administrator')}</button>` : ''}</div>`;
  if (S.view !== 'juego' && ((S.juego && S.juego.activo) || (!S.juego && S.info.juegoActivo))) h += `<div class="banner info"><div class="grow">🕶️ <b>${L('El Modo Juego está activo', 'Game Mode is on')}</b> · ${L('Cuando termines de jugar, restaura el PC para que todo vuelva a como estaba.', 'When you finish playing, restore your PC so everything goes back to normal.')}</div><button class="btn small" data-nav="juego">${L('Ir a Modo Juego', 'Go to Game Mode')}</button></div>`;
  if (S.needsReboot) h += `<div class="banner warn"><div class="grow"><b>${L('Reinicia el PC cuando puedas', 'Restart your PC when you can')}</b> · ${L('Algunas actualizaciones o desinstalaciones terminan al reiniciar.', 'Some updates or uninstalls finish after a restart.')}</div></div>`;
  if (S.refreshing && S.refreshing.has(VIEW_REFRESH[S.view])) h += `<div class="banner info"><div class="grow">🔄 <b>${L('Actualizando esta pestaña', 'Refreshing this tab')}</b> · ${L('Leyendo de nuevo lo que cambió tras la última acción...', 'Re-reading what changed after the last action...')}</div></div>`;
  if (S.info.cierreRaro && !S.crashSeen && S.info.reportes) h += `<div class="banner warn"><div class="grow"><b>${L('La última vez RetroLimpia se cerró de forma inesperada', 'Last time RetroLimpia closed unexpectedly')}</b> · ${L('¿Nos cuentas qué estabas haciendo? Nos ayuda a arreglarlo en la próxima versión.', 'Tell us what you were doing? It helps us fix it in the next version.')}</div><button class="btn small" data-act="reportOpen">🐞 ${L('Reportar', 'Report')}</button><button class="btn small ghost" data-act="crashSeen">${L('Ahora no', 'Not now')}</button></div>`;
  const up = S.upd || {};
  if (up.estado === 'lista') h += updBannerHTML();
  else if (up.estado === 'descargando') h += `<div class="banner info"><div class="grow"><b>${L('Descargando RetroLimpia ' + esc(up.version || ''), 'Downloading RetroLimpia ' + esc(up.version || ''))}</b> · ${up.pct || 0}% · ${L('puedes seguir usándolo mientras tanto', 'you can keep using it meanwhile')}</div></div>`;
  else if (S.appUpdate?.disponible && S.appUpdate.modo === 'manual') h += `<div class="banner good"><div class="grow"><b>${L('Hay una versión nueva de RetroLimpia', 'A new RetroLimpia version is available')} (${esc(S.appUpdate.version)})</b> · ${L('Descárgala e instálala encima.', 'Download it and install it over this one.')}</div><button class="btn small" data-open="${esc(S.appUpdate.url)}">${L('Descargar', 'Download')}</button></div>`;
  return h;
}

function viewInicio() {
  const sc = S.scan;
  const score = sc.score;
  const C = 2 * Math.PI * 80;
  const ring = `<div class="ring"><svg viewBox="0 0 190 190"><defs><linearGradient id="ringGrad" x1="0" x2="1"><stop offset="0" stop-color="#ff3d9a"/><stop offset=".5" stop-color="#b14dff"/><stop offset="1" stop-color="#2de2e6"/></linearGradient></defs>
    <circle class="track" cx="95" cy="95" r="80" fill="none" stroke-width="14"/>
    <circle class="bar" cx="95" cy="95" r="80" fill="none" stroke-width="14" stroke-dasharray="${C}" stroke-dashoffset="${score == null ? C : C * (1 - score / 100)}"/></svg>
    <div class="val"><div><div class="num">${score == null ? '—' : score}</div><div class="lbl">${score == null ? L('Salud del PC', 'PC health') : scoreLabel(score)}</div></div></div></div>`;

  let body = '';
  if (sc.state === 'idle') {
    body = window.six?.dashboard() || `<div class="hero"><div class="hero-text">
      <h1>${L('Deja tu PC como nuevo', 'Make your PC feel new again')}</h1>
      <p>${L('Pulsa el botón y RetroLimpia revisa todo: programas basura, archivos inútiles, drivers, actualizaciones y la salud de tus discos. No cambia nada hasta que tú lo confirmes.', 'Press the button and RetroLimpia checks everything: bloatware, junk files, drivers, updates and disk health. Nothing changes until you confirm.')}</p>
      <button class="btn primary big" data-act="scan" ${S.busy ? 'disabled' : ''}>${L('Revisar mi PC', 'Check my PC')}</button>
      <div class="note">${L('Tarda de 1 a 4 minutos.', 'Takes 1 to 4 minutes.')}</div></div>${ring}</div>`;
  } else if (sc.state === 'running') {
    body = `<div class="hero"><div class="hero-text"><h1>${L('Revisando tu PC...', 'Checking your PC...')}</h1><p>${L('Puedes seguir usando el PC mientras tanto.', 'You can keep using your PC meanwhile.')}</p></div>${ring}</div>
      ${progressHTML()}
      <div class="stepper">${SCAN_STEPS.map(([id, , , es, en]) => `<div class="step ${sc.steps[id] || ''}"><span class="dot"></span>${L(es, en)}<span class="extra">${sc.steps[id] === 'err' ? L('No se pudo leer', 'Could not read') : sc.steps[id] === 'ok' ? L('Listo', 'Done') : ''}</span></div>`).join('')}</div>`;
  } else {
    const fx = S.fix;
    if (fx) {
      body = `<div class="hero"><div class="hero-text"><h1>${fx.done ? (fx.cancelado ? L('Detenido', 'Stopped') : L('¡Listo!', 'Done!')) : L('Arreglando tu PC...', 'Fixing your PC...')}</h1><p>${fx.done ? (fx.cancelado ? L('Se detuvo al terminar el paso que estaba en marcha. Lo que se llegó a hacer está en la cuarentena por si quieres deshacerlo.', 'Stopped after the step in progress. Anything already done is in quarantine in case you want to undo it.') : L('Todo lo que se quitó está en la cuarentena unos días por si quieres deshacerlo.', 'Everything removed stays in quarantine for a few days in case you want to undo it.')) : L('No apagues el PC. Esto puede tardar varios minutos si hay actualizaciones.', "Don't turn off your PC. This may take several minutes if there are updates.")}</p>
        ${fx.done ? `<button class="btn" data-act="closeFix">${L('Ver el resumen', 'See summary')}</button> <button class="btn ghost" data-act="report">${L('Guardar informe', 'Save report')}</button>` : ''}</div>${ring}</div>
        ${fx.done ? '' : progressHTML()}
        ${fx.done ? apoyoHTML() : ''}
        <div class="stepper">${fx.steps.map((s) => `<div class="step ${s.state === 'wait' ? '' : s.state}"><span class="dot"></span>${esc(s.titulo)}<span class="extra">${esc(s.extra)}</span></div>`).join('')}</div>`;
    } else {
      const fs = sc.findings;
      const chosen = fs.filter((f) => f.elegido && f.accion).length;
      body = `<div class="hero"><div class="hero-text">
        <h1>${fs.length ? L(`Encontramos ${fs.length} cosa(s) para mejorar`, `We found ${fs.length} thing(s) to improve`) : L('¡Tu PC está en muy buen estado!', 'Your PC is in great shape!')}</h1>
        <p>${fs.length ? L('Ya marcamos lo recomendado. Revísalo si quieres, o pulsa "Arreglar todo".', "We've already ticked what we recommend. Review it if you like, or press \"Fix all\".") : L('No hay nada importante que arreglar ahora mismo.', 'Nothing important to fix right now.')}</p>
        <button class="btn ghost" data-act="scan" ${S.busy ? 'disabled' : ''}>${L('Volver a revisar', 'Check again')}</button> <button class="btn ghost" data-act="report">${L('Guardar informe', 'Save report')}</button></div>${ring}</div>
        ${Object.keys(sc.errors || {}).length ? `<div class="banner warn" style="margin-top:16px"><div class="grow"><b>${L('Algunas partes no se pudieron revisar', 'Some parts could not be checked')}</b> · ${SCAN_STEPS.filter(([id]) => sc.errors[id]).map(([, , , es, en]) => L(es, en)).join(', ')}. ${L('El resto del análisis es válido.', 'The rest of the check is valid.')}</div></div>` : ''}
        ${fs.length ? `<h2>${L('Lo que encontramos', 'What we found')}</h2>` : ''}
        ${fs.map((f) => `<div class="finding ${f.nivel}">
          ${f.accion ? `<input type="checkbox" class="check" data-finding="${f.id}" ${f.elegido ? 'checked' : ''}>` : '<span style="width:20px"></span>'}
          <div class="txt"><div class="t">${esc(f.titulo)}</div>${window.six?.risk(f.accion) || ""}${f.detalle ? `<div class="d">${esc(f.detalle)}</div>` : ''}</div>
          <span class="badge ${f.nivel === 'importante' ? 'rojo' : f.nivel === 'recomendado' ? 'amarillo' : 'gris'}">${f.nivel === 'importante' ? L('Importante', 'Important') : f.nivel === 'recomendado' ? L('Recomendado', 'Recommended') : L('Opcional', 'Optional')}</span>
          <button class="btn small ghost" data-nav="${f.ir || ({ junk: 'limpieza', bloat: 'programas', startup: 'arranque', wu: 'actualizaciones', apps: 'actualizaciones' })[f.accion] || 'inicio'}">${L('Ver', 'View')}</button></div>`).join('')}
        ${chosen ? `<div class="actionbar"><div class="info">${L(`<b>${chosen}</b> mejora(s) seleccionadas. Antes crearemos un punto de restauración.`, `<b>${chosen}</b> improvement(s) selected. A restore point is created first.`)}</div>
          <button class="btn" data-nav="programas">${L('Elegir yo qué arreglar', 'Let me choose')}</button>
          <button class="btn primary" data-act="fixAll" ${S.busy ? 'disabled' : ''}>${L('Arreglar todo', 'Fix all')}</button></div>` : ''}`;
    }
  }
  const extras = sc.state !== 'running' && !S.fix ? `<div class="extras-inicio">${historialHTML()}${ganadoHTML()}</div>` : '';
  return `<div class="view">${banners()}${body}${extras}</div>`;
}

function residuesReviewHTML() {
  if (!S.pendingResidues?.length) return '';
  return `<div class="card" style="margin-bottom:18px;border-color:var(--amarillo)"><h3>${L('Revisa estos posibles restos', 'Review these possible leftovers')}</h3>
    <p class="meta">${L('No estamos 100% seguros de que sean del programa que quitaste. Marca solo lo que reconozcas. Irá a la cuarentena, no se borra todavía.', "We're not 100% sure they belong to the program you removed. Only tick what you recognise. It goes to quarantine, nothing is deleted yet.")}</p>
    ${S.pendingResidues.map((g, gi) => `<div style="margin-top:12px"><b>${esc(g.programa)}</b><div class="list" style="margin-top:6px">${g.restos.map((r, ri) => `<div class="row"><input type="checkbox" class="check" data-res="${gi}:${ri}" ${r.elegido ? 'checked' : ''}><div class="grow"><div class="name">${rutaBonita(r)}</div><div class="sub">${{ registro: L('Entrada del registro', 'Registry entry'), valor: L('Valor del registro', 'Registry value'), tarea: L('Tarea programada', 'Scheduled task'), carpeta: L('Carpeta', 'Folder') }[r.tipo] || L('Archivo', 'File')} · ${r.confianza === 'alta' ? L('casi seguro', 'very likely') : L('posible', 'possible')}</div></div><div class="size">${r.tamano ? fmtBytes(r.tamano) : ''}</div></div>`).join('')}</div></div>`).join('')}
    <div style="margin-top:14px;display:flex;gap:10px"><button class="btn primary" data-act="moveResidues">${L('Mover lo marcado a la cuarentena', 'Move ticked items to quarantine')}</button><button class="btn ghost" data-act="skipResidues">${L('Dejarlo como está', 'Leave it')}</button></div></div>`;
}

// Impacto en el sistema: lo que un programa hace aunque no lo estés usando
function programImpact(p) {
  const why = [];
  let pts = 0;
  const loc = String(p.carpeta || '').replace(/"/g, '').toLowerCase().replace(/\\$/, '');
  const arranca = (S.startup?.elementos || []).some((i) => i.activo && ((loc.length > 6 && String(i.comando).toLowerCase().includes(loc)) || (p.tipo === 'win32' && i.nombre.length > 3 && p.nombre.toLowerCase().startsWith(i.nombre.toLowerCase()))));
  if (arranca) { pts += 2; why.push(L('arranca con Windows', 'starts with Windows')); }
  if (p.serviciosAuto > 0) { pts += 2; why.push(L(`${p.serviciosAuto} servicio(s) siempre activos`, `${p.serviciosAuto} always-on service(s)`)); }
  else if (p.servicios > 0) { pts += 1; why.push(L(`${p.servicios} servicio(s)`, `${p.servicios} service(s)`)); }
  if (p.ram > 300 * 1024 ** 2) { pts += 2; why.push(L(`usa ${fmtBytes(p.ram)} de RAM ahora`, `using ${fmtBytes(p.ram)} RAM now`)); }
  else if (p.ram > 60 * 1024 ** 2) { pts += 1; why.push(L(`usa ${fmtBytes(p.ram)} de RAM ahora`, `using ${fmtBytes(p.ram)} RAM now`)); }
  const nivel = pts >= 4 ? 'alto' : pts >= 2 ? 'medio' : 'bajo';
  return { nivel, pts, why };
}
const IMPACT = { alto: ['rojo', 'Impacto alto', 'High impact'], medio: ['amarillo', 'Impacto medio', 'Medium impact'], bajo: ['verde', 'Impacto bajo', 'Low impact'] };

function viewProgramas() {
  if (!S.programs) return loadingView(L('Programas y bloatware', 'Programs & bloatware'), async () => { await loadPrograms(); if (!S.startup) await loadStartup().catch(() => {}); });
  const all = allPrograms().map((p) => ({ ...p, imp: programImpact(p) }));
  const q = S.search.toLowerCase();
  const filt = all.filter((p) => {
    if (q && !(p.cls.nombre + ' ' + p.editor + ' ' + p.nombre).toLowerCase().includes(q)) return false;
    switch (S.progFilter) {
      case 'verde': return p.cls.color === 'verde';
      case 'amarillo': return p.cls.color === 'amarillo';
      case 'store': return p.tipo === 'appx';
      case 'clasicos': return p.tipo === 'win32';
      case 'impacto': return p.imp.nivel !== 'bajo';
      default: return S.settings.modoExperto || p.tipo === 'win32' || p.cls.color;
    }
  });
  const rank = { verde: 0, amarillo: 1, null: 2, rojo: 3 };
  const sorts = {
    rec: (a, b) => (rank[a.cls.color] - rank[b.cls.color]) || a.cls.nombre.localeCompare(b.cls.nombre),
    peso: (a, b) => (b.tamano || 0) - (a.tamano || 0),
    impacto: (a, b) => (b.imp.pts - a.imp.pts) || (b.ram || 0) - (a.ram || 0),
    nombre: (a, b) => a.cls.nombre.localeCompare(b.cls.nombre)
  };
  S.progSort = S.progSort || 'rec';
  filt.sort(sorts[S.progSort]);
  const maxSize = Math.max(1, ...filt.map((p) => p.tamano || 0));
  const totalSize = all.reduce((a, p) => a + (p.tamano || 0), 0);
  const nAlto = all.filter((p) => p.imp.nivel === 'alto').length;
  const selList = all.filter((p) => S.sel.has(p.id));
  const selSize = selList.reduce((a, p) => a + (p.tamano || 0), 0);
  const chips = [['todos', 'Todos', 'All'], ['verde', 'Seguro quitar', 'Safe to remove'], ['amarillo', 'Opcionales', 'Optional'], ['impacto', 'Con impacto', 'With impact'], ['clasicos', 'Programas', 'Programs'], ['store', 'Store', 'Store']];
  const sortOpts = [['rec', 'Recomendado', 'Recommended'], ['peso', 'Más pesados', 'Largest'], ['impacto', 'Mayor impacto', 'Highest impact'], ['nombre', 'Nombre (A-Z)', 'Name (A-Z)']];
  const nVerde = all.filter((p) => p.cls.color === 'verde').length;
  return `<div class="view">${banners()}${head(L('Programas y bloatware', 'Programs & bloatware'), L(`${all.length} programas ocupan <b>${fmtBytes(totalSize)}</b>${nAlto ? ` · <b>${nAlto}</b> con impacto alto en el sistema` : ''}. Desinstala sin ventanas y sin dejar restos.`, `${all.length} programs take up <b>${fmtBytes(totalSize)}</b>${nAlto ? ` · <b>${nAlto}</b> with high system impact` : ''}. Uninstall without pop-ups or leftovers.`), `<button class="btn ghost" data-act="refreshProgs" title="${L('Vuelve a leer los programas instalados', 'Re-read installed programs')}">⟳ ${L('Actualizar lista', 'Refresh list')}</button>` + (nVerde ? ` <button class="btn" data-act="selVerde">${L(`Marcar los ${nVerde} recomendados`, `Tick the ${nVerde} recommended`)}</button>` : ''))}
    ${progressHTML()}${residuesReviewHTML()}
    <div class="toolbar"><input class="search" id="search" placeholder="${L('Buscar un programa...', 'Search a program...')}" value="${esc(S.search)}">
      <label class="sortsel">${L('Ordenar:', 'Sort:')} <select data-sort>${sortOpts.map(([id, es, en]) => `<option value="${id}" ${S.progSort === id ? 'selected' : ''}>${L(es, en)}</option>`).join('')}</select></label></div>
    <div class="toolbar">${chips.map(([id, es, en]) => `<button class="chip ${S.progFilter === id ? 'on' : ''}" data-filter="${id}">${L(es, en)}</button>`).join('')}</div>
    <div class="list">${filt.length ? filt.map((p) => {
      const blocked = p.cls.color === 'rojo' && !S.settings.modoExperto;
      const [ic, ies, ien] = IMPACT[p.imp.nivel];
      return `<label class="row ${blocked ? 'disabled' : ''}"><input type="checkbox" class="check" data-sel="${esc(p.id)}" ${S.sel.has(p.id) ? 'checked' : ''} ${blocked ? 'disabled' : ''}>
        <div class="grow"><div class="name">${esc(p.cls.nombre)}${p.tipo === 'appx' ? ' <span class="badge gris">Store</span>' : ''}</div><div class="sub">${esc(p.cls.nota || [p.editor, p.version].filter(Boolean).join(' · '))}</div>
        ${p.imp.why.length ? `<div class="why-line">${esc(p.imp.why.join(' · '))}</div>` : ''}
        ${S.settings.modoExperto ? `<div class="tech">${esc(p.tipo === 'appx' ? p.paquete : (p.desinstalarSilencioso || p.desinstalar))}</div>` : ''}</div>
        ${p.cls.color ? `<span class="badge ${p.cls.color}">${L(...COLOR_TXT[p.cls.color])}</span>` : ''}
        <span class="badge ${ic}" title="${esc(p.imp.why.join(', ') || L('No hace nada mientras no lo usas', 'Does nothing while not in use'))}">${L(ies, ien)}</span>
        <div class="weight"><b>${p.tamano ? fmtBytes(p.tamano) : '—'}</b><i style="width:${p.tamano ? Math.max(3, Math.round(100 * p.tamano / maxSize)) : 0}%"></i></div></label>`;
    }).join('') : `<div class="empty">${L('No hay programas que coincidan.', 'No matching programs.')}</div>`}</div>
    ${S.sel.size ? `<div class="actionbar"><div class="info">${L(`<b>${S.sel.size}</b> seleccionado(s)`, `<b>${S.sel.size}</b> selected`)}${selSize ? ' · ' + L('liberarás ', 'frees ') + '<b>' + fmtBytes(selSize) + '</b>' : ''}. ${L('Se buscarán sus restos al terminar.', 'Leftovers will be searched afterwards.')}</div>
      <button class="btn ghost" data-act="selNone">${L('Quitar selección', 'Clear')}</button>
      <button class="btn primary" data-act="uninstallSel" ${S.busy ? 'disabled' : ''}>${L('Desinstalar', 'Uninstall')} (${S.sel.size})</button></div>` : ''}</div>`;
}

function cleanPending() {
  const last = arr(S.cleanReport?.categorias);
  return S.junk.categorias.filter(c => c.tamano > 0 && last.some(r => r.id === c.id &&
    Object.keys(r.motivos || {}).length && c.id !== 'papelera')).map(c => c.id);
}
function cleanSummary() {
  const result = S.cleanReport;
  if (!result || S.busy) return '';
  const names = {
    busy:L('En uso','In use'), readonly:L('Solo lectura','Read-only'),
    access:L('Acceso denegado','Access denied'), link:L('Enlace protegido','Protected link'),
    gone:L('Ya no existe','Already gone'), other:L('Windows no completó la operación','Windows could not complete the operation')
  };
  const hints = {
    navegadores:L('Cierra Chrome, Edge, Brave o Firefox.', 'Close Chrome, Edge, Brave or Firefox.'),
    shaders:L('El driver de la gráfica usa parte de esta caché aunque no estés jugando: se suelta al reiniciar. Tras limpiarla, Windows la vuelve a crear poco a poco.', 'The graphics driver uses part of this cache even when you are not playing: it is released after a restart. After cleaning, Windows rebuilds it bit by bit.'),
    temp_usuario:L('Lo que queda lo está usando un programa abierto ahora mismo. Es normal.', 'What is left is being used by an open program right now. This is normal.'),
    temp_windows:L('Lo que queda lo está usando Windows ahora mismo. Es normal.', 'What is left is being used by Windows right now. This is normal.'),
    launchers:L('Cierra Steam, Battle.net y Discord.', 'Close Steam, Battle.net and Discord.')
  };
  const lines = arr(result.categorias).map(r => {
    const bytes = S.junk.categorias.find(c => c.id === r.id)?.tamano;
    const reasons = Object.entries(r.motivos || {}).map(([k,n]) => (names[k] || names.other)+' × '+n);
    const title = JUNK[r.id];
    return `<p><b>${esc(title ? L(title[0],title[1]) : r.id)}</b> · ${fmtBytes(r.liberado)} ${L('liberados','freed')} · ${bytes == null ? '—' : fmtBytes(bytes)} ${L('ahora','now')}
    <br>${esc(reasons.join(' · '))} ${bytes ? hints[r.id] || (r.motivos?.busy ? L('Cierra las aplicaciones que usan estos archivos.', 'Close apps using these files.') : '') : ''}${r.motivos?.access && !S.info.esAdmin ? ' ' + L('Parte de esto solo se puede borrar abriendo RetroLimpia como administrador.', 'Part of this can only be deleted by running RetroLimpia as administrator.') + (rl.admin ? ` <button class="link" data-act="rlAdmin">${L('Reabrir como administrador', 'Reopen as administrator')}</button>` : '') : ''}</p>`;
  });
  return `<section class="card" role="status"><h3>${L('Espacio liberado','Freed space')} · ${fmtBytes(result.liberado)}</h3>
    ${lines.join('')}<p class="meta">💡 ${L('Es normal que quede algo: son archivos que Windows o un programa abierto están usando en este momento, y algunos se crean de nuevo al instante. No es un fallo. Si quieres llegar más lejos, cierra los programas (o reinicia) y vuelve a limpiar.', 'It is normal for some to remain: they are files Windows or an open program is using right now, and some are recreated instantly. It is not a bug. To go further, close programs (or restart) and clean again.')}</p>
    ${cleanPending().length ? `<button class="btn ghost" data-act="retryCleanup">${L('Reintentar categorías con omisiones', 'Retry skipped categories')}</button>` : ''}</section>`;
}

function viewLimpieza() {
  if (!S.junk) return loadingView(L('Limpieza', 'Cleanup'), loadJunk);
  const cats = S.junk.categorias;
  const total = cats.filter((c) => S.junkSel.has(c.id)).reduce((a, c) => a + c.tamano, 0);
  return `<div class="view">${banners()}${head(L('Limpieza', 'Cleanup'), L('Borra archivos que no sirven para nada. Nunca toca tus documentos, fotos, contraseñas ni historial.', 'Deletes useless files. Never touches your documents, photos, passwords or history.'), `<button class="btn ghost" data-act="reloadJunk">${L('Volver a medir', 'Measure again')}</button>`)}
    ${cleanSummary()}${progressHTML()}${apoyoHTML()}
    <div class="list">${cats.map((c) => { const [es, en, des, den] = JUNK[c.id] || [c.id, c.id, '', '']; return `<label class="row ${c.tamano ? '' : 'disabled'}"><input type="checkbox" class="check" data-junk="${c.id}" ${S.junkSel.has(c.id) ? 'checked' : ''} ${c.tamano ? '' : 'disabled'}>
      <div class="grow"><div class="name">${L(es, en)}</div><div class="note">${L(des, den)}</div></div>
      <span class="badge ${c.color}">${c.color === 'verde' ? L('Seguro', 'Safe') : L('Revisa antes', 'Check first')}</span><div class="size">${fmtBytes(c.tamano)}</div></label>`; }).join('')}</div>
    <div class="actionbar"><div class="info">${L('Seleccionado:', 'Selected:')} <b>${fmtBytes(total)}</b></div>
      <button class="btn primary" data-act="clean" ${!total || S.busy ? 'disabled' : ''}>${L('Liberar ', 'Free ')}${fmtBytes(total)}</button></div>
    ${restosCardHTML()}</div>`;
}

// Nombres de arranque que solo entiende un técnico → nombre que reconoce cualquiera
const NOMBRES_ARRANQUE = [
  [/MicrosoftEdgeAutoLaunch/i, 'Microsoft Edge (precarga)'], [/^RtkAud|Realtek.*Audio|RtHDVCpl/i, 'Audio Realtek'],
  [/SecurityHealth/i, 'Seguridad de Windows'], [/squirrel\.Teams|^Teams$|MSTeams/i, 'Microsoft Teams'],
  [/EpicGamesLauncher/i, 'Epic Games'], [/^Steam$/i, 'Steam'], [/OneDrive/i, 'OneDrive'], [/GoogleDriveFS/i, 'Google Drive'],
  [/EADM|EA ?Desktop|EADesktop/i, 'EA app'], [/UbisoftConnect|Uplay/i, 'Ubisoft Connect'], [/Battle\.net/i, 'Battle.net'],
  [/CiscoMeetingDaemon|CiscoSpark/i, 'Webex'], [/AdobeGCInvoker|AdobeAAMUpdater|CCXProcess/i, 'Adobe (actualizador)'],
  [/NvBackend|NVIDIA GeForce Experience/i, 'NVIDIA (ayudante)'], [/iTunesHelper/i, 'iTunes (ayudante)'], [/Discord/i, 'Discord'], [/Spotify/i, 'Spotify'],
];
const nombreArranque = (n) => { const k = NOMBRES_ARRANQUE.find(([re]) => re.test(n || '')); return k ? k[1] + (S.settings.modoExperto && k[1] !== n ? ` (${n})` : '') : n; };
function viewArranque() {
  if (!S.startup) return loadingView(L('Arranque de Windows', 'Windows startup'), loadStartup);
  const items = S.startup.elementos.map((i) => ({ ...i, c: classifyStartup(i) }));
  // Orden elegible: activados primero (por defecto), por recomendación o por nombre
  const rank = { desactivar: 0, opcional: 1, desconocido: 2, mantener: 3 };
  const orden = S.settings.arranqueOrden || 'activos';
  const porNombre = (a, b) => a.nombre.localeCompare(b.nombre);
  const porRec = (a, b) => rank[a.c.rec] - rank[b.c.rec];
  items.sort(orden === 'nombre' ? porNombre : orden === 'rec' ? (a, b) => porRec(a, b) || porNombre(a, b) : (a, b) => (b.activo - a.activo) || porRec(a, b) || porNombre(a, b));
  const ordenes = [['activos', 'Activados primero', 'Enabled first'], ['rec', 'Recomendación', 'Recommendation'], ['nombre', 'Nombre (A-Z)', 'Name (A-Z)']];
  const pend = items.filter((i) => i.activo && i.c.rec === 'desactivar').length;
  const active = items.filter((i) => i.activo).length;
  return `<div class="view">${banners()}${head(L('Arranque de Windows', 'Windows startup'), L(`${active} programa(s) se abren solos al encender el PC. Menos programas = Windows arranca más rápido. Desactivar no borra nada.`, `${active} program(s) open by themselves at boot. Fewer programs = faster startup. Disabling deletes nothing.`))}
    ${progressHTML()}
    <div class="toolbar"><span class="meta">${L('Ordenar:', 'Sort:')}</span>${ordenes.map(([id, es, en]) => `<button class="chip ${orden === id ? 'on' : ''}" data-act="arranqueOrden" data-orden="${id}">${L(es, en)}</button>`).join('')}</div>
    <div class="list">${items.length ? items.map((i) => `<div class="row"><div class="grow"><div class="name">${esc(nombreArranque(i.nombre))}</div><div class="sub">${esc(i.c.nota)}</div>${S.settings.modoExperto ? `<div class="tech">${esc(i.comando)}</div>` : ''}</div>
      <span class="badge ${REC[i.c.rec].c}">${L(REC[i.c.rec].es, REC[i.c.rec].en)}</span>
      <label class="switch" title="${i.activo ? L('Activo', 'Enabled') : L('Desactivado', 'Disabled')}"><input type="checkbox" data-startup="${esc(i.id)}" ${i.activo ? 'checked' : ''} ${S.busy ? 'disabled' : ''}><span></span></label></div>`).join('') : `<div class="empty">${L('No hay programas al inicio.', 'No startup programs.')}</div>`}</div>
    ${pend ? `<div class="actionbar"><div class="info">${L(`<b>${pend}</b> se pueden desactivar sin problema.`, `<b>${pend}</b> can be safely disabled.`)}</div><button class="btn primary" data-act="startupRec">${L('Aplicar recomendación', 'Apply recommendation')}</button></div>` : ''}</div>`;
}

function viewHardware() {
  if (!S.hardware) return loadingView(L('Hardware y salud', 'Hardware & health'), loadHardware);
  const h = S.hardware;
  const adv = hardwareAdvice(h);
  const healthBadge = (d) => d.salud === 'Healthy' ? `<span class="badge verde">${L('Sano', 'Healthy')}</span>` : `<span class="badge rojo">${L('Con problemas', 'Problems')}</span>`;
  return `<div class="view">${banners()}${head(L('Hardware y salud', 'Hardware & health'), L('Lo que tiene tu PC por dentro y cómo está.', "What's inside your PC and how it's doing."), `<button class="btn ghost" data-act="reloadHw">${L('Actualizar', 'Refresh')}</button>`)}
    ${progressHTML()}
    ${adv.length ? `<div class="card" style="margin-bottom:14px"><h3>${L('Consejos para tu PC', 'Tips for your PC')}</h3>${adv.map((a) => `<div class="advice"><span class="badge ${a.nivel === 'importante' ? 'rojo' : a.nivel === 'recomendado' ? 'amarillo' : 'gris'}">${a.nivel === 'importante' ? L('Importante', 'Important') : a.nivel === 'recomendado' ? L('Recomendado', 'Recommended') : L('Consejo', 'Tip')}</span><div>${esc(a.t)}</div></div>`).join('')}</div>`
      : `<div class="banner good"><div class="grow"><b>${L('Todo en orden', 'All good')}</b> · ${L('No vemos problemas en tu hardware.', 'No hardware problems found.')}</div></div>`}
    <div class="grid c3">
      <div class="card"><h3>${L('Sistema', 'System')}</h3><div class="big">${esc(h.sistema.nombre)}</div><div class="meta">${esc(h.sistema.version)} · build ${esc(h.sistema.build)}</div><div class="meta">${L('Encendido hace', 'Up for')} ${esc(h.sistema.diasEncendido)} ${L('días', 'days')}</div></div>
      <div class="card"><h3>${L('Procesador', 'Processor')}</h3><div class="big">${esc(h.cpu.nombre)}</div><div class="meta">${h.cpu.nucleos} ${L('núcleos', 'cores')} / ${h.cpu.hilos} ${L('hilos', 'threads')}${h.cpu.temp ? ' · ' + h.cpu.temp + ' °C' : ''}</div></div>
      <div class="card"><h3>${L('Memoria RAM', 'RAM')}</h3><div class="big">${fmtBytes(h.ram.total)}</div><div class="meta">${h.ram.modulos} ${L('módulo(s)', 'module(s)')}${h.ram.velocidad ? ' · ' + h.ram.velocidad + ' MT/s' : ''}</div>
        <div class="meter"><i style="width:${Math.round(100 * (1 - h.ram.libre / h.ram.total))}%"></i></div><div class="meta">${L('En uso ahora', 'In use now')}: ${fmtBytes(h.ram.total - h.ram.libre)}</div></div>
      ${(h.gpus || []).map((g) => `<div class="card"><h3>${L('Tarjeta gráfica', 'Graphics card')}</h3><div class="big">${esc(g.nombre)}</div><div class="meta">${g.vram ? fmtBytes(g.vram) + ' · ' : ''}${L('Driver', 'Driver')} ${esc(g.versionNvidia || g.driver)} (${esc(g.fechaDriver)})${g.temp ? ' · ' + g.temp + ' °C' : ''}</div></div>`).join('')}
      <div class="card"><h3>${L('Placa base', 'Motherboard')}</h3><div class="big">${esc(h.placa.modelo)}</div><div class="meta">${esc(h.placa.fabricante)}</div><div class="meta">BIOS ${esc(h.bios.version)} (${esc(h.bios.fecha)})</div></div>
      ${h.bateria ? `<div class="card"><h3>${L('Batería', 'Battery')}</h3><div class="big">${h.bateria.carga}%</div>${h.bateria.salud ? `<div class="meta">${L('Salud', 'Health')}: ${h.bateria.salud}%</div>` : ''}</div>` : ''}
    </div>
    <h2>${L('Discos', 'Disks')}</h2>
    <div class="grid c2">${(h.discos || []).map((d) => `<div class="card"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><div class="big">${esc(d.nombre)}</div>${healthBadge(d)}</div>
      <div class="meta">${esc(d.tipo || d.bus)} · ${fmtBytes(d.tamano)}${d.temperatura ? ' · ' + d.temperatura + ' °C' : ''}${d.horas ? ' · ' + Math.round(d.horas / 24) + L(' días encendido', ' days powered on') : ''}</div>
      ${d.desgaste != null ? `<div class="meter"><i class="${d.desgaste >= 80 ? 'rojo' : d.desgaste >= 50 ? 'amarillo' : ''}" style="width:${Math.max(2, d.desgaste)}%"></i></div><div class="meta">${L('Desgaste', 'Wear')}: ${d.desgaste}%</div>` : ''}
      ${d.errores ? `<div class="meta" style="color:var(--rojo)">${d.errores} ${L('errores de lectura/escritura', 'read/write errors')}</div>` : ''}</div>`).join('')}</div>
    <h2>${L('Espacio', 'Space')}</h2>
    <div class="grid c2">${(h.unidades || []).map((v) => { const used = v.total ? 1 - v.libre / v.total : 0; return `<div class="card"><div class="big">${esc(v.letra)} ${esc(v.etiqueta || '')}</div><div class="meter"><i class="${used > 0.9 ? 'rojo' : used > 0.8 ? 'amarillo' : ''}" style="width:${Math.round(used * 100)}%"></i></div><div class="meta">${fmtBytes(v.libre)} ${L('libres de', 'free of')} ${fmtBytes(v.total)}</div></div>`; }).join('')}</div>
    ${reiniciosHTML()}</div>`;
}

function viewDrivers() {
  if (!S.drivers) return loadingView(L('Drivers', 'Drivers'), async () => { await Promise.all([loadDrivers(), loadHardware()]); });
  buscarDriversWU();
  const d = S.drivers;
  const prob = d.problemas.filter((p) => p.codigo !== 45);
  const wuDrv = (S.updates?.windows || []).filter((u) => u.tipo === 'driver');
  const gpus = (S.hardware?.gpus || []).filter((g) => GPU_LINKS[g.fabricante]);
  const marca = marcaEquipo();
  const todos = d.drivers.filter((x) => x.importante && !x.generico).sort((a, b) => String(a.dispositivo).localeCompare(String(b.dispositivo)));
  const pendientes = prob.length + wuDrv.length;
  // 1) Resumen en una frase: qué tal están y qué hacer
  const resumen = pendientes
    ? `<div class="banner warn"><div class="grow"><b>⚠️ ${L(pendientes === 1 ? '1 cosa para revisar' : pendientes + ' cosas para revisar', pendientes === 1 ? '1 thing to check' : pendientes + ' things to check')}</b> · ${L('Abajo tienes el botón para cada una.', 'Each one has its button below.')}</div></div>`
    : S.updates && S.updates.error
      ? `<div class="banner info"><div class="grow"><b>${L('Sin errores de dispositivo detectados', 'No device errors detected')}</b> · ${L('Windows Update no respondió ahora; vuelve a mirar más tarde.', 'Windows Update did not respond right now; check again later.')}</div></div>`
    : S.updates
      ? `<div class="banner info"><div class="grow"><b>${L('Windows Update no ofrece otros drivers', 'Windows Update offers no other drivers')}</b> · ${L('El fabricante puede tener versiones más recientes. Revisa su aplicación.', 'Your vendor may offer newer versions. Check its app.')}</div></div>`
      : `<div class="banner info"><div class="grow"><b>${L('Sin errores de dispositivo detectados', 'No device errors detected')}</b> · ${L('Buscando drivers nuevos en Windows Update… (puede tardar 1-2 minutos)', 'Looking for new drivers on Windows Update… (may take 1-2 minutes)')}</div></div>`;
  // 2) Dispositivos que no funcionan
  // Dispositivos que suelen dar guerra: qué son, si importan y dónde está su arreglo oficial
  const CONOCIDOS = [
    [/AMD.*PSP|Platform Security Processor/i, ['Es el chip de seguridad del procesador AMD. No afecta al uso diario: el PC funciona igual aunque salga aquí.', 'It is the AMD processor security chip. It does not affect daily use: the PC works the same even if it shows here.'],
      ['Se arregla instalando el paquete de chipset de AMD (no el de la gráfica). En portátiles, mejor el de la web de la marca del equipo para tu modelo exacto.', 'Fixed by installing the AMD chipset package (not the graphics one). On laptops, prefer the one from your PC maker for your exact model.'], 'https://www.amd.com/es/support/download/drivers.html'],
    [/Controladora de bus SM|SM Bus Controller|SMBus/i, ['Es una pieza de la placa base que lee sensores (temperaturas, memoria).', 'It is a motherboard part that reads sensors (temperatures, memory).'],
      ['Se arregla con el paquete de chipset de la marca del equipo o del procesador (Intel o AMD). No corre prisa.', 'Fixed with the chipset package from your PC maker or CPU brand (Intel or AMD). No rush.'], ''],
    [/comunicaciones PCI simple|PCI Simple Communications/i, ['Casi siempre es el "Intel Management Engine" de la placa base.', 'It is almost always the motherboard "Intel Management Engine".'],
      ['Se arregla con el driver "Intel Management Engine" de la web de la marca del equipo.', 'Fixed with the "Intel Management Engine" driver from your PC maker’s website.'], 'https://www.intel.es/content/www/es/es/support/detect.html'],
    [/Controladora de red|Network Controller|Controlador Ethernet|Ethernet Controller/i, ['Es la tarjeta de red sin su driver: por eso puede que no tengas internet por cable o wifi.', 'It is the network adapter without its driver: that is why cable or wifi internet may not work.'],
      ['Descarga el driver de red de la web de la marca del equipo en otro PC o móvil y pásalo con un USB. Con internet, Windows Update suele instalarlo solo.', 'Download the network driver from your PC maker on another PC or phone and copy it with a USB stick. With internet, Windows Update usually installs it by itself.'], ''],
    [/Management Engine|MEI\b|HECI/i, ['Es un componente de la placa Intel. Casi no afecta al uso diario.', 'It is an Intel board component. It barely affects daily use.'],
      ['Se arregla con el driver "Intel Management Engine" de la web de la marca del equipo o con el asistente oficial de Intel.', 'Fixed with the "Intel Management Engine" driver from your PC maker or Intel’s official assistant.'], 'https://www.intel.es/content/www/es/es/support/detect.html'],
    [/Xbox Wireless Adapter|Xbox.*Adapter/i, ['Es el receptor USB de los mandos de Xbox.', 'It is the USB receiver for Xbox controllers.'],
      ['Desenchúfalo y vuelve a enchufarlo en otro USB. Si no lo usas, puedes ignorar este aviso.', 'Unplug it and plug it into another USB port. If you do not use it, you can ignore this notice.'], ''],
    [/Bluetooth/i, ['Es el Bluetooth.', 'It is Bluetooth.'], ['Prueba a apagar y encender el Bluetooth en Configuración; si sigue, instala el driver de la marca del equipo.', 'Turn Bluetooth off and on in Settings; if it persists, install your PC maker’s driver.'], ''],
    [/Wi-?Fi|WLAN|Ethernet|Network Adapter|Adaptador de red|Realtek PCIe/i, ['Es la tarjeta de red.', 'It is the network adapter.'], ['Si internet funciona, no corre prisa. Si no, instala el driver de red de la marca del equipo (puedes descargarlo en otro PC y pasarlo con un USB).', 'If the internet works, there is no rush. If not, install the network driver from your PC maker (download it on another PC and copy it with a USB stick).'], ''],
  ];
  const guia = p => {
    const k = CONOCIDOS.find(([re]) => re.test(p.dispositivo || ''));
    const base = Number(p.codigo) === 10 ? L('Código 10 · Primero reinicia Windows: a veces basta. ', 'Code 10 · Restart Windows first: sometimes that is enough. ') : '';
    if (!k && !base) return '';
    return `<p class="meta">${base}${k ? L(...k[1]) + ' ' + L(...k[2]) : L('Si continúa, busca el driver de tu modelo exacto en la web oficial de la marca del equipo.', 'If it persists, look for the driver for your exact model on your PC maker’s website.')}</p>${k && k[3] ? `<button class="link" data-open="${k[3]}">${L('Abrir la web oficial', 'Open the official site')} ↗</button>` : ''}`;
  };
  const faltan = prob.filter(sinDriver);
  const boton = (p) => sinDriver(p)
    ? `<button class="btn small" data-act="drvFuentes">${L('Dónde conseguirlo', 'Where to get it')}</button>`
    : `<button class="btn small primary" data-pnpfix="${esc(p.id)}" ${S.busy ? 'disabled' : ''}>🔧 ${L('Intentar arreglar', 'Try to fix')}</button>`;
  const problemas = prob.length ? `<h2>${L('Dispositivos que no funcionan', 'Devices that are not working')}</h2>
    ${faltan.length ? `<p class="meta">${L('Los que no tienen driver no se arreglan reiniciándolos: hay que instalar el suyo. Si Windows Update lo tiene, aparece abajo con su botón Instalar; si no, está en la web oficial de la marca.', 'Devices without a driver are not fixed by restarting them: their driver must be installed. If Windows Update has it, it shows below with an Install button; if not, it is on the brand official website.')}</p>` : ''}
    <div class="list">${prob.map((p) => `<div class="row"><div class="grow"><div class="name">${esc(p.dispositivo)}</div><div class="sub">${L(...(PNP_CODES[p.codigo] || ['Tiene un problema.', 'Has a problem.']))}</div>${guia(p)}${S.settings.modoExperto ? `<div class="tech">${L('Código', 'Code')} ${p.codigo} · ${esc(p.id)}</div>` : ''}</div>${boton(p)}</div>`).join('')}</div>` : '';
  // 3) Drivers nuevos oficiales (Windows Update)
  const nuevos = wuDrv.length ? `<h2 id="drv-wu">${L('Drivers nuevos de Windows Update', 'New drivers from Windows Update')}<span class="sub">${L('oficiales y probados por Microsoft', 'official and tested by Microsoft')}</span></h2><div class="list">${wuDrv.map((u) => `<div class="row"><div class="grow"><div class="name">${esc(driverQueEs(u) || u.titulo)}</div><div class="sub">${esc(u.titulo)} · ${fmtBytes(u.tamano)}</div></div><button class="btn small primary" data-wu="${esc(u.id)}" ${S.busy ? 'disabled' : ''}>${L('Instalar', 'Install')}</button></div>`).join('')}</div>` : '';
  // 4) Fuentes oficiales: gráfica y marca del equipo
  const tarjetas = [];
  for (const g of gpus) tarjetas.push(`<div class="card"><h3>${L('Tu tarjeta gráfica', 'Your graphics card')}</h3><div class="big">${esc(g.nombre)}</div><div class="meta">${L('Driver actual', 'Current driver')}: ${esc(g.versionNvidia || g.driver)} (${esc(g.fechaDriver)})</div>
    ${g.descargaNvidia ? `<p class="banner warn"><b>NVIDIA App · ${esc(g.descargaNvidia)}</b> ${L('Descarga más reciente detectada. Comprueba en Drivers si corresponde a tu tarjeta y rama antes de instalar.', 'Newer download detected. Check your GPU and driver branch in Drivers before installing.')}</p>` : `<p class="meta">${L('Última versión del fabricante sin confirmar. Consulta la aplicación oficial.', 'Latest vendor version unconfirmed. Check the official app.')}</p>`}
    <button class="btn small" data-open="${GPU_LINKS[g.fabricante][1]}">${L('Web oficial de', 'Official website for')} ${GPU_LINKS[g.fabricante][0]}</button></div>`);
  if (marca) tarjetas.push(`<div class="card"><h3>${L('Drivers oficiales de tu equipo', 'Official drivers for your computer')}</h3><div class="big">${esc(marca.nombre)}${marca.modelo ? ' · ' + esc(marca.modelo) : ''}</div>
    <p class="meta">${L('Para el chipset, el sonido, el Wi-Fi o la BIOS, lo más nuevo y seguro está en la web de soporte de ' + marca.nombre + marca.app.es, 'For chipset, audio, Wi-Fi or BIOS, the newest and safest drivers are on the ' + marca.nombre + ' support website' + marca.app.en)}</p>
    <button class="btn small" data-open="${marca.url}">${L('Abrir el soporte de', 'Open support for')} ${esc(marca.nombre)}</button></div>`);
  // Sin marca reconocida y con dispositivos sin driver: el chipset del procesador suele ser lo que falta tras formatear
  const cpuFab = /amd/i.test(S.hardware?.cpu?.nombre || '') ? 'amd' : /intel/i.test(S.hardware?.cpu?.nombre || '') ? 'intel' : null;
  if (faltan.length && !marca && cpuFab) tarjetas.push(`<div class="card"><h3>${L('Chipset de tu procesador', 'Your processor chipset')}</h3><div class="big">${esc(S.hardware.cpu.nombre)}</div>
    <p class="meta">${L('Después de formatear suele faltar el driver del chipset, y con él varios dispositivos. Instálalo desde la web oficial de ' + (cpuFab === 'amd' ? 'AMD' : 'Intel') + ' o de la marca de tu placa base.', 'After a fresh install the chipset driver is often missing, and several devices with it. Install it from the official ' + (cpuFab === 'amd' ? 'AMD' : 'Intel') + ' website or your motherboard brand.')}</p>
    <button class="btn small" data-open="${GPU_LINKS[cpuFab][1]}">${L('Abrir la web de', 'Open the website of')} ${cpuFab === 'amd' ? 'AMD' : 'Intel'}</button></div>`);
  const fuentes = tarjetas.length ? `<h2 id="drv-fuentes">${L('Drivers de las marcas', 'Brand drivers')}</h2><div class="grid c2">${tarjetas.join('')}</div>` : '';
  // 5) Todos los drivers, plegados: solo información, sin alarmas
  const lista = `<button class="link" data-act="drvTodos" style="margin-top:22px">${S.drvTodos ? '▾' : '▸'} ${L('Ver todos mis drivers', 'See all my drivers')} (${todos.length})</button>
    ${S.drvTodos ? `<p class="meta">${L('Un driver viejo que funciona no hay que cambiarlo. Consulta también la aplicación oficial del fabricante.', 'An old driver that works does not need changing. Check the manufacturer’s official app as well.')}</p>
    <div class="list">${todos.map((x) => `<div class="row"><div class="grow"><div class="name">${esc(x.dispositivo)}</div><div class="sub">${esc(x.proveedor)} · ${esc(x.version)}</div>${S.settings.modoExperto ? `<div class="tech">${esc(x.inf)} · ${esc(x.clase)}</div>` : ''}</div><div class="size">${x.deWindows ? L('De Windows', 'Built-in') : x.fecha ? esc(x.fecha) : L('Sin fecha', 'No date')}</div></div>`).join('') || `<div class="empty">—</div>`}</div>` : ''}`;
  return `<div class="view">${banners()}${head(L('Drivers', 'Drivers'), L('Los drivers son los "traductores" entre Windows y tu hardware. RetroLimpia solo usa fuentes oficiales: Windows Update y las webs y apps de cada marca. Nunca webs de "drivers gratis".', 'Drivers are the "translators" between Windows and your hardware. RetroLimpia only uses official sources: Windows Update and each brand\'s website and app. Never "free driver" websites.'), `<button class="btn" data-act="refreshDrivers" ${S.busy || S.buscandoWU ? 'disabled' : ''}>${L('Volver a comprobar', 'Check again')}</button><button class="btn" data-act="backupDrivers" ${S.busy ? 'disabled' : ''}>${L('Hacer copia de mis drivers', 'Back up my drivers')}</button>`)}
    ${progressHTML()}${resumen}${S.buscandoWU ? '<div class="progress-card"><div class="pbar indet" role="progressbar" aria-label="Windows Update"><i></i></div><div class="meta" id="wu-elapsed"></div></div>' : ''}${problemas}${nuevos}${fuentes}${lista}
    ${d.respaldos.length ? `<p class="meta" style="margin-top:14px">${L('Copias de drivers guardadas', 'Saved driver backups')}: ${d.respaldos.length} · <button class="link" data-folder="drivers">${L('Abrir carpeta', 'Open folder')}</button></p>` : ''}</div>`;
}
// Busca drivers nuevos en Windows Update al abrir la pestaña (una vez, en segundo plano)
function buscarDriversWU() {
  if (S.updates || S.buscandoWU) return;
  S.buscandoWU = true; S.wuStart = Date.now();
  loadUpdates().catch(() => { S.updates = S.updates || { windows: [], apps: [], solos: [], wingetDisponible: false, error: 'x' }; }).finally(() => { S.buscandoWU = false; if (S.view === 'drivers') render(); });
}
// Marca del equipo (o de la placa en PCs armadas) con su web oficial de soporte. Nada de buscadores.
const MARCAS = [
  [/^(hp|hewlett)/i, 'HP', 'https://support.hp.com/drivers', [' (o en su app HP Support Assistant).', ' (or in its HP Support Assistant app).']],
  [/^dell/i, 'Dell', 'https://www.dell.com/support/home', [' (o en su app Dell SupportAssist).', ' (or in its Dell SupportAssist app).']],
  [/^lenovo/i, 'Lenovo', 'https://pcsupport.lenovo.com/', [' (o en su app Lenovo Vantage).', ' (or in its Lenovo Vantage app).']],
  [/^asus/i, 'ASUS', 'https://www.asus.com/support/download-center/', [' (o en su app MyASUS).', ' (or in its MyASUS app).']],
  [/^acer/i, 'Acer', 'https://www.acer.com/us-en/support/drivers-and-manuals', ['.', '.']],
  [/^(msi|micro-star)/i, 'MSI', 'https://www.msi.com/support/download', [' (o en su app MSI Center).', ' (or in its MSI Center app).']],
  [/^gigabyte/i, 'Gigabyte', 'https://www.gigabyte.com/Support', ['.', '.']],
  [/^asrock/i, 'ASRock', 'https://www.asrock.com/support/index.asp', ['.', '.']]
];
function marcaEquipo() {
  const hw = S.hardware; if (!hw) return null;
  const cand = [[hw.equipo?.fabricante, hw.equipo?.modelo], [hw.placa?.fabricante, hw.placa?.modelo]];
  for (const [fab, mod] of cand) {
    const m = MARCAS.find(([re]) => re.test(String(fab || '').trim()));
    const limpio = (x) => String(x || '').replace(/system product name|to be filled.*|default string/i, '').trim();
    if (m) return { nombre: m[1], url: m[2], app: { es: m[3][0], en: m[3][1] }, modelo: limpio(mod) || limpio(hw.placa?.modelo) };
  }
  return null;
}

function viewActualizaciones() {
  if (!S.updates) return loadingView(L('Actualizaciones', 'Updates'), loadUpdates, L('Preguntando a Windows Update. Puede tardar unos minutos...', 'Asking Windows Update. May take a few minutes...'));
  const u = S.updates;
  S.updSel = S.updSel || new Set();
  const wu = u.windows;
  const big = wu.filter((x) => x.grande);
  const normal = wu.filter((x) => !x.grande);
  const tipoTxt = { seguridad: L('Seguridad', 'Security'), driver: 'Driver', windows: 'Windows' };
  const keysWu = normal.map((x) => 'wu:' + x.id), keysWg = u.apps.map((a) => 'wg:' + a.id);
  const allOn = (keys) => keys.length && keys.every((k) => S.updSel.has(k));
  const selAll = (grp, keys) => keys.length ? `<button class="link sel-all" data-updall="${grp}">${allOn(keys) ? L('Quitar todos', 'Untick all') : L('Marcar todos', 'Tick all')}</button>` : '';
  const nSel = [...S.updSel].filter((k) => keysWu.includes(k) || keysWg.includes(k)).length;
  const chk = (key) => `<input type="checkbox" class="check" data-upd="${esc(key)}" ${S.updSel.has(key) ? 'checked' : ''} ${S.busy ? 'disabled' : ''}>`;
  return `<div class="view">${banners()}${head(L('Actualizaciones', 'Updates'), L('Marca lo que quieras actualizar y hazlo de una vez, o actualízalo todo. Solo fuentes oficiales: Windows Update y winget (el gestor de apps de Microsoft).', 'Tick what you want to update and do it in one go, or update everything. Official sources only: Windows Update and winget (Microsoft\'s app manager).'), `<button class="btn ghost" data-act="loadUpdates" ${S.busy ? 'disabled' : ''}>${L('Buscar de nuevo', 'Search again')}</button>`)}
    ${progressHTML()}
    ${(wu.length || u.apps.length) ? `<div class="banner info"><div class="grow">💾 <b>${L('Guarda lo que estés haciendo antes de actualizar.', 'Save your work before updating.')}</b> ${L('Algunos instaladores, sobre todo los de drivers, reinician el PC sin preguntar. No es un fallo de RetroLimpia.', 'Some installers, especially drivers, restart the PC without asking. It is not a RetroLimpia bug.')}</div></div>` : ''}
    ${u.error ? `<div class="banner warn"><div class="grow">${L('Windows Update no respondió', 'Windows Update did not respond')}: ${esc(u.error)}</div></div>` : ''}
    <h2>${L('Windows y drivers', 'Windows & drivers')}<span class="sub">${normal.length} ${L('disponibles', 'available')}</span>${selAll('wu', normal.filter(x=>!x.opcional&&x.tipo!=='driver').map(x=>'wu:'+x.id))}</h2>
    ${normal.length ? `<div class="list">${normal.map((x) => `<label class="row">${chk('wu:' + x.id)}<div class="grow"><div class="name">${esc(x.titulo)}</div>${x.tipo === 'driver' && driverQueEs(x) ? `<div class="note">${esc(driverQueEs(x))}</div>` : ''}<div class="sub">${tipoTxt[x.tipo]} · ${fmtBytes(x.tamano)}${x.reinicio ? ' · ' + L('pide reiniciar', 'needs restart') : ''}${x.opcional ? ' · ' + L('opcional', 'optional') : ''}</div></div>
      <span class="badge ${x.tipo === 'seguridad' ? 'rojo' : x.opcional ? 'gris' : 'amarillo'}">${x.tipo === 'seguridad' ? L('Importante', 'Important') : x.opcional ? L('Opcional', 'Optional') : L('Recomendado', 'Recommended')}</span>
      <button class="btn small" data-wu="${esc(x.id)}" ${S.busy ? 'disabled' : ''}>${L('Instalar', 'Install')}</button></label>`).join('')}</div>` : `<div class="banner good"><div class="grow"><b>${L('Windows Update no ofrece más actualizaciones', 'Windows Update has no more updates')}</b></div></div>`}
    ${big.length ? `<div class="banner info" style="margin-top:12px"><div class="grow"><b>${L('Hay una versión nueva de Windows disponible', 'A new Windows version is available')}</b> · ${esc(big[0].titulo)}. ${L('Por seguridad, RetroLimpia no la instala automáticamente: hazlo desde Configuración > Windows Update cuando tengas tiempo.', 'For safety RetroLimpia does not install it automatically: do it from Settings > Windows Update when you have time.')}</div></div>` : ''}
    <h2>${L('Tus programas', 'Your programs')}<span class="sub">${u.apps.length} ${L('con versión nueva', 'with a new version')}</span>${selAll('wg', keysWg)}</h2>
    ${!u.wingetDisponible ? `<div class="banner warn"><div class="grow">${L('Falta "Instalador de aplicaciones" (winget). Instálalo gratis desde Microsoft Store para poder actualizar tus programas.', 'App Installer (winget) is missing. Install it free from the Microsoft Store to update your programs.')}</div><button class="btn small" data-open="https://apps.microsoft.com/detail/9NBLGGH4NNS1">${L('Abrir Store', 'Open Store')}</button></div>`
      : u.apps.length ? `<div class="list">${u.apps.map((a) => `<label class="row">${chk('wg:' + a.id)}<div class="grow"><div class="name">${esc(a.nombre)}</div><div class="sub">${esc(a.actual)} → <b style="color:var(--verde)">${esc(a.nueva)}</b></div>${S.settings.modoExperto ? `<div class="tech">${esc(a.id)}</div>` : ''}</div><button class="btn small" data-wg="${esc(a.id)}" ${S.busy ? 'disabled' : ''}>${L('Actualizar', 'Update')}</button></label>`).join('')}</div>`
      : `<div class="banner good"><div class="grow"><b>${L('Tus programas están al día', 'Your programs are up to date')}</b></div></div>`}
    ${u.wingetDisponible && (u.solos || []).length ? `<div class="card meta" style="margin-top:8px">🔁 ${L('Se actualizan solos desde su propio programa (no hace falta tocarlos): ', 'These update themselves from their own app (nothing to do): ')}<b>${esc(u.solos.map((a) => a.nombre).join(', '))}</b> <button class="link" data-act="wgSolosReset">${L('Volver a mostrarlos', 'Show them again')}</button></div>` : ''}
    ${(normal.length || u.apps.length) ? `<div class="actionbar">
      ${nSel ? `<div class="info">${L(`<b>${nSel}</b> seleccionado(s). Se instalan uno detrás de otro, sin ventanas.`, `<b>${nSel}</b> selected. Installed one after another, no pop-ups.`)}</div>
        <button class="btn ghost" data-act="updNone">${L('Quitar selección', 'Clear')}</button>
        <button class="btn primary" data-act="updateSel" ${S.busy ? 'disabled' : ''}>${L('Actualizar seleccionados', 'Update selected')} (${nSel})</button>`
      : `<div class="info">${L('Marca las casillas para elegir qué actualizar. "Todo" no incluye opcionales de Windows ni cambios de versión.', 'Tick boxes to choose what to update. "All" excludes optional Windows updates and version upgrades.')}</div>
        <button class="btn primary" data-act="updateAll" ${S.busy ? 'disabled' : ''}>${L('Actualizar recomendadas y apps', 'Update recommended items and apps')}</button>`}</div>` : ''}</div>`;
}
