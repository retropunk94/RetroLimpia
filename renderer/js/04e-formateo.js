'use strict';
// ============================================================ Asistente "Acabo de formatear"
// Una lista de pasos en orden, explicada para alguien que no sabe nada de ordenadores.
// Programas: solo los imprescindibles y conocidos, instalados en silencio con winget (oficial de Microsoft).
// Todo es gratis, oficial y verificado en winget (nada de "optimizadores" milagro ni programas con publicidad).
const CATALOGO = [
  ['Navegador', 'Browser', [
    ['Brave.Brave', 'Brave', '🦁', 'Para entrar a internet, como Google Chrome, pero bloquea los anuncios y va más rápido. Si ya usas otro navegador, no hace falta.', 'To browse the internet, like Google Chrome, but it blocks ads and is faster. If you already use another browser, skip it.'],
    ['Mozilla.Firefox', 'Firefox', '🦊', 'Navegador de una fundación sin ánimo de lucro, muy respetuoso con tu privacidad.', 'Browser from a non-profit foundation, very respectful of your privacy.'],
    ['Google.Chrome', 'Google Chrome', '🌐', 'El navegador más usado. Si usas mucho Gmail o YouTube con tu cuenta de Google, es cómodo.', 'The most used browser. Handy if you use Gmail or YouTube with your Google account a lot.']]],
  ['Hablar con gente', 'Talk to people', [
    ['Discord.Discord', 'Discord', '💬', 'Chat de texto y de voz con amigos y comunidades. Muy usado para jugar en grupo.', 'Text and voice chat with friends and communities. Popular for gaming together.'],
    ['9NKSQGP7F2NH', 'WhatsApp', '📱', 'Tu WhatsApp del móvil, en la pantalla grande del PC.', 'Your phone WhatsApp, on the big PC screen.', 'msstore'],
    ['Telegram.TelegramDesktop', 'Telegram', '✈️', 'Mensajería rápida, con grupos enormes y archivos grandes.', 'Fast messaging, with huge groups and big files.'],
    ['Zoom.Zoom', 'Zoom', '🎥', 'Videollamadas para clases o trabajo. Instálalo solo si te lo piden.', 'Video calls for school or work. Install it only if you need it.']]],
  ['Jugar', 'Games', [
    ['Valve.Steam', 'Steam', '🎮', 'La tienda de juegos más grande de PC. Aquí están tus juegos comprados.', 'The biggest PC game store. Your purchased games are here.'],
    ['EpicGames.EpicGamesLauncher', 'Epic Games', '🎁', 'Tienda de juegos (Fortnite) que regala juegos gratis cada semana.', 'Game store (Fortnite) with free games every week.'],
    ['ElectronicArts.EADesktop', 'EA app', '⚽', 'Para juegos de EA: FC (FIFA), Battlefield, Los Sims...', 'For EA games: FC (FIFA), Battlefield, The Sims...'],
    ['Ubisoft.Connect', 'Ubisoft Connect', '🗡️', 'Para juegos de Ubisoft: Assassin\'s Creed, Far Cry...', 'For Ubisoft games: Assassin\'s Creed, Far Cry...'],
    ['GOG.Galaxy', 'GOG Galaxy', '🌌', 'Tienda de juegos sin protecciones, con muchos clásicos.', 'DRM-free game store with lots of classics.'],
    ['Blizzard.BattleNet', 'Battle.net', '❄️', 'Para juegos de Blizzard: World of Warcraft, Diablo, Overwatch, Call of Duty.', 'For Blizzard games: World of Warcraft, Diablo, Overwatch, Call of Duty.'],
    ['Playnite.Playnite', 'Playnite', '🕹️', 'Junta todos tus juegos de todas las tiendas en una sola biblioteca bonita.', 'Puts all your games from every store in one nice library.']]],
  ['Para que los juegos abran', 'So games can start', [
    ['Microsoft.VCRedist.2015+.x64', 'Visual C++ (Microsoft)', '🧱', 'Piezas que casi todos los juegos necesitan. Si falta, salen errores como "falta MSVCP140.dll".', 'Parts almost every game needs. Without it you get errors like "MSVCP140.dll is missing".'],
    ['Microsoft.DotNet.DesktopRuntime.8', '.NET Desktop (Microsoft)', '🧩', 'Lo piden muchos programas y lanzadores modernos para poder abrirse.', 'Many modern programs and launchers need it to open.']]],
  ['Ver cómo va tu PC', 'Check how your PC is doing', [
    ['Guru3D.Afterburner', 'MSI Afterburner', '📈', 'Muestra FPS, temperaturas y uso de la gráfica mientras juegas. Sirve con cualquier marca.', 'Shows FPS, temperatures and GPU usage while you play. Works with any brand.'],
    ['REALiX.HWiNFO', 'HWiNFO', '🌡️', 'Todos los sensores del PC: temperaturas, voltajes y velocidad de los ventiladores.', 'Every PC sensor: temperatures, voltages and fan speeds.'],
    ['CrystalDewWorld.CrystalDiskInfo', 'CrystalDiskInfo', '💿', 'Te avisa si un disco está empezando a fallar, antes de perder tus cosas.', 'Warns you if a drive is starting to fail, before you lose your stuff.']]],
  ['Crear contenido', 'Create content', [
    ['OBSProject.OBSStudio', 'OBS Studio', '🔴', 'Para grabar la pantalla o hacer directos en Twitch, YouTube o TikTok.', 'To record your screen or stream on Twitch, YouTube or TikTok.'],
    ['KDE.Kdenlive', 'Kdenlive', '🎞️', 'Editor de vídeo completo y gratis: cortes, textos, transiciones.', 'Full free video editor: cuts, titles, transitions.'],
    ['Audacity.Audacity', 'Audacity', '🎙️', 'Graba y limpia tu voz: quita ruido, corta y mejora el audio.', 'Record and clean your voice: remove noise, cut and improve audio.'],
    ['GIMP.GIMP.3', 'GIMP', '🖌️', 'Editar fotos y hacer miniaturas, como Photoshop pero gratis.', 'Edit photos and make thumbnails, like Photoshop but free.'],
    ['KDE.Krita', 'Krita', '🎨', 'Para dibujar y pintar en digital, ideal con tableta.', 'For digital drawing and painting, great with a tablet.'],
    ['Inkscape.Inkscape', 'Inkscape', '✒️', 'Logos, iconos y diseños que se ven nítidos a cualquier tamaño.', 'Logos, icons and designs that look sharp at any size.'],
    ['BlenderFoundation.Blender', 'Blender', '🧊', '3D profesional y gratis: modelar, animar y renderizar.', 'Free professional 3D: model, animate and render.'],
    ['HandBrake.HandBrake', 'HandBrake', '🗜️', 'Hace los vídeos más pequeños sin que se vean peor, para compartirlos.', 'Makes videos smaller without looking worse, for sharing.']]],
  ['Música y vídeo', 'Music & video', [
    ['VideoLAN.VLC', 'VLC', '🎬', 'Abre CUALQUIER vídeo o música, aunque Windows diga que no puede. Imprescindible.', 'Plays ANY video or music, even when Windows says it cannot. A must.'],
    ['9NCBCSZSJRSB', 'Spotify', '🎵', 'Música y pódcasts. Tiene versión gratis con anuncios.', 'Music and podcasts. Has a free version with ads.', 'msstore']]],
  ['Estudiar y trabajar', 'Study & work', [
    ['TheDocumentFoundation.LibreOffice', 'LibreOffice', '📝', 'Como Word, Excel y PowerPoint, pero gratis. Abre los archivos de Office.', 'Like Word, Excel and PowerPoint, but free. Opens Office files.'],
    ['ONLYOFFICE.DesktopEditors', 'ONLYOFFICE', '📊', 'Otra alternativa gratis a Office, con un aspecto muy parecido al de Microsoft.', 'Another free Office alternative that looks very much like Microsoft’s.'],
    ['Obsidian.Obsidian', 'Obsidian', '🗒️', 'Apuntes que se enlazan entre sí, guardados en tu PC.', 'Notes that link to each other, saved on your PC.'],
    ['Notion.Notion', 'Notion', '📒', 'Apuntes, tareas y proyectos en un solo sitio, sincronizado en la nube.', 'Notes, tasks and projects in one place, synced to the cloud.'],
    ['DigitalScholar.Zotero', 'Zotero', '📚', 'Guarda tus fuentes y hace la bibliografía de los trabajos sola.', 'Saves your sources and builds your bibliography automatically.'],
    ['Anki.Anki', 'Anki', '🧠', 'Tarjetas para memorizar que te preguntan justo cuando lo vas a olvidar.', 'Flashcards that quiz you right before you would forget.'],
    ['SumatraPDF.SumatraPDF', 'SumatraPDF', '📄', 'Abre PDFs al instante, mucho más ligero que Adobe Reader.', 'Opens PDFs instantly, much lighter than Adobe Reader.']]],
  ['Programar', 'Coding', [
    ['Microsoft.VisualStudioCode', 'Visual Studio Code', '💻', 'El editor de código más usado, con extensiones para cualquier lenguaje.', 'The most used code editor, with extensions for any language.'],
    ['Git.Git', 'Git', '🌿', 'Guarda el historial de tu código y súbelo a GitHub.', 'Keeps your code history and pushes it to GitHub.'],
    ['Python.Python.3.13', 'Python', '🐍', 'El lenguaje más fácil para empezar a programar.', 'The easiest language to start coding.'],
    ['OpenJS.NodeJS.LTS', 'Node.js', '🟩', 'Para programar webs y herramientas con JavaScript.', 'To build websites and tools with JavaScript.'],
    ['Notepad++.Notepad++', 'Notepad++', '📃', 'Un Bloc de notas con superpoderes, ligerísimo.', 'A Notepad with superpowers, super light.']]],
  ['Útiles para todos los días', 'Everyday tools', [
    ['7zip.7zip', '7-Zip', '🗜️', 'Abre archivos comprimidos (.zip, .rar, .7z) que te descargas. Imprescindible.', 'Opens compressed files (.zip, .rar, .7z) you download. A must.'],
    ['voidtools.Everything', 'Everything', '🔎', 'Encuentra cualquier archivo del PC al instante, mientras escribes.', 'Finds any file on your PC instantly, as you type.'],
    ['ShareX.ShareX', 'ShareX', '📸', 'Capturas de pantalla y grabaciones cortas con una tecla.', 'Screenshots and short recordings with one key.'],
    ['Microsoft.PowerToys', 'PowerToys', '🧰', 'Herramientas extra de Microsoft: cambiar tamaño de fotos, selector de colores, atajos...', 'Extra Microsoft tools: resize photos, color picker, shortcuts...'],
    ['Bitwarden.Bitwarden', 'Bitwarden', '🔐', 'Guarda todas tus contraseñas con una sola clave maestra. Gratis y de código abierto.', 'Keeps all your passwords behind one master password. Free and open source.'],
    ['LocalSend.LocalSend', 'LocalSend', '📲', 'Pasa fotos y archivos entre el móvil y el PC por tu wifi, sin cables ni nube.', 'Send photos and files between phone and PC over your wifi, no cables or cloud.'],
    ['Ditto.Ditto', 'Ditto', '📋', 'Recuerda todo lo que copias para pegarlo después.', 'Remembers everything you copy so you can paste it later.']]]
];
// Paquetes por tipo de persona: marcan de golpe lo que suele necesitar (luego quitas o añades lo que quieras)
const PERFILES = [
  ['basico', '🙂', 'Lo básico', 'The basics', 'Navegar, ver vídeos, abrir PDFs y archivos comprimidos.', 'Browse, watch videos, open PDFs and compressed files.',
    ['Brave.Brave', 'VideoLAN.VLC', '7zip.7zip', 'SumatraPDF.SumatraPDF', 'TheDocumentFoundation.LibreOffice']],
  ['gamer', '🎮', 'Gamer', 'Gamer', 'Tiendas de juegos, lo que los juegos necesitan para abrir y ver FPS y temperaturas.', 'Game stores, what games need to start, and FPS and temperatures.',
    ['Valve.Steam', 'EpicGames.EpicGamesLauncher', 'Discord.Discord', 'Microsoft.VCRedist.2015+.x64', 'Microsoft.DotNet.DesktopRuntime.8', 'Guru3D.Afterburner', 'VideoLAN.VLC', '7zip.7zip']],
  ['creador', '🎬', 'Creador de contenido', 'Content creator', 'Grabar, hacer directos, editar vídeo, audio y miniaturas.', 'Record, stream, edit video, audio and thumbnails.',
    ['OBSProject.OBSStudio', 'KDE.Kdenlive', 'Audacity.Audacity', 'GIMP.GIMP.3', 'HandBrake.HandBrake', 'ShareX.ShareX', 'VideoLAN.VLC', '7zip.7zip']],
  ['estudiante', '📚', 'Estudiante', 'Student', 'Trabajos, apuntes, bibliografía, memorizar y clases en línea.', 'Assignments, notes, bibliography, memorizing and online classes.',
    ['TheDocumentFoundation.LibreOffice', 'Obsidian.Obsidian', 'DigitalScholar.Zotero', 'Anki.Anki', 'SumatraPDF.SumatraPDF', 'Zoom.Zoom', '7zip.7zip']],
  ['oficina', '💼', 'Oficina y productividad', 'Office & productivity', 'Documentos, contraseñas seguras, videollamadas y encontrar todo rápido.', 'Documents, safe passwords, video calls and finding everything fast.',
    ['ONLYOFFICE.DesktopEditors', 'Bitwarden.Bitwarden', 'Zoom.Zoom', 'SumatraPDF.SumatraPDF', 'Microsoft.PowerToys', 'voidtools.Everything', 'Ditto.Ditto', '7zip.7zip']],
  ['programador', '💻', 'Programador', 'Developer', 'Editor de código, Git, Python y Node listos para empezar.', 'Code editor, Git, Python and Node ready to go.',
    ['Microsoft.VisualStudioCode', 'Git.Git', 'Python.Python.3.13', 'OpenJS.NodeJS.LTS', 'Notepad++.Notepad++', 'Microsoft.PowerToys', 'voidtools.Everything', '7zip.7zip']],
];
const IMPRESCINDIBLES = new Set(['VideoLAN.VLC', '7zip.7zip']);
const FORM_GPU = [['NVIDIA', 'https://www.nvidia.com/es-es/software/nvidia-app/'], ['AMD', 'https://www.amd.com/es/support/download/drivers.html'], ['Intel', 'https://www.intel.es/content/www/es/es/support/detect.html']];
const PASOS = [
  ['drivers', '🔌', 'Drivers', 'Drivers', 'Son los "traductores" entre Windows y tus piezas (sonido, wifi, tarjeta gráfica). Tras formatear suelen faltar o ser viejos.', 'They are the "translators" between Windows and your parts (sound, wifi, graphics). After a format they are often missing or old.'],
  ['windows', '🔄', 'Actualizaciones de Windows', 'Windows updates', 'Parches de seguridad y mejoras. Un PC recién formateado suele tener muchas pendientes.', 'Security patches and improvements. A freshly formatted PC usually has many pending.'],
  ['programas', '📦', 'Tus programas', 'Your programs', 'Marca los que quieras y se instalan solos, sin anuncios ni "siguiente, siguiente".', 'Tick what you want and they install by themselves, no ads or "next, next".'],
  ['bloatware', '🗑️', 'Quitar lo que trae Windows y no usas', 'Remove Windows extras you do not use', 'Juegos y apps de prueba que vienen preinstalados. Tú decides cuáles quitar.', 'Trial games and apps that come preinstalled. You decide which to remove.'],
  ['privacidad', '🛡️', 'Apagar anuncios y envío de datos', 'Turn off ads and data sharing', 'Con un clic. Todo se puede volver a encender en la pestaña Privacidad.', 'One click. Everything can be turned back on in the Privacy tab.'],
  ['comodo', '✨', 'Ajustes cómodos', 'Comfort settings', 'Pequeños cambios que hacen Windows más fácil de usar.', 'Small changes that make Windows easier to use.'],
  ['punto', '💾', 'Guardar este momento', 'Save this moment', 'Crea un punto de restauración: si algún día algo se rompe, puedes volver a este PC recién configurado.', 'Creates a restore point: if something ever breaks, you can go back to this freshly set-up PC.']
];

