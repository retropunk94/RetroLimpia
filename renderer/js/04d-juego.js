'use strict';
// Las notas llegan en español desde modojuego.ps1: aquí su traducción
const JUEGO_NOTAS_EN = {
  '"Enlace Móvil" de Windows: conecta tu teléfono. No hace falta para jugar.': 'Windows "Phone Link": connects your phone. Not needed for gaming.',
  'Actualizador de Adobe.': 'Adobe updater.',
  'Adobe Creative Cloud en segundo plano.': 'Adobe Creative Cloud in the background.',
  'Ayudante de Adobe Acrobat.': 'Adobe Acrobat helper.',
  'El asistente antiguo de Windows.': 'The old Windows assistant.',
  'El asistente de Microsoft.': 'The Microsoft assistant.',
  'El panel de noticias y el tiempo de Windows.': 'The Windows news and weather panel.',
  'Navegador: si lo cierras, guarda antes lo que tengas abierto. Las pestañas suelen volver al reabrirlo.': 'Browser: save anything open before closing it. Tabs usually come back when you reopen it.',
  'Noticias de Microsoft Start para el panel de widgets.': 'Microsoft Start news for the widgets panel.',
  'Programa abierto. Si lo cierras, guarda antes lo que estés haciendo.': 'Open program. Save your work before closing it.',
  'Servicio de Windows para conectar tu teléfono y otros dispositivos.': 'Windows service to connect your phone and other devices.',
  'Sincroniza Dropbox: usa disco e internet.': 'Syncs Dropbox: uses disk and internet.',
  'Sincroniza Google Drive: usa disco e internet.': 'Syncs Google Drive: uses disk and internet.',
  'Sincroniza tus archivos con la nube y usa disco e internet mientras juegas. Se vuelve a abrir al terminar.': 'Syncs your files to the cloud and uses disk and internet while you play. It reopens when you finish.',
  'Sincroniza tus archivos con la nube y usa disco e internet mientras juegas.': 'Syncs your files to the cloud and uses disk and internet while you play.',
  'Sincronización de Adobe.': 'Adobe sync.',
  'Skype en segundo plano gasta memoria.': 'Skype in the background uses memory.',
  'Teams consume bastante memoria aunque no lo uses.': 'Teams uses a lot of memory even when you are not using it.',
  'Trabaja en segundo plano.': 'Works in the background.',
};
// ============================================================ Modo Juego
// Muy didáctico: el usuario elige qué se cierra, ve exactamente qué hace cada intensidad
// y con un botón todo vuelve a como estaba. OBS, Discord, launchers y periféricos nunca se tocan.
const INTENSIDAD = {
  suave: ['🌱', 'Suave', 'Gentle', ['Cierra solo lo que tú marques', 'Pone el PC a máxima potencia'], ['Closes only what you tick', 'Sets your PC to max power']],
  equilibrado: ['⚖️', 'Equilibrado', 'Balanced', ['Todo lo de Suave', 'Silencia las notificaciones', 'Activa el Modo Juego de Windows'], ['Everything in Gentle', 'Mutes notifications', 'Turns on Windows Game Mode']],
  atope: ['🔥', 'A tope', 'All out', ['Todo lo de Equilibrado', 'Da prioridad alta a tu juego'], ['Everything in Balanced', 'Gives your game high priority']]
};
const LOGROS = [[1, '🎮', 'Primera partida', 'First game'], [5, '🕹️', 'Jugador habitual', 'Regular player'], [25, '🏆', 'Veterano', 'Veteran'], [100, '👑', 'Leyenda', 'Legend']];

async function loadJuego() {
  const r = obj(await rl.run('modojuego', { accion: 'listar' }));
  if (r.ok === false) throw Error(r.mensaje || L('Modo Juego ocupado','Game Mode busy'));
  S.juego = { servicios: arr(r.serviciosPendientes), apps: arr(r.apps), activo: !!r.activo, estado: r.estado || null };
  S.info.juegoActivo = S.juego.activo;
  if (!S.juegoSel) {
    const guardados = arr(S.settings.juegoCerrar);
    S.juegoSel = new Set(guardados.length ? guardados : S.juego.apps.filter((a) => a.sugerido).map((a) => a.nombre));
  }
}

function minutosDesde(iso) { const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; }

