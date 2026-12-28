'use strict';
// ============================================================ Segunda vida
// Para PCs viejitos o que van lentos: miro qué tienen, explico qué los frena y aplico
// mejoras seguras, una a una y con vuelta atrás. Lo que recomiendo depende del equipo.
// [id, icono, título ES, EN, qué hace ES, EN, por qué ayuda ES, EN]
const SEGUNDA = {
  efectos: ['🪄', 'Animaciones y sombras de Windows', 'Windows animations and shadows',
    'Apaga las animaciones al abrir ventanas, las sombras y la vista previa al pasar por la barra. Las letras siguen viéndose suaves.',
    'Turns off window animations, shadows and taskbar peek. Text still looks smooth.',
    'Cada animación la tiene que dibujar la gráfica. En un PC modesto, quitarlas hace que todo responda al instante.',
    'Every animation has to be drawn by the graphics chip. On a modest PC, removing them makes everything respond instantly.'],
  transparencia: ['🧊', 'Efecto cristal (transparencias)', 'Glass effect (transparency)',
    'La barra de tareas y el menú Inicio dejan de verse translúcidos y pasan a un color sólido.',
    'The taskbar and Start menu stop being see-through and use a solid color.',
    'El efecto cristal recalcula lo que hay detrás todo el rato. Sin él, la gráfica descansa.',
    'The glass effect keeps recalculating what is behind. Without it, the graphics chip rests.'],
  segundoplano: ['🌙', 'Apps trabajando a escondidas', 'Apps working in the background',
    'Impide que las apps de la Tienda (Tiempo, Noticias, Fotos…) sigan funcionando cuando no las usas.',
    'Stops Store apps (Weather, News, Photos…) from running while you are not using them.',
    'Cada app escondida gasta memoria y procesador. Las que abres tú siguen funcionando igual.',
    'Each hidden app uses memory and CPU. The ones you open work exactly the same.'],
  grabacion: ['🎥', 'Grabación automática de juegos (Xbox Game Bar)', 'Automatic game recording (Xbox Game Bar)',
    'Apaga la grabación que Windows hace por su cuenta mientras juegas. OBS y otros programas no se ven afectados.',
    'Turns off the recording Windows does by itself while you play. OBS and other apps are not affected.',
    'Grabar en segundo plano roba FPS y escribe en el disco sin que lo pidas.',
    'Background recording steals FPS and writes to disk without you asking.'],
  widgets: ['📰', 'Widgets y noticias de la barra de tareas', 'Taskbar widgets and news',
    'Quita el panel de noticias y el tiempo de la barra de tareas.',
    'Removes the news and weather panel from the taskbar.',
    'Ese panel es una página web escondida que está siempre cargada y gasta cientos de MB de memoria.',
    'That panel is a hidden web page that is always loaded and uses hundreds of MB of memory.'],
  menus: ['⚡', 'Menús que aparecen al momento', 'Menus that open instantly',
    'Los menús de Windows se abren sin la pequeña espera que traen de fábrica.',
    'Windows menus open without the small built-in delay.',
    'No ahorra recursos, pero hace que el PC se sienta mucho más ágil.',
    'It saves no resources, but makes the PC feel much snappier.'],
  energia: ['🔋', 'Plan de energía de alto rendimiento', 'High performance power plan',
    'El procesador deja de bajar la velocidad para ahorrar luz y va siempre listo.',
    'The processor stops slowing down to save power and is always ready.',
    'En PCs de sobremesa el ahorro es mínimo y la diferencia en respuesta se nota. En portátiles no lo recomiendo.',
    'On desktops the saving is tiny and the difference in responsiveness is noticeable. Not recommended on laptops.'],
  sysmain: ['💽', 'SysMain (precarga de programas)', 'SysMain (program preloading)',
    'Apaga el servicio que adivina qué programas vas a abrir y los carga antes.',
    'Turns off the service that guesses which programs you will open and loads them early.',
    'En discos mecánicos (HDD) suele dejar el disco al 100% al encender. En SSD no hace falta tocarlo.',
    'On mechanical drives (HDD) it often keeps the disk at 100% at startup. On SSDs there is no need to touch it.'],
  indexado: ['🔎', 'Indexado de búsqueda continuo', 'Continuous search indexing',
    'El buscador de Windows deja de revisar tus archivos todo el rato; solo se activa cuando lo necesita.',
    'Windows Search stops scanning your files all the time; it only runs when needed.',
    'En discos lentos, el indexado constante hace que todo vaya a tirones. Buscar seguirá funcionando, algo más lento.',
    'On slow drives, constant indexing makes everything stutter. Search still works, a bit slower.'],
  sentido: ['🧽', 'Limpieza automática de Windows', 'Automatic Windows cleanup',
    'Activa el "Sensor de almacenamiento": una vez al mes Windows borra solo los archivos temporales y lo que lleva tiempo en la papelera.',
    'Turns on "Storage Sense": once a month Windows deletes temporary files and old Recycle Bin items by itself.',
    'Así el disco no se vuelve a llenar de basura sin que te des cuenta. Tus documentos y descargas no se tocan.',
    'So the drive does not quietly fill up with junk again. Your documents and downloads are not touched.'],
  p2p: ['📶', 'Compartir actualizaciones con otros PCs', 'Sharing updates with other PCs',
    'Windows deja de usar tu internet para enviar actualizaciones a desconocidos.',
    'Windows stops using your internet to send updates to strangers.',
    'Libera tu conexión y tu disco. Las actualizaciones te siguen llegando igual.',
    'Frees your connection and disk. You still get updates as usual.'],
  hibernacion: ['🛌', 'Archivo de hibernación', 'Hibernation file',
    'Apaga la hibernación y borra su archivo (hiberfil.sys), que ocupa varios GB.',
    'Turns off hibernation and removes its file (hiberfil.sys), which takes several GB.',
    'Te falta espacio en el disco y esto lo recupera al momento. Ojo: también apaga el "inicio rápido", así que encender desde apagado tardará unos segundos más. Se puede volver a activar.',
    'You are low on disk space and this frees it instantly. Note: it also turns off "fast startup", so booting from shutdown takes a few seconds longer. It can be turned back on.'],
  paginacion: ['🧠', 'Memoria virtual apagada', 'Virtual memory is off',
    'Vuelve a dejar que Windows gestione la memoria virtual automáticamente.',
    'Lets Windows manage virtual memory automatically again.',
    'Alguien la apagó y con poca memoria los programas se cierran solos o se congelan. Es lo primero que hay que arreglar.',
    'Someone turned it off, and with little memory programs crash or freeze. This is the first thing to fix.'],
  disco: ['🧩', 'Optimizar el disco', 'Optimize the drive',
    'En SSD avisa al disco de qué espacio está libre (TRIM). En HDD junta los trozos de archivos (desfragmentar).',
    'On SSDs it tells the drive which space is free (TRIM). On HDDs it puts file pieces back together (defrag).',
    'Un disco ordenado lee y escribe más rápido. Es lo mismo que hace Windows, pero ahora mismo.',
    'A tidy drive reads and writes faster. It is what Windows does, but right now.'],
  reiniciar: ['🔁', 'Reinicia de vez en cuando', 'Restart now and then',
    'Tu PC lleva varios días sin reiniciarse de verdad.',
    'Your PC has not truly restarted for several days.',
    '"Apagar" en Windows no limpia la memoria del todo (por el Inicio rápido). Reiniciar sí. Hazlo una vez por semana.',
    '"Shut down" in Windows does not fully clear memory (because of Fast Startup). Restart does. Do it once a week.'],
  arranque: ['🚀', 'Demasiados programas al encender', 'Too many programs at startup',
    'Hay varios programas que se abren solos al encender el PC.',
    'Several programs open by themselves when the PC starts.',
    'Cada uno retrasa el arranque y se queda gastando memoria. Desactivar los que no usas no borra nada.',
    'Each one delays startup and keeps using memory. Turning off the ones you do not use deletes nothing.'],
  espacio: ['📦', 'Disco casi lleno', 'Drive almost full',
    'Al disco del sistema le queda poco espacio libre.',
    'The system drive is running out of free space.',
    'Windows necesita espacio libre para trabajar; con menos del 15% todo se vuelve lento.',
    'Windows needs free space to work; below 15% everything slows down.'],
  bloat: ['🧹', 'Programas que vinieron de regalo', 'Programs that came preinstalled',
    'Muchos PCs traen programas de prueba y de la marca que nadie pidió.',
    'Many PCs come with trial and brand programs nobody asked for.',
    'Algunos se quedan funcionando siempre. Quitarlos libera memoria y espacio.',
    'Some keep running all the time. Removing them frees memory and space.'],
  memoria: ['🧩', 'Poca memoria RAM', 'Low RAM',
    'Este PC tiene poca memoria para el Windows de hoy.',
    'This PC has little memory for today’s Windows.',
    'Subir a 8 GB suele costar poco y es la mejora que más se nota. Abre pocas pestañas a la vez mientras tanto.',
    'Upgrading to 8 GB is usually cheap and is the most noticeable upgrade. Meanwhile, keep few tabs open.'],
  ssd: ['💡', 'Un SSD lo cambia todo', 'An SSD changes everything',
    'Tu Windows está en un disco mecánico (HDD).',
    'Your Windows is on a mechanical drive (HDD).',
    'Cambiarlo por un SSD hace que el PC arranque en segundos y abra todo al instante. Es la mejor inversión para un PC viejito.',
    'Swapping it for an SSD makes the PC boot in seconds and open everything instantly. It is the best investment for an old PC.'],
};
const SV_NIVEL = { importante: 0, recomendado: 1, opcional: 2, consejo: 3, bien: 4 };