function formPerfilesHTML() {
  const on = S.formPerfiles || new Set();
  return `<div class="pf-perfiles"><div class="meta">${L('¿Para qué usas el PC? Elige uno o varios y marco lo que suele hacer falta. Todo es gratis y oficial.', 'What do you use the PC for? Pick one or more and I tick what is usually needed. Everything is free and official.')}</div>
    <div class="pf-chips">${PERFILES.map(([id, emo, es, en, des, den, ids]) => `<button class="pf-chip ${on.has(id) ? 'on' : ''}" data-form-perfil="${id}" aria-pressed="${on.has(id)}" title="${esc(L(des, den))}"><span>${emo}</span>${L(es, en)}<small>${ids.length}</small></button>`).join('')}</div></div>`;
}
function formPerfil(id) {
  const on = S.formPerfiles = S.formPerfiles || new Set(), sel = formSel();
  const ids = (PERFILES.find((p) => p[0] === id) || [])[6] || [];
  if (on.has(id)) {
    on.delete(id);
    const siguen = new Set([...on].flatMap((k) => PERFILES.find((p) => p[0] === k)[6]));
    ids.forEach((x) => { if (!siguen.has(x) && !IMPRESCINDIBLES.has(x)) sel.delete(x); });
  } else { on.add(id); ids.forEach((x) => sel.add(x)); }
  render();
}
document.addEventListener('click', (ev) => { const b = ev.target.closest?.('[data-form-perfil]'); if (b) formPerfil(b.dataset.formPerfil); });
function formSel() { if (!S.formSel) S.formSel = new Set(IMPRESCINDIBLES); return S.formSel; }
function formHecho() { return obj(S.settings.formateoPasos); }