function viewJuego() {
  if (!S.juego) return loadingView(L('Modo Juego', 'Game Mode'), loadJuego);
  const j = S.juego, st = S.settings;
  const int = st.juegoIntensidad || 'equilibrado';
  const partidas = Number(st.juegoPartidas) || 0;
  const desc = L('Antes de jugar, RetroLimpia cierra <b>solo lo que tú elijas</b>, pone el PC a máxima potencia y pausa lo que molesta. Al terminar, un botón lo deja <b>todo como estaba</b>. OBS, Discord, Steam y tus periféricos nunca se tocan.',
    'Before you play, RetroLimpia closes <b>only what you choose</b>, sets max power and pauses distractions. When done, one button puts <b>everything back</b>. OBS, Discord, Steam and your peripherals are never touched.');
  if (j.activo) {
    const e = j.estado || {};
    return `<div class="view">${banners()}${head(L('Modo Juego', 'Game Mode'), desc)}
      <div class="card juego-on"><div class="juego-big">🕶️</div><div class="grow"><h3>${L('Modo Juego activo', 'Game Mode on')}</h3>
        <p>${L(`Desde hace ${(e.desde ? minutosDesde(e.desde) : '—')} · intensidad <b>${L(...(INTENSIDAD[e.intensidad] || INTENSIDAD.equilibrado).slice(1, 3))}</b>`, `For ${(e.desde ? minutosDesde(e.desde) : '—')} · <b>${L(...(INTENSIDAD[e.intensidad] || INTENSIDAD.equilibrado).slice(1, 3))}</b> intensity`)}${arr(e.cerrados).length ? L(` · cerré ${arr(e.cerrados).length} programa(s)`, ` · closed ${arr(e.cerrados).length} program(s)`) : ''}</p>
        <label class="inline"><input type="checkbox" class="check" data-juego-reabrir ${st.juegoReabrir !== false ? 'checked' : ''}> ${L('Volver a abrir lo que cerré', 'Reopen what I closed')}</label></div>
        <button class="btn primary big" data-act="juegoOff" ${S.busy ? 'disabled' : ''}>${L('Terminé de jugar: restaurar', 'Done playing: restore')}</button></div>
      ${S.gameErrors ? `<div class="card" role="alert"><b>${L('Restauración incompleta','Incomplete restoration')}</b><p>${esc(S.gameErrors.join(' · '))}</p></div>` : ''}
      <div class="card"><button class="btn ghost" data-act="juegoEmergency" ${S.busy?'disabled':''}>${L('Restauración de emergencia','Emergency restore')}</button>
      <p class="meta">${L('Reintenta los cambios guardados sin volver a abrir programas. Si algo falla, conservamos el estado para reintentarlo.', 'Retry saved changes without reopening apps. If a step fails, the recovery data is kept.')}</p></div></div>`;
  }
  const services = arr(j.servicios);
  const warning = services.length ? `<div class="banner warn" role="alert"><div class="grow"><b>${L('Modo Juego desactivado · Servicios por revisar','Game Mode off · Check services')}</b>
    <p>${esc(services.join(', '))}</p><p>${L('Windows gestiona estos servicios. Una sesión anterior no pudo confirmar su inicio. Puedes reintentar sin activar el Modo Juego. Si persiste, reinicia Windows y revisa Windows Update.', 'Windows manages these services. An earlier session could not verify startup. Retry without activating Game Mode. If this persists, restart Windows and check Windows Update.')}</p></div>
    <button class="btn small" data-act="retryGameServices" ${S.busy?'disabled':''}>${L('Reintentar servicios','Retry services')}</button></div>` : '';
  const libres = j.apps.filter((a) => !a.protegido), prot = j.apps.filter((a) => a.protegido);
  const ram = libres.filter((a) => S.juegoSel.has(a.nombre)).reduce((s, a) => s + (Number(a.ram) || 0), 0);
  const juegos = arr(st.misJuegos);
  return `<div class="view">${banners()}${head(L('Modo Juego', 'Game Mode'), desc, `<button class="btn ghost" data-act="juegoReload" ${S.busy ? 'disabled' : ''}>${L('Ver otra vez qué hay abierto', 'Check open apps again')}</button>`)}
    ${progressHTML()}${warning}
    <h3 class="paso">1 · ${L('¿Con cuánta fuerza?', 'How strong?')}</h3>
    <div class="intens">${Object.entries(INTENSIDAD).map(([id, [ico, es, en, les, len]]) => `<label class="int-card ${int === id ? 'on' : ''}"><input type="radio" name="intens" data-intens="${id}" ${int === id ? 'checked' : ''}>
      <div class="int-t">${ico} ${L(es, en)}${id === 'equilibrado' ? ` <span class="badge">${L('Recomendado', 'Recommended')}</span>` : ''}</div><ul>${L(les, len).map((x) => `<li>${x}</li>`).join('')}</ul></label>`).join('')}</div>

    <h3 class="paso">2 · ${L('¿Qué cerramos mientras juegas?', 'What do we close while you play?')}</h3>
    <p class="meta">${L('Marca solo lo que no necesites. Lo marcado de inicio es lo que casi nunca hace falta para jugar. Tu elección se recuerda.', 'Tick only what you do not need. Pre-ticked items are rarely needed for gaming. Your choice is remembered.')}</p>
    <div class="list">${libres.length ? libres.map((a) => `<label class="row"><input type="checkbox" class="check" data-juego-app="${esc(a.nombre)}" ${S.juegoSel.has(a.nombre) ? 'checked' : ''}>
      <div class="grow"><div class="name">${esc(a.titulo || a.nombre)}${a.sugerido ? ` <span class="badge verde">${L('Sugerido', 'Suggested')}</span>` : ''}</div><div class="note">${esc(L(a.nota || '', JUEGO_NOTAS_EN[a.nota] || a.nota || ''))}</div></div>
      <div class="size">${fmtBytes(a.ram)}</div></label>`).join('') : `<div class="empty">${L('No hay nada que cerrar: tu PC ya está ligero.', 'Nothing to close: your PC is already light.')}</div>`}</div>
    ${prot.length ? `<details class="prot"><summary>🛡️ ${L(`${prot.length} protegido(s): nunca se cierran`, `${prot.length} protected: never closed`)}</summary><p class="meta">${prot.map((a) => esc(a.titulo || a.nombre)).join(' · ')}</p></details>` : ''}

    <h3 class="paso">3 · ${L('Mis juegos (opcional)', 'My games (optional)')}</h3>
    <p class="meta">${L('Añade tus juegos o emuladores (cualquier .exe, sea de la tienda que sea). Si activas el modo automático, el Modo Juego se enciende solo al abrirlos y se apaga al cerrarlos.', 'Add your games or emulators (any .exe, from any store). With auto mode, Game Mode turns on when you open them and off when you close them.')}</p>
    <div class="list">${juegos.map((g, i) => `<div class="row"><span class="priv-ico">🎮</span><div class="grow"><div class="name">${esc(g.nombre)}</div><div class="tech">${esc(g.ruta)}</div></div><button class="btn small ghost" data-juego-quitar="${i}">${L('Quitar', 'Remove')}</button></div>`).join('')}
      <div class="row"><button class="btn small" data-act="juegoAdd">＋ ${L('Añadir juego o emulador', 'Add game or emulator')}</button><div class="grow"></div>
      <label class="inline">${L('Automático', 'Automatic')} <span class="switch"><input type="checkbox" data-juego-auto ${st.juegoAuto ? 'checked' : ''} ${juegos.length ? '' : 'disabled'}><span></span></span></label></div></div>

    <div class="logros">${LOGROS.map(([n, ico, es, en]) => `<span class="logro ${partidas >= n ? 'on' : ''}" title="${L(`${n} partida(s) con Modo Juego`, `${n} game(s) with Game Mode`)}">${ico} ${L(es, en)}</span>`).join('')}<span class="meta">${L(`Partidas con Modo Juego: <b>${partidas}</b>`, `Games with Game Mode: <b>${partidas}</b>`)}</span></div>

    <div class="actionbar"><div class="info">${S.juegoSel.size ? L(`Se cerrarán <b>${[...S.juegoSel].filter((n) => libres.some((a) => a.nombre === n)).length}</b> programa(s) · liberas ~<b>${fmtBytes(ram)}</b> de memoria`, `<b>${S.juegoSel.size}</b> program(s) will close · frees ~<b>${fmtBytes(ram)}</b> of memory`) : L('No se cerrará ningún programa.', 'No program will be closed.')}</div>
      <button class="btn primary big" data-act="juegoOn" ${S.busy ? 'disabled' : ''}>🎮 ${L('Activar Modo Juego', 'Turn on Game Mode')}</button></div></div>`;
}