async function loadSegunda() {
  const r = obj(await rl.run('segundavida', { accion: 'analizar' }));
  S.segunda = { equipo: obj(r.equipo), mejoras: arr(r.mejoras) };
  // Primera foto del PC: así luego puedo enseñarte el antes y el después
  try {
    const e = S.segunda.equipo;
    const foto = { t: Date.now(), arranque: e.arranque, libreGB: e.libreGB, ramLibre: e.ramLibre, aplicadas: S.segunda.mejoras.filter((m) => m.aplicado).length };
    if (!localStorage.rlSegundaAntes) localStorage.rlSegundaAntes = JSON.stringify(foto);
  } catch (_) {}
}

function svPerfil(e) {
  return {
    viejita: ['🧓', L('PC veterano', 'Veteran PC'), L('Tiene pocos recursos para el Windows de hoy, pero con estos ajustes puede ir mucho más suelto.', 'It has few resources for today’s Windows, but with these tweaks it can run much smoother.')],
    modesta: ['🙂', L('PC modesto', 'Modest PC'), L('Va bien para el día a día. Quitando lo que sobra, se nota más rápido.', 'Fine for everyday use. Removing what is not needed makes it feel faster.')],
    potente: ['💪', L('PC potente', 'Powerful PC'), L('Tiene recursos de sobra. Aquí te propongo pocas cosas: lo demás ya va bien.', 'It has plenty of resources. I only suggest a few things: the rest is already fine.')],
  }[e.perfil] || ['🖥️', L('Tu PC', 'Your PC'), ''];
}
// Por qué le puse esa etiqueta, en palabras sencillas
function svPorQue(e) {
  const r = [];
  if (e.ram <= 4.5) r.push(L(`solo ${e.ram} GB de memoria`, `only ${e.ram} GB of memory`));
  else if (e.ram <= 8.5) r.push(L(`${e.ram} GB de memoria`, `${e.ram} GB of memory`));
  if (e.disco === 'HDD') r.push(L('disco mecánico (lento)', 'a mechanical drive (slow)'));
  if (e.nucleos <= 2) r.push(L(`un procesador de ${e.nucleos} núcleos`, `a ${e.nucleos}-core processor`));
  else if (e.nucleos <= 4 && e.perfil !== 'potente') r.push(L(`${e.nucleos} núcleos`, `${e.nucleos} cores`));
  return r.length ? L('Lo digo por: ', 'Because it has ') + r.join(', ') + '.' : '';
}
const svPendientes = () => (S.segunda?.mejoras || []).filter((m) => m.tipo === 'ajuste' && !m.aplicado && ['importante', 'recomendado'].includes(m.nivel) && (!m.admin || S.info.esAdmin));