function viewFormateo() {
  const hecho = formHecho(), sel = formSel();
  const nHechos = PASOS.filter(([id]) => hecho[id]).length;
  const paso = (id, ico, es, en, des, den, cuerpo) => `<div class="card paso-f ${hecho[id] ? 'hecho' : ''}"><div class="pf-head"><span class="pf-num">${hecho[id] ? '✔' : ico}</span><div class="grow"><h3>${L(es, en)}</h3><p class="meta">${L(des, den)}</p></div></div>${cuerpo}</div>`;
  const cuerpos = {
    drivers: `<div class="pf-acc"><button class="btn" data-form-ir="drivers">${L('Revisar drivers', 'Check drivers')}</button><span class="meta">${L('Tarjeta gráfica: mejor su programa oficial →', 'Graphics card: best with its official app →')}</span>${FORM_GPU.map(([n, u]) => `<button class="btn small ghost" data-open="${u}">${n}</button>`).join('')}</div>`,
    windows: `<div class="pf-acc"><button class="btn" data-form-ir="actualizaciones">${L('Buscar actualizaciones', 'Search updates')}</button></div>`,
    programas: `${formPerfilesHTML()}<div class="catalogo">${CATALOGO.map(([ces, cen, items]) => `<div class="cat"><div class="cat-t">${L(ces, cen)}</div>${items.map(([id, nombre, ico, des, den]) => `<label class="prog ${sel.has(id) ? 'on' : ''}"><input type="checkbox" class="check" data-form-prog="${id}" ${sel.has(id) ? 'checked' : ''}><span class="pi">${ico}</span><div class="grow"><b>${nombre}</b>${IMPRESCINDIBLES.has(id) ? ` <span class="badge verde">${L('Imprescindible', 'Must have')}</span>` : ''}<div class="note">${L(des, den)}</div></div></label>`).join('')}</div>`).join('')}</div>
      <div class="pf-acc"><button class="btn primary" data-act="formInstalar" ${!sel.size || S.busy ? 'disabled' : ''}>${L(`Instalar ${sel.size} programa(s)`, `Install ${sel.size} program(s)`)}</button><span class="meta">${L('Se descargan de sus webs oficiales. Lo que ya tengas instalado se salta.', 'Downloaded from their official sources. Anything already installed is skipped.')}</span></div>`,
    bloatware: `<div class="pf-acc"><button class="btn" data-form-ir="programas">${L('Ver qué trae Windows', 'See Windows extras')}</button></div>`,
    privacidad: `<div class="pf-acc"><button class="btn" data-act="formPriv" ${S.busy ? 'disabled' : ''}>${L('Apagar lo recomendado', 'Turn off the recommended')}</button></div>`,
    comodo: `<label class="row"><input type="checkbox" class="check" data-form-com="ver_extensiones" ${S.formCom === undefined || S.formCom.has('ver_extensiones') ? 'checked' : ''}><div class="grow"><b>${L('Ver la extensión de los archivos', 'Show file extensions')}</b><div class="note">${L('Verás "foto.jpg" en vez de "foto". Así distingues un virus que se hace pasar por foto ("foto.jpg.exe").', 'You will see "photo.jpg" instead of "photo". It helps spot a virus pretending to be a photo ("photo.jpg.exe").')}</div></div></label>
      <label class="row"><input type="checkbox" class="check" data-form-com="explorador_este_equipo" ${S.formCom === undefined || S.formCom.has('explorador_este_equipo') ? 'checked' : ''}><div class="grow"><b>${L('Abrir el Explorador en "Este equipo"', 'Open File Explorer in "This PC"')}</b><div class="note">${L('Al abrir las carpetas verás tus discos directamente.', 'When you open folders you see your drives directly.')}</div></div></label>
      <div class="pf-acc"><button class="btn" data-act="formComodo" ${S.busy ? 'disabled' : ''}>${L('Aplicar', 'Apply')}</button></div>`,
    punto: `<div class="pf-acc"><button class="btn" data-act="formPunto" ${S.busy ? 'disabled' : ''}>${L('Crear punto de restauración', 'Create restore point')}</button></div>`
  };
  return `<div class="view">${banners()}${head(L('Acabo de formatear', 'Fresh install'), L('¿Windows recién instalado? Sigue estos pasos en orden y en un rato tendrás el PC listo, rápido y sin basura. Puedes hacerlos cuando quieras: se recuerda lo que ya hiciste.', 'Freshly installed Windows? Follow these steps in order and your PC will be ready, fast and junk-free. Do them whenever you like: your progress is remembered.'),
    `<div class="pf-prog"><b>${nHechos}/${PASOS.length}</b> ${L('pasos hechos', 'steps done')}${nHechos ? ` <button class="link" data-act="formReset">${L('Empezar de nuevo', 'Start over')}</button>` : ''}</div>`)}
    ${progressHTML()}
    ${PASOS.map(([id, ico, es, en, des, den], i) => paso(id, `<span>${i + 1}</span>`, es, en, des, den, cuerpos[id])).join('')}
    ${nHechos === PASOS.length ? `<div class="banner good"><div class="grow">🎉 <b>${L('¡Tu PC está listo!', 'Your PC is ready!')}</b> ${L('Recién configurado, rápido y sin basura.', 'Freshly set up, fast and junk-free.')}</div></div>` : ''}</div>`;
}

