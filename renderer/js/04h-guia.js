'use strict';
// ============================================================ Guía "Explícamelo fácil"
// En cada sección, un recuadro plegable que explica a alguien que no sabe de informática qué es,
// para qué sirve, cómo usarlo paso a paso, si es seguro y qué significan las palabras raras.
// Se recuerda si lo dejaste abierto o cerrado en cada sección.

const GUIA = {
  inicio: {
    que: ['Es una revisión general de tu PC, como cuando el mecánico mira el coche antes de un viaje.', 'A general check-up of your PC, like a mechanic looking over a car before a trip.'],
    para: [['Ver de un vistazo si algo va mal: poco espacio, drivers con fallos, programas que arrancan solos, reinicios raros.', 'See at a glance if something is wrong: low space, faulty drivers, apps starting by themselves, odd restarts.'],
      ['Darte una nota del 1 al 100 para saber cómo está tu PC.', 'Give you a 1-100 score so you know how your PC is doing.']],
    pasos: [['Pulsa "Revisar mi PC" y espera (no cambia nada, solo mira).', 'Press "Check my PC" and wait (it changes nothing, it only looks).'],
      ['Lee la lista: verde es bueno, amarillo conviene mirarlo, rojo es importante.', 'Read the list: green is fine, yellow is worth a look, red is important.'],
      ['Marca lo que quieras arreglar y pulsa "Arreglar todo". Antes de tocar nada se hace un punto de restauración.', 'Tick what you want to fix and press "Fix everything". A restore point is made before anything changes.']],
    seguro: ['Revisar es 100 % seguro. Arreglar solo hace lo que tú marques y casi todo se puede deshacer desde "Deshacer y cuarentena".', 'Checking is 100% safe. Fixing only does what you tick and almost everything can be undone in "Undo and quarantine".'],
    palabras: [['Punto de restauración', 'Restore point', 'una "foto" de la configuración de Windows para volver atrás si algo sale mal.', 'a "snapshot" of Windows settings to go back if something goes wrong.']],
  },
  segunda: {
    que: ['Una puesta a punto para PCs viejitos o que van lentos: miro qué tiene tu PC y te digo qué lo frena.', 'A tune-up for old or slow PCs: I look at what your PC has and tell you what slows it down.'],
    para: [['Que Windows responda más rápido quitando adornos que gastan recursos (animaciones, transparencias, widgets).', 'Make Windows respond faster by removing frills that use resources (animations, transparency, widgets).'],
      ['Que no haya cosas trabajando a escondidas: apps en segundo plano, grabación de juegos, compartir actualizaciones.', 'Stop things working in secret: background apps, game recording, update sharing.'],
      ['Saber qué pieza mejorar si quieres gastar poco y notar mucho (memoria o un SSD).', 'Know which part to upgrade to spend little and notice a lot (memory or an SSD).']],
    pasos: [['Abre esta sección: el análisis es automático y no cambia nada.', 'Open this section: the check is automatic and changes nothing.'],
      ['Pulsa "Aplicar lo recomendado" o enciende los interruptores que quieras uno a uno.', 'Press "Apply recommended" or turn on the switches you want one by one.'],
      ['Reinicia el PC para notar todo el cambio.', 'Restart the PC to feel the full change.']],
    seguro: ['Sí. Antes de cambiar algo guardo cómo estaba; apagas el interruptor y vuelve igual. No se borra ningún archivo tuyo.', 'Yes. Before changing anything I save how it was; turn the switch off and it goes back. None of your files are deleted.'],
    palabras: [['SSD', 'SSD', 'un disco sin piezas que se mueven: muchísimo más rápido que el disco mecánico (HDD).', 'a drive with no moving parts: much faster than a mechanical drive (HDD).'],
      ['Memoria RAM', 'RAM', 'la mesa de trabajo del PC: cuanto más grande, más cosas abiertas a la vez sin que se trabe.', 'the PC’s work desk: the bigger it is, the more things open at once without lag.'],
      ['Segundo plano', 'Background', 'lo que funciona aunque no lo estés viendo.', 'things that run even when you are not looking at them.']],
  },
  programas: {
    que: ['La lista de todo lo instalado en tu PC, con lo que ocupa y si conviene quitarlo.', 'The list of everything installed on your PC, how much space it takes and whether it is worth removing.'],
    para: [['Quitar programas que no usas para ganar espacio y que el PC arranque más rápido.', 'Remove apps you do not use to free space and make the PC start faster.'],
      ['Quitar "bloatware": programas que venían de fábrica y casi nadie usa.', 'Remove "bloatware": apps that came preinstalled and almost nobody uses.']],
    pasos: [['Mira los colores: verde = se puede quitar sin miedo, amarillo = tú decides, rojo = mejor no tocar.', 'Check the colours: green = safe to remove, yellow = your call, red = better leave it.'],
      ['Marca los que quieras quitar y pulsa "Desinstalar".', 'Tick the ones you want to remove and press "Uninstall".'],
      ['Retro los mete en la trituradora uno a uno: primero su desinstalador oficial y luego busca los restos que deja.', 'Retro feeds them to the shredder one by one: first their official uninstaller, then it looks for leftovers.'],
      ['Al final verás qué se quitó y dónde.', 'At the end you will see what was removed and where.']],
    seguro: ['Los restos no se borran del todo: van a la cuarentena unos días por si algo deja de funcionar. Desinstalar un programa no se puede deshacer, pero puedes volver a instalarlo.', 'Leftovers are not deleted right away: they go to quarantine for a few days in case something stops working. Uninstalling cannot be undone, but you can install the app again.'],
    palabras: [['Bloatware', 'Bloatware', 'programas que trae el PC de fábrica y que no pediste.', 'apps that came with the PC that you never asked for.'],
      ['Restos', 'Leftovers', 'carpetas y entradas del registro que algunos programas olvidan al desinstalarse.', 'folders and registry entries some apps forget to remove when uninstalled.'],
      ['Registro de Windows', 'Windows registry', 'la gran agenda donde Windows y los programas apuntan su configuración.', 'the big notebook where Windows and apps write down their settings.']],
  },
  limpieza: {
    que: ['Busca archivos basura que se acumulan solos: temporales, cachés, restos de actualizaciones...', 'Finds junk files that pile up by themselves: temporary files, caches, update leftovers...'],
    para: [['Recuperar espacio en el disco sin borrar nada tuyo (fotos, documentos, partidas).', 'Get disk space back without deleting anything of yours (photos, documents, saves).']],
    pasos: [['Pulsa "Analizar": Retro busca con la lupa y te dice cuánto ocupa cada tipo.', 'Press "Analyse": Retro searches with the magnifier and tells you how big each type is.'],
      ['Las categorías verdes son seguras. Las otras explican qué pasa si las borras.', 'Green categories are safe. The others explain what happens if you delete them.'],
      ['Pulsa "Limpiar" y Retro barre. Si un archivo está en uso, lo salta (no se rompe nada).', 'Press "Clean" and Retro sweeps. Files in use are skipped (nothing breaks).']],
    seguro: ['Solo toca carpetas de basura conocidas. Lo que se borra son copias que se vuelven a crear solas si hacen falta; por eso no va a la cuarentena.', 'It only touches known junk folders. What gets deleted are copies that are recreated automatically if needed, so they do not go to quarantine.'],
    palabras: [['Caché', 'Cache', 'copias guardadas para que algo cargue más rápido; se pueden borrar y se rehacen solas.', 'saved copies that make things load faster; they can be deleted and are rebuilt by themselves.'],
      ['Archivos temporales', 'Temporary files', 'archivos que los programas crean mientras trabajan y a veces olvidan borrar.', 'files apps create while working and sometimes forget to delete.']],
  },
  arranque: {
    que: ['Los programas que se abren solos cada vez que enciendes el PC.', 'The apps that open by themselves every time you turn on the PC.'],
    para: [['Que Windows arranque antes y quede más memoria libre para lo que sí usas.', 'Make Windows start faster and leave more free memory for what you actually use.']],
    pasos: [['Mira la recomendación de cada uno: "Puedes desactivarlo" o "Mejor dejarlo".', 'Check the recommendation for each: "You can turn it off" or "Better keep it".'],
      ['Usa el interruptor para desactivar los que no necesitas al encender.', 'Use the switch to turn off the ones you do not need at start-up.'],
      ['Reinicia el PC cuando quieras para notar la diferencia.', 'Restart the PC whenever you like to notice the difference.']],
    seguro: ['Desactivar no borra ni desinstala nada: el programa sigue ahí y lo puedes abrir cuando quieras. Con el mismo interruptor lo vuelves a activar.', 'Turning off does not delete or uninstall anything: the app is still there and you can open it any time. The same switch turns it back on.'],
    palabras: [['Arranque', 'Start-up', 'el momento en que Windows se enciende y carga lo necesario.', 'the moment Windows starts and loads what it needs.']],
  },
  privacidad: {
    que: ['Interruptores para apagar anuncios, sugerencias y datos que Windows envía sobre cómo lo usas.', 'Switches to turn off ads, suggestions and the data Windows sends about how you use it.'],
    para: [['Que Windows deje de enseñarte publicidad en el menú Inicio y en la búsqueda.', 'Stop Windows showing you ads in the Start menu and search.'],
      ['Enviar menos datos opcionales a Microsoft.', 'Send less optional data to Microsoft.']],
    pasos: [['Lee la explicación de cada interruptor.', 'Read the explanation of each switch.'],
      ['Apaga los que no quieras y pulsa "Aplicar".', 'Turn off what you do not want and press "Apply".']],
    seguro: ['No borra nada tuyo. Todo se guarda antes de cambiarlo y se puede volver a encender con un clic.', 'Nothing of yours is deleted. Everything is saved before changing and can be turned back on with one click.'],
    palabras: [['Telemetría', 'Telemetry', 'información de uso que Windows manda a Microsoft.', 'usage information Windows sends to Microsoft.']],
  },
  juego: {
    que: ['Pone tu PC en "modo competición" mientras juegas y luego lo deja todo como estaba.', 'Puts your PC in "competition mode" while you play and then puts everything back.'],
    para: [['Más rendimiento: plan de energía al máximo y menos programas molestando.', 'More performance: maximum power plan and fewer apps getting in the way.'],
      ['Sin notificaciones que te saquen del juego.', 'No notifications pulling you out of the game.']],
    pasos: [['Elige la fuerza: Suave, Equilibrado o A tope.', 'Choose the strength: Gentle, Balanced or Full.'],
      ['Marca qué programas cerrar mientras juegas (OBS, Discord y Steam nunca se tocan).', 'Tick which apps to close while you play (OBS, Discord and Steam are never touched).'],
      ['Pulsa "Activar Modo Juego". Al terminar, pulsa "Terminé de jugar: restaurar".', 'Press "Turn on Game Mode". When you finish, press "Done playing: restore".']],
    seguro: ['Todo lo que cambia se apunta antes. Si se apaga el PC a mitad, al volver el botón de restaurar sigue ahí. Si algo no se pudo restaurar, "Restauración de emergencia" lo reintenta.', 'Everything it changes is noted first. If the PC turns off midway, the restore button is still there when you come back. If something could not be restored, "Emergency restore" tries again.'],
    palabras: [['Plan de energía', 'Power plan', 'cómo reparte Windows la potencia entre ahorrar batería y rendir más.', 'how Windows balances saving power against performance.']],
  },
  formateo: {
    que: ['Una lista guiada de lo que conviene hacer después de instalar Windows desde cero.', 'A guided list of what to do after installing Windows from scratch.'],
    para: [['No olvidarte de nada: drivers, actualizaciones, programas básicos, privacidad.', 'Not forget anything: drivers, updates, basic apps, privacy.']],
    pasos: [['Sigue los pasos en orden; cada uno explica por qué es importante.', 'Follow the steps in order; each one explains why it matters.'],
      ['Ve marcando los que termines. RetroLimpia se acuerda de por dónde ibas.', 'Tick them off as you go. RetroLimpia remembers where you were.']],
    seguro: ['Cada paso te pide confirmación antes de hacer algo.', 'Each step asks for confirmation before doing anything.'],
    palabras: [['Formatear', 'Format / reinstall', 'borrar el disco e instalar Windows de nuevo, como recién comprado.', 'wipe the disk and install Windows again, like new.']],
  },
  hardware: {
    que: ['Una ficha de tu PC: procesador, memoria, discos, gráfica, temperaturas y salud de los discos.', 'A spec sheet of your PC: processor, memory, disks, graphics, temperatures and disk health.'],
    para: [['Saber qué tienes (útil para comprar juegos o piezas compatibles).', 'Know what you have (useful when buying games or compatible parts).'],
      ['Ver si un disco empieza a fallar antes de perder datos.', 'See if a disk is starting to fail before you lose data.']],
    pasos: [['Solo mira: aquí no se cambia nada.', 'Just look: nothing is changed here.'],
      ['Si un disco sale con aviso, haz copia de tus cosas importantes cuanto antes.', 'If a disk shows a warning, back up your important files as soon as possible.']],
    seguro: ['Es solo lectura. Las temperaturas dependen de los sensores de tu PC; en algunos no se pueden leer.', 'It is read-only. Temperatures depend on your PC sensors; on some PCs they cannot be read.'],
    palabras: [['RAM', 'RAM', 'la memoria de trabajo: más RAM = más programas abiertos a la vez sin ir lento.', 'working memory: more RAM = more apps open at once without slowing down.'],
      ['SSD / HDD', 'SSD / HDD', 'tipos de disco. El SSD es mucho más rápido que el HDD (disco de platos).', 'types of disk. An SSD is much faster than an HDD (spinning disk).']],
  },
  drivers: {
    que: ['Los drivers son los "traductores" entre Windows y cada pieza de tu PC (gráfica, sonido, wifi...).', 'Drivers are the "translators" between Windows and each part of your PC (graphics, sound, wifi...).'],
    para: [['Detectar piezas que no funcionan o a las que les falta su driver.', 'Detect parts that are not working or are missing their driver.'],
      ['Instalar drivers nuevos solo desde fuentes oficiales: Windows Update o la web de tu marca.', 'Install new drivers only from official sources: Windows Update or your brand website.']],
    pasos: [['Mira el resumen de arriba: si todo está en verde, no hace falta tocar nada.', 'Check the summary at the top: if all is green, nothing needs touching.'],
      ['Si un dispositivo falla, pulsa "Intentar arreglar" (lo reinicia y lo vuelve a detectar).', 'If a device fails, press "Try to fix" (it restarts it and detects it again).'],
      ['Si le falta el driver, sigue el botón a Windows Update o a la web oficial de tu marca.', 'If its driver is missing, follow the button to Windows Update or your brand official website.']],
    seguro: ['Nunca se descargan drivers de webs raras. Antes de cambiar uno se hace un punto de restauración y puedes guardar una copia de todos tus drivers.', 'Drivers are never downloaded from random websites. A restore point is made before changing one and you can back up all your drivers.'],
    palabras: [['Código 10 / 28 / 43', 'Code 10 / 28 / 43', 'números con los que Windows dice por qué una pieza no funciona (28 = le falta el driver).', 'numbers Windows uses to say why a part is not working (28 = driver missing).']],
  },
  actualizaciones: {
    que: ['Actualiza Windows y tus programas desde un solo sitio.', 'Updates Windows and your apps from one place.'],
    para: [['Tener los arreglos de seguridad y de fallos más recientes.', 'Get the latest security and bug fixes.']],
    pasos: [['Pulsa "Buscar": puede tardar 1-3 minutos porque pregunta a Windows Update.', 'Press "Search": it can take 1-3 minutes because it asks Windows Update.'],
      ['Elige qué actualizar o pulsa "Actualizar todo".', 'Choose what to update or press "Update all".'],
      ['Algunas actualizaciones piden reiniciar: hazlo cuando te venga bien.', 'Some updates ask for a restart: do it when it suits you.']],
    seguro: ['Las actualizaciones "de vista previa" (en pruebas) no se instalan solas. Algunos programas se actualizan por su cuenta y RetroLimpia lo detecta.', 'Preview (test) updates are not installed automatically. Some apps update themselves and RetroLimpia detects that.'],
    palabras: [['WinGet', 'WinGet', 'el "instalador oficial" de programas que trae Windows.', 'the official app installer built into Windows.']],
  },
  procesos: {
    que: ['Lo que está funcionando ahora mismo en tu PC y cuánta memoria y procesador gasta.', 'What is running on your PC right now and how much memory and processor it uses.'],
    para: [['Encontrar qué programa hace que el PC vaya lento.', 'Find which app is making the PC slow.']],
    pasos: [['Ordena por memoria o por procesador para ver los que más gastan arriba.', 'Sort by memory or processor to see the heaviest at the top.'],
      ['Si uno se colgó, puedes cerrarlo (lo de Windows está protegido).', 'If one froze, you can close it (Windows parts are protected).']],
    seguro: ['Cerrar un programa es como cerrarlo con la X: si tenías algo sin guardar, se pierde.', 'Closing an app is like closing it with the X: anything unsaved is lost.'],
    palabras: [['Proceso', 'Process', 'un programa (o una parte de él) que está funcionando.', 'an app (or part of one) that is running.'],
      ['CPU', 'CPU', 'el procesador, el "cerebro" del PC.', 'the processor, the "brain" of the PC.']],
  },
  deshacer: {
    que: ['Tu red de seguridad: aquí se guarda lo que RetroLimpia quitó por si quieres recuperarlo.', 'Your safety net: what RetroLimpia removed is kept here in case you want it back.'],
    para: [['Recuperar restos que fueron a la cuarentena.', 'Bring back leftovers that went to quarantine.'],
      ['Volver a un punto de restauración de Windows si algo dejó de funcionar.', 'Go back to a Windows restore point if something stopped working.'],
      ['Quitar de golpe los ajustes de velocidad de Segunda vida.', 'Remove all Second life speed tweaks at once.']],
    pasos: [['Busca el lote por fecha y motivo.', 'Find the batch by date and reason.'],
      ['Pulsa "Restaurar" y Retro lo devuelve a su sitio.', 'Press "Restore" and Retro puts it back.']],
    seguro: ['La cuarentena se vacía sola pasados los días que elijas en Ajustes.', 'Quarantine empties itself after the days you choose in Settings.'],
    palabras: [['Cuarentena', 'Quarantine', 'una carpeta donde se guarda lo quitado unos días antes de borrarlo del todo.', 'a folder where removed items are kept for a few days before being deleted for good.']],
  },
  ajustes: {
    que: ['Cómo se comporta RetroLimpia: idioma, avisos, inicio con Windows, Retro, Modo ligero...', 'How RetroLimpia behaves: language, alerts, start with Windows, Retro, light mode...'],
    para: [['Adaptar el programa a tu PC y a tu gusto.', 'Adapt the app to your PC and your taste.']],
    pasos: [['El Modo ligero hace que gaste menos en PCs modestos.', 'Light mode makes it use less on modest PCs.'],
      ['"Iniciar con Windows" permite revisiones programadas desde la bandeja (junto al reloj).', '"Start with Windows" allows scheduled check-ups from the tray (next to the clock).']],
    seguro: ['Nada de aquí cambia Windows: solo cómo funciona RetroLimpia.', 'Nothing here changes Windows: only how RetroLimpia works.'],
    palabras: [['Bandeja del sistema', 'System tray', 'los iconos pequeños junto al reloj de Windows.', 'the small icons next to the Windows clock.']],
  },
};