function viewSegunda() {
  const titulo = L('Segunda vida', 'Second life');
  if (!S.segunda) return loadingView(titulo, loadSegunda, L('Mirando qué tiene tu PC por dentro…', 'Looking inside your PC…'));
  const { equipo: e, mejoras } = S.segunda;
  const [ico, nombre, frase] = svPerfil(e);
  const pend = svPendientes();
  const conteo = mejoras.filter((m) => m.tipo === 'ajuste' && m.nivel !== 'opcional');
  const hechas = conteo.filter((m) => m.aplicado).length, total = conteo.length || 1;
  const pct = Math.round((100 * hechas) / total);
  let antes = null;
  try { antes = JSON.parse(localStorage.rlSegundaAntes || 'null'); } catch (_) {}
  const dato = (v, k, d) => `<div class="sv-dato"><b>${v}</b><span>${k}</span>${d ? `<small>${d}</small>` : ''}</div>`;
  const disco = e.disco === 'HDD' ? 'HDD' : e.disco === 'SSD' ? 'SSD' : L('Sin confirmar', 'Unknown');
  const comp = antes && (antes.arranque !== e.arranque || Math.abs(antes.libreGB - e.libreGB) >= 0.5)
    ? `<div class="sv-antes"><b>${L('Antes → ahora', 'Before → now')}</b> · ${L('Programas al encender', 'Startup programs')}: ${antes.arranque} → <b>${e.arranque}</b> · ${L('Espacio libre', 'Free space')}: ${antes.libreGB} → <b>${e.libreGB} GB</b>
       <button class="link" data-sv-act="olvidar">${L('Empezar de cero', 'Reset')}</button></div>` : '';
  const grupos = [
    ['ajuste', L('Ajustes que puedo hacer por ti', 'Tweaks I can do for you'), L('Interruptor encendido = mejora aplicada. Pulsa otra vez para volver a como estaba.', 'Switch on = tweak applied. Click again to go back.')],
    ['accion', L('Mantenimiento', 'Maintenance'), ''],
    ['enlace', L('Te llevo a donde se arregla', 'I’ll take you where to fix it'), ''],
    ['consejo', L('Consejos de Retro', 'Retro’s tips'), ''],
  ];
  const fila = (m) => {
    const d = SEGUNDA[m.id]; if (!d) return '';
    const [emo, tes, ten, qes, qen, pes, pen] = d;
    const bloq = m.admin && !S.info.esAdmin;
    const badge = m.aplicado ? `<span class="badge verde">${L('Hecho', 'Done')}</span>`
      : { importante: `<span class="badge rojo">${L('Importante', 'Important')}</span>`, recomendado: `<span class="badge amarillo">${L('Recomendado', 'Recommended')}</span>`, opcional: `<span class="badge gris">${L('Opcional', 'Optional')}</span>` }[m.nivel] || '';
    const extra = m.id === 'reiniciar' ? ` (${L(`${m.dias} días`, `${m.dias} days`)})` : m.id === 'arranque' ? ` (${m.n})` : m.id === 'espacio' ? ` (${m.libre}% ${L('libre', 'free')})` : m.id === 'memoria' ? ` (${m.ram} GB)` : '';
    let ctl = '';
    if (m.tipo === 'ajuste') ctl = `<label class="switch"><input type="checkbox" data-sv="${m.id}" ${m.aplicado ? 'checked' : ''} ${bloq || (m.aplicado && m.id === 'paginacion') ? 'disabled' : ''} aria-label="${esc(L(tes, ten))}"><span></span></label>`;
    else if (m.tipo === 'accion') ctl = `<button class="btn small" data-sv-act="disco" ${bloq ? 'disabled' : ''}>${m.disco === 'HDD' ? L('Desfragmentar', 'Defragment') : L('Optimizar', 'Optimize')}</button>`;
    else if (m.tipo === 'enlace') ctl = `<button class="btn small" data-nav="${m.vista}">${L('Ir', 'Go')} →</button>`;
    return `<div class="row sv-fila ${m.aplicado ? 'hecha' : ''}"><span class="priv-ico" aria-hidden="true">${emo}</span><div class="grow"><b>${L(tes, ten)}${extra}</b> ${badge}
      <div class="meta">${L(qes, qen)}</div><div class="sv-porque">💡 ${L(pes, pen)}</div>
      ${bloq ? `<div class="why-line">${L('Necesita abrir RetroLimpia como administrador.', 'Needs RetroLimpia to run as administrator.')}</div>` : ''}</div>${ctl}</div>`;
  };
  const lista = grupos.map(([tipo, t, nota]) => {
    const ms = mejoras.filter((m) => m.tipo === tipo).sort((a, b) => (SV_NIVEL[a.nivel] ?? 9) - (SV_NIVEL[b.nivel] ?? 9));
    return ms.length ? `<h3 class="sv-h">${t}</h3>${nota ? `<p class="meta">${nota}</p>` : ''}<div class="card list">${ms.map(fila).join('')}</div>` : '';
  }).join('');
  return `<div class="view">${banners()}${head(titulo,
    L('¿Tu PC es viejita o va lenta? Te explico qué la frena y la optimizo paso a paso. <b>No borra nada tuyo</b> y cada cambio se puede deshacer.', 'Is your PC old or slow? I explain what slows it down and optimize it step by step. <b>Nothing of yours is deleted</b> and every change can be undone.'),
    pend.length ? `<button class="btn primary" data-sv-act="todo">${L(`Aplicar lo recomendado (${pend.length})`, `Apply recommended (${pend.length})`)}</button>` : `<span class="tag ok">✔ ${L('Lo recomendado ya está hecho', 'Recommended is done')}</span>`)}
    <div class="card sv-resumen">
      <div class="sv-perfil"><span class="sv-emo">${ico}</span><div><b>${nombre}</b><p class="meta">${frase}</p>${svPorQue(e) ? `<p class="sv-porque">${svPorQue(e)}</p>` : ''}</div>
        <div class="sv-anillo" style="--p:${pct}"><b data-contar>${pct}%</b><span>${L('optimizado', 'optimized')}</span></div></div>
      <div class="sv-datos">
        ${dato(e.ram + ' GB', L('Memoria RAM', 'RAM'), L(`${e.ramLibre} GB libres ahora`, `${e.ramLibre} GB free now`))}
        ${dato(disco, L('Disco de Windows', 'Windows drive'), e.disco === 'HDD' ? L('Mecánico: lento, lo cuidamos', 'Mechanical: slow, we care for it') : e.disco === 'SSD' ? L('Rápido', 'Fast') : '')}
        ${dato(e.nucleos, L('Núcleos', 'Cores'), esc(e.cpu).slice(0, 40))}
        ${dato(e.libre + '%', L('Espacio libre', 'Free space'), e.libreGB + ' GB')}
        ${dato(e.arranque, L('Al encender', 'At startup'), L('programas', 'programs'))}
        ${dato(e.dias, L('Días encendido', 'Days on'), L('desde el último reinicio', 'since last restart'))}
      </div>${comp}
    </div>
    ${lentoHTML()}
    ${lista}
    <p class="meta">${L('Casi todo se nota al momento. Algún detalle de las animaciones puede necesitar cerrar sesión o reiniciar.', 'Almost everything shows right away. A few animation details may need a sign-out or restart.')}</p></div>`;
}