function juegoOn(juego) {
  const cerrar = S.juego ? [...S.juegoSel].filter((n) => S.juego.apps.some((a) => a.nombre === n && !a.protegido)) : arr(S.settings.juegoCerrar);
  const intensidad = S.settings.juegoIntensidad || 'equilibrado';
  return taskC(L('Preparando el PC para jugar', 'Getting your PC ready to play'), async () => {
    S.settings = await rl.setSettings({ juegoCerrar: cerrar });
    const juegos = arr(S.settings.misJuegos).map((g) => g.ruta.split('\\').pop());
    const r = obj(await rl.run('modojuego', { accion: 'activar', intensidad, cerrar, juego: juego || '', juegos }));
    if (r.ok === false) return toast(r.mensaje || L('No se pudo activar el Modo Juego.', 'Could not turn on Game Mode.'), 'err');
    S.juego = { ...(S.juego || { apps: [] }), activo: true, estado: r.estado || { desde: new Date().toISOString(), intensidad } };
    S.info.juegoActivo = true;
    const nc = arr(r.noCerrados);
    if (nc.length) toast(L(`Modo Juego activo. No cerré ${nc.join(', ')}: puede que te pregunte si guardar algo. Ciérralo tú cuando quieras.`, `Game Mode on. I did not close ${nc.join(', ')}: it may be asking to save something. Close it yourself.`), 'err');
    else toast(L('🎮 Modo Juego activo. ¡A jugar! Cuando termines, pulsa "Restaurar".', '🎮 Game Mode on. Have fun! When done, press "Restore".'));
    retroReacciona('gafas', L('¡A jugar! 😎', 'Game on! 😎'), 5000);
  });
}