function guiaHTML(view) {
  const g = GUIA[view];
  if (!g || S.settings.guiaOculta) return '';
  // La primera vez que entras a una sección la guía sale abierta; después, plegada (salvo que la abras tú)
  const est = (S.guiaAbierta ??= JSON.parse(localStorage.rlGuia || '{}'));
  S.guiaPrimera = S.guiaPrimera || {};
  if (est[view] === undefined) {
    S.guiaPrimera[view] = !S.settings.modoExperto;   // abierta durante esta visita
    S.guiaAbierta = { ...est, [view]: false };
    try { localStorage.rlGuia = JSON.stringify(S.guiaAbierta); } catch {}
  }
  const abierta = S.guiaPrimera[view] ?? S.guiaAbierta[view];
  const li = (pares) => pares.map(([es, en]) => `<li>${esc(L(es, en))}</li>`).join('');
  const pal = (g.palabras || []).map(([es, en, des, den]) => `<dt>${esc(L(es, en))}</dt><dd>${esc(L(des, den))}</dd>`).join('');
  return `<details class="guia" data-guia="${esc(view)}" ${abierta ? 'open' : ''}>
    <summary>📘 ${L('Explícamelo fácil', 'Explain it simply')}<span class="meta">${esc(L(...g.que))}</span></summary>
    <div class="guia-cuerpo">
      <div><h4>${L('¿Para qué sirve?', 'What is it for?')}</h4><ul>${li(g.para)}</ul></div>
      <div><h4>${L('Paso a paso', 'Step by step')}</h4><ol>${li(g.pasos)}</ol></div>
      <div><h4>${L('¿Es seguro?', 'Is it safe?')}</h4><p>${esc(L(...g.seguro))}</p></div>
      ${pal ? `<div><h4>${L('Palabras que verás', 'Words you will see')}</h4><dl>${pal}</dl></div>` : ''}
    </div>
    <div class="guia-pie"><button class="link" data-act="guiaOcultar">${L('No volver a mostrar estas guías', 'Do not show these guides again')}</button></div>
  </details>`;
}
// Recordar si cada guía quedó abierta o cerrada
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (!(d instanceof HTMLElement) || !d.matches('details[data-guia]')) return;
  if (S.guiaPrimera) delete S.guiaPrimera[d.dataset.guia];
  S.guiaAbierta = { ...(S.guiaAbierta || {}), [d.dataset.guia]: d.open };
  try { localStorage.rlGuia = JSON.stringify(S.guiaAbierta); } catch {}
}, true);