async function svCambiar(ids, aplicar, silencioso) {
  return taskC(aplicar ? L('Dando una segunda vida a tu PC', 'Giving your PC a second life') : L('Volviendo a como estaba', 'Going back'), async () => {
    if (S.busy) S.busy.escena = aplicar ? 'reparar' : 'rebobinar';
    const r = obj(await rl.run('segundavida', { accion: aplicar ? 'aplicar' : 'restaurar', ids, disco: S.segunda?.equipo?.disco }));
    const res = arr(r.resultados), bien = res.filter((x) => x.ok).map((x) => x.id), admin = res.filter((x) => x.estado === 'admin').length;
    const malos = res.length - bien.length - admin;
    await loadSegunda();
    if (admin) toast(L(`${admin} cambio(s) necesitan abrir RetroLimpia como administrador.`, `${admin} change(s) need RetroLimpia to run as administrator.`), 'err');
    if (malos) toast(L('Windows no dejó cambiar algún ajuste. El resto quedó aplicado.', 'Windows blocked some settings. The rest was applied.'), 'err');
    if (silencioso || !bien.length) return;
    if (aplicar) {
      retroReacciona('guino', L('¡A volar! 🚀', 'Lift off! 🚀'));
      ganar('optimizar', bien.length);
      const deshacibles = bien.filter((id) => !['disco', 'paginacion'].includes(id));
      if (deshacibles.length && window.rlDeshacer) rlDeshacer(L(`Listo: ${bien.length} mejora(s) aplicada(s).`, `Done: ${bien.length} tweak(s) applied.`), () => svCambiar(deshacibles, false, true), 10);
      else toast(L(`Listo: ${bien.length} mejora(s) aplicada(s).`, `Done: ${bien.length} tweak(s) applied.`));
    } else toast(L('Vuelto a como estaba.', 'Back to how it was.'));
  });
}