async function formMarcar(id) {
  S.settings = await rl.setSettings({ formateoPasos: { ...formHecho(), [id]: true } });
  if (PASOS.every(([p]) => S.settings.formateoPasos[p])) retroReacciona('feliz', L('¡PC listo! 🎉', 'PC ready! 🎉'), 6000);
}

function formInstalar() {
  const items = CATALOGO.flatMap((c) => c[2]).filter(([id]) => formSel().has(id)).map(([id, nombre, , , , fuente]) => ({ id, nombre, fuente: fuente || 'winget' }));
  return taskC(L('Instalando tus programas', 'Installing your programs'), async () => {
    const r = obj(await rl.run('actualizaciones', { accion: 'instalar', items }));
    if (r.sinWinget) { toast(L('Falta "Instalador de aplicación" de Microsoft. Te abro la tienda para instalarlo (es gratis) y vuelve a intentarlo.', 'Microsoft "App Installer" is missing. Opening the Store so you can install it (free), then try again.'), 'err'); rl.open('ms-windows-store://pdp/?ProductId=9NBLGGH4NNS1'); return; }
    const res = arr(r.resultados), malos = res.filter((x) => !x.ok);
    ganar('programas', res.filter((x) => x.ok && !x.yaEstaba).length);
    if (malos.length) toast(L(`Se instalaron ${res.length - malos.length} de ${res.length}. Los que fallaron puedes instalarlos desde su web.`, `${res.length - malos.length} of ${res.length} installed. Install the failed ones from their website.`), 'err');
    else toast(L(`¡Listo! ${res.length} programa(s) instalados.`, `Done! ${res.length} program(s) installed.`));
    await formMarcar('programas');
    refreshAfter('programas', 'actualizaciones');
  });
}