function retryGameServices() {
  return taskC(L('Comprobando servicios','Checking services'), async () => {
    const r = obj(await rl.run('modojuego', {accion:'restaurar', soloServicios:true}));
    await loadJuego();
    if (!r.ok) throw Error(arr(r.pendientes || r.mensaje).join(', '));
    toast(L('Servicios comprobados.', 'Services checked.'));
  });
}
function juegoOff(emergency = false) {
  return taskC(L('Devolviendo el PC a como estaba', 'Putting your PC back'), async () => {
    const r = obj(await rl.run('modojuego', { accion: 'restaurar', reabrir: !emergency && S.settings.juegoReabrir !== false }));
    if (!r.ok) {
      S.gameErrors = r.pendientes || [r.mensaje || L('No se pudo verificar', 'Unable to verify')];
      await loadJuego();
      return;
    }
    S.gameErrors = null;
    const partidas = (Number(S.settings.juegoPartidas) || 0) + (r.nada ? 0 : 1);
    S.settings = await rl.setSettings({ juegoPartidas: partidas });
    const logro = LOGROS.find(([n]) => n === partidas);
    if (arr(r.serviciosPendientes).length) {
      toast(L('Modo Juego desactivado. Revisa los servicios pendientes.', 'Game Mode off. Review pending services.'), 'err');
      S.info.juegoActivo = false;
      S.juego = null;
      await loadJuego();
      return;
    }
    toast(logro ? L(`🏆 ¡Logro desbloqueado: ${logro[2]}!`, `🏆 Achievement unlocked: ${logro[3]}!`) : L(`Todo vuelve a estar como antes${r.minutos ? ` (jugaste ${r.minutos} min)` : ''}.`, `Everything is back to normal${r.minutos ? ` (you played ${r.minutos} min)` : ''}.`));
    retroReacciona('feliz', logro ? L('¡Nuevo logro! 🏆', 'New achievement! 🏆') : L('¡Buena partida!', 'Good game!'));
    S.juego = null; S.info.juegoActivo = false;
    await loadJuego();
  });
}

async function juegoAdd() {
  const g = await rl.pickExe();
  if (!g || typeof g.ruta !== 'string') return;
  const lista = arr(S.settings.misJuegos).filter((x) => typeof x?.ruta === 'string');
  if (lista.some((x) => x.ruta.toLowerCase() === g.ruta.toLowerCase())) return toast(L('Ese juego ya está en tu lista.', 'That game is already on your list.'));
  S.settings = await rl.setSettings({ misJuegos: [...lista, g] });
  toast(L(`Añadido: ${g.nombre}`, `Added: ${g.nombre}`)); render();
}
// El proceso principal avisa cuando se abre o se cierra uno de "Mis juegos" (modo automático)
if (rl.onJuego) rl.onJuego((ev) => {
  S.gameErrors = ev.pendientes || null;
  if (ev.pendientes) {
    S.info.juegoActivo = true;
    S.juego = { ...S.juego, activo:true, estado:ev.estado };
    toast(L('Restauración pendiente. Revisa Modo Juego.', 'Recovery pending. Check Game Mode.'));
    render(); return;
  }
  S.info.juegoActivo = !!ev.activo;
  if (ev.activo) { S.juego = { ...(S.juego || { apps: [] }), activo: true, estado: ev.estado }; retroReacciona('gafas', L(`Detecté ${ev.juego}. ¡Modo Juego activo! 😎`, `Detected ${ev.juego}. Game Mode on! 😎`), 5000); }
  else { S.juego = null; if (ev.partidas) S.settings.juegoPartidas = ev.partidas; toast(arr(ev.serviciosPendientes).length ? L('Modo Juego desactivado. Revisa los servicios pendientes.', 'Game Mode off. Review pending services.') : L('Modo Juego desactivado.', 'Game Mode off.')); }
  render();
});