document.addEventListener('change', (ev) => {
  const id = ev.target?.dataset?.sv;
  if (id) svCambiar([id], ev.target.checked);
});
document.addEventListener('click', (ev) => {
  const b = ev.target.closest?.('[data-sv-act]'); if (!b) return;
  const a = b.dataset.svAct;
  if (a === 'todo') svCambiar(svPendientes().map((m) => m.id), true);
  else if (a === 'disco') svCambiar(['disco'], true);
  else if (a === 'lento') lentoAhora();
  else if (a === 'quitarTodo') { const ids = (S.segunda?.mejoras || []).filter((m) => m.tipo === 'ajuste' && m.aplicado && m.id !== 'paginacion').map((m) => m.id); if (ids.length && confirm(L(`¿Quitar los ${ids.length} ajustes de velocidad y dejar Windows como estaba?`, `Remove the ${ids.length} speed tweaks and put Windows back as it was?`))) svCambiar(ids, false); }
  else if (a === 'olvidar') { try { localStorage.removeItem('rlSegundaAntes'); } catch (_) {} S.segunda = null; render(); }
});

// ============================================================ "Mi PC va lento AHORA"
// Mira qué está gastando el PC durante unos segundos y lo explica en cristiano.
// Solo lee; si propone cerrar algo, te pregunta y nunca toca procesos de Windows.
const LENTO_CONOCIDOS = [
  [/^(obs64|obs32|obs|Streamlabs OBS|Streamlabs Desktop|Casterlabs.*|XSplit.*)$/i, ['Tu programa de grabación o directo.', 'Your recording or streaming app.'], ['Si estás grabando o en directo, gasta lo normal. Nunca lo cierro por ti: podría cortar tu directo.', 'If you are recording or live, this is normal. I never close it for you: it could cut your stream.']],
  [/^(MsMpEng|MpDefenderCoreService|NisSrv)$/i, ['Windows Defender está revisando el PC en busca de virus.', 'Windows Defender is scanning the PC for viruses.'], ['Es normal y se pasa solo en unos minutos. No lo cierres.', 'It is normal and ends by itself in a few minutes. Do not close it.']],
  [/^(TiWorker|TrustedInstaller|MoUsoCoreWorker|wuauclt|UsoClient)$/i, ['Windows está instalando actualizaciones.', 'Windows is installing updates.'], ['Déjalo terminar; después reinicia y irá fluido.', 'Let it finish; then restart and it will run smoothly.']],
  [/^(SearchIndexer|SearchProtocolHost|SearchFilterHost)$/i, ['El buscador de Windows está revisando tus archivos.', 'Windows Search is indexing your files.'], ['En discos lentos puedes dejarlo en modo manual desde Segunda vida.', 'On slow drives you can set it to manual in Second life.']],
  [/^(OneDrive|GoogleDriveFS|Dropbox)$/i, ['Se están sincronizando archivos con la nube.', 'Files are syncing with the cloud.'], ['Cuando termine de subir y bajar archivos, volverá a la normalidad.', 'When it finishes uploading and downloading, it goes back to normal.']],
  [/^(chrome|msedge|firefox|brave|opera)$/i, ['El navegador, con muchas pestañas abiertas.', 'The browser, with many tabs open.'], ['Cada pestaña gasta memoria. Cierra las que no uses o usa la suspensión de pestañas.', 'Every tab uses memory. Close the ones you do not use or turn on tab sleeping.']],
  [/^(steam|steamwebhelper|EpicGamesLauncher|EADesktop|UbisoftConnect|Battle\.net)$/i, ['Una tienda de juegos, quizá descargando o actualizando.', 'A game store, maybe downloading or updating.'], ['Pausa las descargas mientras usas el PC o deja que terminen.', 'Pause downloads while you use the PC or let them finish.']],
];
async function lentoAhora() {
  return task(L('Mirando qué frena tu PC ahora mismo', 'Checking what slows your PC right now'), async () => {
    if (S.busy) S.busy.escena = 'buscar';
    const muestras = [];
    for (let i = 0; i < 3; i++) {
      checkCancel();
      if (S.busy) { S.busy.pct = Math.round((i / 3) * 100); S.busy.msg = L(`Midiendo (${i + 1} de 3)…`, `Measuring (${i + 1} of 3)…`); updateProgressOnly(); }
      muestras.push(obj(await rl.run('procesos', { accion: 'listar' })));
      if (i < 2) await new Promise((r) => setTimeout(r, 1500));
    }
    const grupos = {};
    for (const m of muestras) for (const p of arr(m.procesos)) {
      const g = grupos[p.nombre] || (grupos[p.nombre] = { ...p, cpuSum: 0, n: 0, ramMax: 0 });
      g.cpuSum += Number(p.cpu) || 0; g.n++; g.ramMax = Math.max(g.ramMax, Number(p.ram) || 0); g.pids = p.pids;
    }
    const lista = Object.values(grupos).map((g) => ({ ...g, cpu: g.cpuSum / muestras.length }));
    const ult = muestras[muestras.length - 1] || {};
    const ramUso = ult.ramTotal ? 1 - ult.ramLibre / ult.ramTotal : 0;
    const cpuMedia = muestras.reduce((a, m) => a + (Number(m.cpuTotal) || 0), 0) / muestras.length;
    const porCpu = lista.filter((g) => g.cpu >= 3).sort((a, b) => b.cpu - a.cpu).slice(0, 3);
    const porRam = lista.filter((g) => !porCpu.includes(g)).sort((a, b) => b.ramMax - a.ramMax).slice(0, 3);
    S.lento = { t: Date.now(), ramUso, cpuMedia, ramTotal: ult.ramTotal, porCpu, porRam };
    retroReacciona(ramUso > 0.85 || cpuMedia > 80 ? 'preocupado' : 'feliz', ramUso > 0.85 || cpuMedia > 80 ? L('¡Lo encontré!', 'Found it!') : L('Ahora mismo va bien 👍', 'Right now it is fine 👍'));
  });
}
function lentoHTML() {
  const r = S.lento;
  const boton = `<button class="btn" data-sv-act="lento" ${S.busy ? 'disabled' : ''}>🐢 ${L('Mi PC va lento AHORA', 'My PC is slow RIGHT NOW')}</button>`;
  if (!r) return `<div class="card sv-lento"><div class="grow"><b>${L('¿Va lento justo ahora?', 'Slow right now?')}</b><p class="meta">${L('Mido durante unos segundos qué está gastando tu PC y te digo el culpable. No cambia nada.', 'I measure for a few seconds what your PC is spending on and tell you the culprit. Changes nothing.')}</p></div>${boton}</div>`;
  const conocido = (n) => LENTO_CONOCIDOS.find(([re]) => re.test(n));
  const fila = (g, que) => {
    const c = conocido(g.nombre);
    const nombre = esc(g.descripcion || g.nombre);
    const dato = que === 'cpu' ? `${Math.round(g.cpu)}% ${L('del procesador', 'of the CPU')}` : fmtBytes(g.ramMax) + ' ' + L('de memoria', 'of memory');
    const cerrar = !g.windows && !g.critico && !c ? `<button class="btn small" data-sv-cerrar="${esc(g.nombre)}">${L('Cerrar', 'Close')}</button>` : '';
    return `<div class="row"><div class="grow"><b>${nombre}</b> · <span class="meta">${dato}${g.cantidad > 1 ? ` · ${g.cantidad} ${L('ventanas/procesos', 'windows/processes')}` : ''}</span>
      ${c ? `<div class="sv-porque">💡 ${L(...c[1])} ${L(...c[2])}</div>` : g.windows ? `<div class="sv-porque">🪟 ${L('Es parte de Windows: mejor no tocarlo.', 'It is part of Windows: better leave it.')}</div>` : ''}</div>${cerrar}</div>`;
  };
  const apretado = r.ramUso > 0.85, ocupado = r.cpuMedia > 80;
  const veredicto = apretado && ocupado ? L('La memoria está casi llena y el procesador va a tope.', 'Memory is almost full and the CPU is maxed out.')
    : apretado ? L(`La memoria está casi llena (${Math.round(r.ramUso * 100)}%). Cuando se llena, Windows usa el disco y todo se traba.`, `Memory is almost full (${Math.round(r.ramUso * 100)}%). When it fills up, Windows uses the disk and everything stutters.`)
    : ocupado ? L(`El procesador va muy cargado (${Math.round(r.cpuMedia)}%).`, `The CPU is very busy (${Math.round(r.cpuMedia)}%).`)
    : L(`Ahora mismo está tranquilo: procesador al ${Math.round(r.cpuMedia)}% y memoria al ${Math.round(r.ramUso * 100)}%. Si va lento, revisa los ajustes de abajo.`, `It is calm right now: CPU at ${Math.round(r.cpuMedia)}% and memory at ${Math.round(r.ramUso * 100)}%. If it feels slow, check the tweaks below.`);
  return `<div class="card sv-lento hecho"><div class="sv-lento-head"><div class="grow"><b>${apretado || ocupado ? '🔥' : '✅'} ${veredicto}</b></div>${boton}</div>
    ${r.porCpu.length ? `<h4>${L('Lo que más usa el procesador', 'Top CPU users')}</h4><div class="list">${r.porCpu.map((g) => fila(g, 'cpu')).join('')}</div>` : ''}
    <h4>${L('Lo que más memoria ocupa', 'Top memory users')}</h4><div class="list">${r.porRam.map((g) => fila(g, 'ram')).join('')}</div>
    <p class="meta">${L('Cerrar un programa es como pulsar su X: si tenías algo sin guardar, guárdalo antes.', 'Closing a program is like pressing its X: save your work first.')}</p></div>`;
}
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest?.('[data-sv-cerrar]'); if (!b || !S.lento) return;
  const g = [...S.lento.porCpu, ...S.lento.porRam].find((x) => x.nombre === b.dataset.svCerrar); if (!g) return;
  if (!confirm(L(`¿Cerrar ${g.descripcion || g.nombre}? Si tienes algo sin guardar ahí, guárdalo antes.`, `Close ${g.descripcion || g.nombre}? Save any unsaved work there first.`))) return;
  const r = obj(await rl.run('procesos', { accion: 'terminar', nombre: g.nombre, pids: g.pids }).catch((e) => ({ ok: false, mensaje: cleanErr(e) })));
  if (r.ok) { toast(L(`${g.descripcion || g.nombre} cerrado.`, `${g.descripcion || g.nombre} closed.`)); S.lento.porCpu = S.lento.porCpu.filter((x) => x !== g); S.lento.porRam = S.lento.porRam.filter((x) => x !== g); render(); }
  else toast(L('No se pudo cerrar: ', 'Could not close: ') + (r.mensaje || ''), 'err');
});