function formPriv() {
  const ids = PRIVACIDAD.map((x) => x[0]).filter((id) => !PRIV_OPCIONAL.has(id));
  return taskC(L('Apagando anuncios y datos', 'Turning off ads and data'), async () => {
    const r = obj(await rl.run('privacidad', { accion: 'aplicar', ids }));
    S.privacidad = null;
    const ok = arr(r.resultados).filter((x) => x.ok).length;
    if (ok < ids.length) toast(L(`Apagados ${ok} de ${ids.length}. El resto necesita abrir RetroLimpia como administrador.`, `${ok} of ${ids.length} turned off. The rest need RetroLimpia running as administrator.`), 'err');
    else toast(L('Anuncios y envío de datos apagados. Se notará del todo al reiniciar.', 'Ads and data sharing off. Fully visible after restart.'));
    ganar('anuncios', ok);
    await formMarcar('privacidad');
  });
}

function formComodo() {
  const ids = S.formCom ? [...S.formCom] : ['ver_extensiones', 'explorador_este_equipo'];
  return taskC(L('Aplicando ajustes', 'Applying settings'), async () => {
    if (ids.length) await rl.run('privacidad', { accion: 'aplicar', ids });
    toast(L('Hecho. Se nota al abrir una carpeta nueva.', 'Done. Visible when you open a new folder.'));
    await formMarcar('comodo');
  });
}

function formPunto() {
  return taskC(L('Creando punto de restauración', 'Creating restore point'), async () => {
    const r = obj(await rl.run('restauracion', { accion: 'crear', motivo: L('PC recién configurado', 'Fresh PC set up') }));
    if (r.ok === false) { toast(L('Windows no dejó crear el punto: ', 'Windows did not allow the restore point: ') + (r.mensaje || ''), 'err'); return; }
    toast(L('Guardado. Si algo se rompe, podrás volver a este momento desde "Deshacer".', 'Saved. If something breaks, you can return to this moment from "Undo".'));
    await formMarcar('punto');
    refreshAfter('cuarentena');
  });
}