// En "Deshacer y cuarentena": los ajustes de velocidad que están puestos, con un botón para quitarlos todos
function svDeshacerHTML() {
  const hechos = (S.segunda?.mejoras || []).filter((m) => m.tipo === 'ajuste' && m.aplicado && m.id !== 'paginacion' && SEGUNDA[m.id]);
  if (!S.segunda) { setTimeout(() => loadSegunda().then(() => { if (S.view === 'deshacer') render(); }).catch(() => {}), 0); return ''; }
  if (!hechos.length) return '';
  return `<h2>${L('Ajustes de velocidad (Segunda vida)', 'Speed tweaks (Second life)')}</h2><div class="card"><p class="meta" style="margin-top:0">${L('Están puestos y se pueden quitar cuando quieras: vuelven a como estaban antes.', 'They are on and can be removed any time: they go back to how they were.')}</p>
    <ul class="sv-hechos">${hechos.map((m) => `<li>${SEGUNDA[m.id][0]} ${L(SEGUNDA[m.id][1], SEGUNDA[m.id][2])}</li>`).join('')}</ul>
    <button class="btn" data-sv-act="quitarTodo" ${S.busy ? 'disabled' : ''}>${L('Quitar todos los ajustes de velocidad', 'Remove all speed tweaks')}</button> <button class="btn ghost" data-nav="segunda">${L('Ir a Segunda vida', 'Go to Second life')}</button></div>`;
}
