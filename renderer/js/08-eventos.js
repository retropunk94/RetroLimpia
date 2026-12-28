'use strict';
// ============================================================ Render y eventos
function render() {
  renderNav();
  const views = { inicio: viewInicio, programas: viewProgramas, limpieza: viewLimpieza, arranque: viewArranque, privacidad: viewPrivacidad, segunda: viewSegunda, juego: viewJuego, formateo: viewFormateo, hardware: viewHardware, drivers: viewDrivers, actualizaciones: viewActualizaciones, procesos: viewProcesos, deshacer: viewDeshacer, ajustes: viewAjustes };
  const focusId = document.activeElement && ['search', 'procSearch'].includes(document.activeElement.id) ? document.activeElement.id : null;
  const caret = focusId ? document.activeElement.selectionStart : 0;
  let html;
  try { html = (views[S.view] || viewInicio)(); }
  catch (e) {
    console.error(e);
    html = `<div class="view"><div class="banner bad"><div class="grow"><b>${L('Esta pantalla tuvo un problema', 'This screen had a problem')}</b> · ${esc(e.message)}</div><button class="btn small" data-nav="inicio">${L('Volver al inicio', 'Back to start')}</button></div></div>`;
  }
  if (typeof guiaHTML === 'function') html = html.includes('<!--guia-->') ? html.replace('<!--guia-->', guiaHTML(S.view)) : html.replace('</h1>', '</h1>' + guiaHTML(S.view));
  if (S.busy && !html.includes('data-task-progress')) html = progressHTML() + html;
  $('#main').innerHTML = html;
  // En el inicio de la 6 el título está dentro de la portada: la guía va debajo de la portada, no dentro
  { const g = $('#main .s-hero .guia'); if (g) g.closest('.s-hero').after(g); }
  aplicarModoLigero(); renderRetro(); window.six?.paint();
  if (focusId) { const el = document.getElementById(focusId); if (el) { el.focus(); el.setSelectionRange(caret, caret); } }
}

document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-reveal],[data-copy],[data-monview],[data-psort],[data-pask],[data-pkill],[data-updall],[data-retry],[data-nav],[data-act],[data-win],[data-open],[data-filter],[data-folder],[data-restore],[data-wu],[data-wg],[data-pnpfix],[data-juego-quitar],[data-form-ir]');
  if (!t) return;
  if (t.dataset.formIr) { const paso = { drivers: 'drivers', actualizaciones: 'windows', programas: 'bloatware' }[t.dataset.formIr]; formMarcar(paso); S.view = t.dataset.formIr; if (S.view === 'programas') S.progFilter = 'verde'; render(); $('#main').scrollTop = 0; return; }
  if (t.dataset.juegoQuitar !== undefined) { const l = arr(S.settings.misJuegos).filter((_, i) => i !== Number(t.dataset.juegoQuitar)); S.settings = await rl.setSettings({ misJuegos: l, ...(l.length ? {} : { juegoAuto: false }) }); return render(); }
  if (t.dataset.reveal) { const ok = await rl.reveal(t.dataset.reveal); if (!ok) toast(L('Esa ubicación ya no existe (se movió a la cuarentena o se borró).', 'That location no longer exists (moved to quarantine or deleted).'), 'err'); return; }
  if (t.dataset.copy) { try { await navigator.clipboard.writeText(t.dataset.copy); toast(t.dataset.copiado || L('Ruta copiada.', 'Path copied.')); } catch { toast(t.dataset.copy); } return; }
  if (t.dataset.monview) { S.mon.view = Number(t.dataset.monview); return renderMonitor(); }
  if (t.dataset.psort) { S.procSort = t.dataset.psort; return render(); }
  if (t.dataset.pask) { S.procConfirm = t.dataset.pask; return render(); }
  if (t.dataset.pkill) {
    const g = S.procs.procesos.find((x) => x.nombre === t.dataset.pkill);
    S.procConfirm = null;
    if (!g) return render();
    const r = obj(await rl.run('procesos', { accion: 'terminar', nombre: g.nombre, pids: g.pids }));
    toast(r.ok ? L(`${g.nombre} cerrado.`, `${g.nombre} closed.`) : L(`No se pudo cerrar ${g.nombre} (puede necesitar más permisos o ser protegido).`, `Could not close ${g.nombre}.`), r.ok ? 'ok' : 'err');
    return loadProcs();
  }
  if (t.dataset.updall) { const keys = t.dataset.updall === 'wu' ? S.updates.windows.filter((x) => !x.grande && !x.opcional && x.tipo !== 'driver').map((x) => 'wu:' + x.id) : S.updates.apps.map((a) => 'wg:' + a.id); const on = !keys.every((k) => S.updSel.has(k)); keys.forEach((k) => (on ? S.updSel.add(k) : S.updSel.delete(k))); return render(); }
  if (t.dataset.retry) { delete S.failed[t.dataset.retry]; return render(); }
  if (t.dataset.win) return rl.win(t.dataset.win);
  if (t.dataset.open) return rl.open(t.dataset.open);
  if (t.dataset.folder) return rl.openFolder(t.dataset.folder);
  if (t.dataset.nav) { S.view = t.dataset.nav; render(); $('#main').scrollTop = 0; if (S.view === 'programas') refreshProgramsQuiet('entrar'); return; }
  if (t.dataset.filter) { S.progFilter = t.dataset.filter; return render(); }
  if (t.dataset.restore) {
    return taskC(L('Restaurando', 'Restoring'), async () => {
      const r = await rl.run('cuarentena', { accion: 'restaurar', id: t.dataset.restore });
      toast(r.ok ? L('Restaurado. Todo volvió a su sitio.', 'Restored. Everything is back in place.') : L('Se restauró una parte; algunos archivos estaban en uso.', 'Partly restored; some files were in use.'), r.ok ? 'ok' : 'err');
      await loadQuarantine();
      refreshAfter('programas', 'inicio', 'limpieza');
    });
  }
  if (t.dataset.pnpfix) {
    const id = t.dataset.pnpfix;
    return taskC(L('Arreglando dispositivo', 'Fixing device'), async () => {
      await restorePoint(L('Antes de arreglar un dispositivo', 'Before fixing a device'));
      const r = await arreglarDispositivo(id);
      toast(r.texto, r.ok ? 'ok' : 'err');
      refreshAfter('drivers', 'hardware');
    });
  }
  if (t.dataset.wu) {
    if (!avisoGrafica([t.dataset.wu])) return;
    return taskC(L('Instalando actualización', 'Installing update'), async () => {
      await restorePoint(L('Antes de actualizar', 'Before updating'));
      const r = await rl.run('actualizaciones', { accion: 'instalarWU', ids: [t.dataset.wu] });
      const ok = arr(r.resultados).length === 1 && r.resultados[0].id === t.dataset.wu && r.resultados[0].ok;
      if (r.reinicio) S.needsReboot = true;
      toast(ok ? L('Actualización instalada.', 'Update installed.') : L('No se confirmó la instalación. Revisa Windows Update antes de repetir.', 'Installation not confirmed. Check Windows Update before retrying.'), ok ? 'ok' : 'err');
      S.updates.windows = S.updates.windows.filter((u) => !(ok && u.id === t.dataset.wu));
      refreshAfter('actualizaciones', 'drivers', 'hardware');
    });
  }
  if (t.dataset.wg) {
    return taskC(L('Actualizando programa', 'Updating program'), async () => {
      const r = await rl.run('actualizaciones', { accion: 'winget', ids: [t.dataset.wg] });
      const ok = arr(r.resultados).length && arr(r.resultados).every((x) => x.ok);
      const fallos = await wingetResultados(r.resultados);
      if (ok) toast(L('Programa actualizado.', 'Program updated.'));
      else if (fallos.length) wingetAvisar(fallos);
      else toast(L('No se pudo actualizar.', 'Could not update.'), 'err');
      if (ok) S.updates.apps = S.updates.apps.filter((a) => a.id !== t.dataset.wg);
      refreshAfter('actualizaciones', 'programas');
    });
  }
  switch (t.dataset.act) {
    case 'refreshDrivers':
      if (S.busy || S.buscandoWU) return;
      S.drivers = null; S.updates = null; S.hardware = null;
      return render();
    case 'cancel': return cancelTask();
    case 'arranqueOrden': S.settings = await rl.setSettings({ arranqueOrden: t.dataset.orden }); return render();
    case 'legacyRemove':
      if (!confirm(L('Se quitará RetroLimpia 4 con su desinstalador oficial. Windows te pedirá permiso de administrador. ¿Continuar?', 'RetroLimpia 4 will be removed with its official uninstaller. Windows will ask for administrator permission. Continue?'))) return;
      return task(L('Quitando RetroLimpia 4', 'Removing RetroLimpia 4'), async () => {
        S.busy.escena = 'triturar';
        const r = await rl.legacyRemove();
        S.legacy = r;
        toast(L('RetroLimpia 4 quitado. ¡Espacio recuperado!', 'RetroLimpia 4 removed. Space recovered!'));
        retroReacciona('feliz', L('¡Adiós, versión vieja! 👋', 'Bye, old version! 👋'));
      });
    case 'guiaOcultar':
      S.settings = await rl.setSettings({ guiaOculta: true });
      toast(L('Guías ocultas. Puedes volver a mostrarlas en Ajustes.', 'Guides hidden. You can show them again in Settings.'));
      return render();
    case 'cierreReset':
      try { delete localStorage.rlCloseChoice; } catch {}
      toast(L('La próxima vez que cierres con la X te preguntaré qué hacer.', 'Next time you close with the X I will ask what to do.'));
      return render();
    case 'rlAdmin': {
      if (S.busy || (S.mon && !S.mon.done)) return toast(L('Termina la operación en curso antes de reiniciar.', 'Finish the current task before restarting.'));
      if (!confirm(L('RetroLimpia se cerrará y volverá a abrirse con permisos de administrador. Windows te preguntará si das permiso. ¿Continuar?', 'RetroLimpia will close and reopen with administrator rights. Windows will ask for permission. Continue?'))) return;
      return rl.admin().catch((e) => toast(String(e.message || e)));
    }
    case 'drvTodos': S.drvTodos = !S.drvTodos; return render();
    case 'drvFuentes': {
      const destino = document.getElementById('drv-wu') || document.getElementById('drv-fuentes');
      if (destino) return destino.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return toast(L('Búscalo en la web oficial del fabricante de tu PC o de tu placa base.', 'Look for it on the official website of your PC or motherboard maker.'));
    }
    case 'wgSolosReset':
      S.settings = await rl.setSettings({ wgSolos: {}, wgOk: {}, wgNoAplica: {} });
      if (S.updates) { S.updates.apps = [...S.updates.apps, ...(S.updates.solos || [])]; S.updates.solos = []; }
      return render();
    case 'procOk': S.settings = await rl.setSettings({ procesosAviso: true }); $('#modal').classList.add('hidden'); return render();
    case 'procSegunda': $('#modal').classList.add('hidden'); S.view = 'segunda'; return render();
    case 'procBack': $('#modal').classList.add('hidden'); S.view = 'inicio'; return render();
    case 'procPause': S.procPaused = !S.procPaused; return render();
    case 'tour': return startTour();
    case 'miniTour': $('#modal').classList.add('hidden'); return startTour(true);
    case 'monClose': $('#monitor').classList.add('hidden'); S.mon = null; return render();
    case 'monQuar': $('#monitor').classList.add('hidden'); S.mon = null; S.quarantine = null; S.view = 'deshacer'; return render();
    case 'donateAsk': return showDonate();
    case 'apoyoSi': case 'apoyoTarde': case 'apoyoHecho': return apoyoAccion(t.dataset.act);
    case 'modalClose': $('#modal').classList.add('hidden'); S.rep = null; return;
    case 'retroMenu': return retroMenu();
    case 'restosBuscar': return restosBuscar();
    case 'cfgExport': return cfgExport();
    case 'cfgImport': return cfgImport();
    case 'monForzar': return monForzar(Number(t.dataset.i));
    case 'juegoOn': return juegoOn();
    case 'reinicios': return reinicios();
    case 'formInstalar': return formInstalar();
    case 'formPriv': return formPriv();
    case 'formComodo': return formComodo();
    case 'formPunto': return formPunto();
    case 'formReset': S.settings = await rl.setSettings({ formateoPasos: {} }); return render();
    case 'retryGameServices': return retryGameServices();
    case 'juegoEmergency': return juegoOff(true);
    case 'juegoOff': return juegoOff();
    case 'juegoAdd': return juegoAdd();
    case 'juegoReload': S.juego = null; return render();
    case 'restosQuitar': return restosQuitar();
    case 'privRec': { const st = Object.fromEntries(S.privacidad.map((a) => [a.id, a])); return privCambiar(PRIVACIDAD.map((x) => x[0]).filter((id) => st[id] && !st[id].aplicado && st[id].permitido !== false && !PRIV_OPCIONAL.has(id)), true); }
    case 'retroOk': S.settings = await rl.setSettings({ mascotaPresentada: true }); return renderRetro();
    case 'retroActiva': return setMascota('activa');
    case 'retroTranquila': return setMascota('tranquila');
    case 'retroOff': return setMascota('off');
    case 'news': return showNews(null, true);
    case 'crashSeen': S.crashSeen = true; return render();
    case 'reportOpen': return openReport(t.dataset.ctx || '');
    case 'repPick': {
      const r = await rl.reportPickImage(); if (!r) return;
      if (r.error) return toast(r.error, 'err');
      S.rep.img = r.dataUrl; S.rep.imgNombre = r.nombre; S.rep.useImg = true; return renderReport();
    }
    case 'repUseAuto': S.rep.img = S.rep.auto; S.rep.imgNombre = L('Captura de RetroLimpia', 'RetroLimpia screenshot'); S.rep.useImg = true; return renderReport();
    case 'repNoImg': S.rep.useImg = false; return renderReport();
    case 'repToggleLog': S.rep.verLog = !S.rep.verLog; return renderReport();
    case 'repSend': return sendReport();
    case 'procWin': S.procShowWin = !S.procShowWin; return render();
    case 'procSmall': S.procShowSmall = !S.procShowSmall; return render();
    case 'procNo': S.procConfirm = null; return render();
    case 'updNone': S.updSel.clear(); return render();
    case 'updateSel': return updateSelected();
    case 'scan': return scanAll();
    case 'fixAll': return fixAll();
    case 'closeFix': S.fix = null; return render();
    case 'report': { const f = await rl.saveReport(buildReport()); toast(L('Informe guardado en Documentos\\RetroLimpia', 'Report saved to Documents\\RetroLimpia')); return f; }
    case 'selVerde': allPrograms().filter((p) => p.cls.color === 'verde').forEach((p) => S.sel.add(p.id)); return render();
    case 'selNone': S.sel.clear(); return render();
    case 'monStopNow': monLog({ tipo: 'aviso', msg: 'Deteniendo ahora...', en: 'Stopping now...' }); return rl.cancel();
    case 'refreshProgs': return task(L('Actualizando la lista de programas', 'Refreshing program list'), async () => {
      await loadPrograms();
      const ids = new Set(allPrograms().map((p) => p.id));
      [...S.sel].forEach((id) => { if (!ids.has(id)) S.sel.delete(id); });
      toast(L(`Lista actualizada: ${ids.size} programas.`, `List refreshed: ${ids.size} programs.`));
    });
    case 'uninstallSel': {
      const list = allPrograms().filter((p) => S.sel.has(p.id));
      return taskC(L('Desinstalando', 'Uninstalling'), async () => {
        const r = await uninstallPrograms(list, L('Desinstalar programas', 'Uninstall programs'));
        S.sel.clear();
        if (r.dudosos.length) S.pendingResidues = r.dudosos;
        toast(L(`${r.ok} programa(s) quitados`, `${r.ok} program(s) removed`) + (r.restosMovidos ? L(` y ${r.restosMovidos} resto(s) a la cuarentena (${fmtBytes(r.bytes)})`, ` and ${r.restosMovidos} leftover(s) quarantined (${fmtBytes(r.bytes)})`) : '') + '.');
        if (r.fail.length) toast(L('No se pudieron quitar: ', 'Could not remove: ') + r.fail.join(', '), 'err');
        if (r.saltados && r.saltados.length) toast(L('No se desinstalaron (cancelado en su tienda): ', 'Not uninstalled (cancelled in its store): ') + r.saltados.join(', '));
        await loadPrograms(); S.quarantine = null;
        refreshAfter('inicio', 'actualizaciones', 'limpieza');
      });
    }
    case 'moveResidues': {
      const items = S.pendingResidues.flatMap((g) => g.restos.filter((r) => r.elegido));
      if (!items.length) { S.pendingResidues = null; return render(); }
      return taskC(L('Moviendo restos', 'Moving leftovers'), async () => {
        const q = await rl.run('cuarentena', { accion: 'mover', items, motivo: L('Restos revisados', 'Reviewed leftovers') });
        toast(L(`${q.guardados} resto(s) en la cuarentena.`, `${q.guardados} leftover(s) quarantined.`));
        S.pendingResidues = null; S.quarantine = null;
        refreshAfter('programas');
      });
    }
    case 'skipResidues': S.pendingResidues = null; return render();
    case 'retryCleanup':
      S.junkSel = new Set(cleanPending());
      if (!S.junkSel.size) return render();
      // Same confirmation and cancellation path as normal cleanup.
    case 'clean':
      return taskC(L('Limpiando', 'Cleaning'), async () => {
        S.cleanReport = null;
        const r = await runCleanup([...S.junkSel]);
        toast(L('¡Liberaste ', 'You freed ') + fmtBytes(r.liberado) + '!' + (r.omitidos ? L(' · Omitidos ', ' · Skipped ') + r.omitidos : ''));
        ganar('liberado', r.liberado);
        retroReacciona('guino', L('¡Más limpio! 😉', 'Squeaky clean! 😉'));
        S.busy.rechecking = true;
        S.busy.label = L('Verificando el espacio restante', 'Checking remaining space');
        S.busy.msg = ''; S.busy.pct = 0; S.busy.ultimo = Date.now();
        updateProgressOnly();
        await loadJunk();
        S.cleanReport = r;
        if (r.liberado >= 1024 ** 3) setTimeout(() => apoyoOfrecer(L(`Acabas de liberar ${fmtBytes(r.liberado)}.`, `You just freed ${fmtBytes(r.liberado)}.`)), 0);
      });
    case 'reloadJunk': S.junk = null; return render();
    case 'reloadHw': S.hardware = null; return render();
    case 'loadUpdates': return task(L('Buscando actualizaciones', 'Searching updates'), loadUpdates);
    case 'startupRec':
      return taskC(L('Aplicando', 'Applying'), async () => {
        const apagados = [];
        for (const it of S.startup.elementos.filter((i) => i.activo && classifyStartup(i).rec === 'desactivar')) { await rl.run('inicio', { accion: 'cambiar', id: it.id, activar: false }); apagados.push(it.id); }
        await loadStartup();
        const msg = L(`Listo: ${apagados.length} programa(s) ya no arrancan solos. El próximo arranque será más rápido.`, `Done: ${apagados.length} program(s) no longer start by themselves. Next startup will be faster.`);
        if (apagados.length && window.rlDeshacer) rlDeshacer(msg, () => taskC(L('Volviendo a como estaba', 'Going back'), async () => { for (const id of apagados) await rl.run('inicio', { accion: 'cambiar', id, activar: true }); await loadStartup(); }), 10);
        else toast(msg);
      });
    case 'updateAll':
      let pendientesWU = 0;
      return taskC(L('Actualizando todo', 'Updating everything'), async () => {
        await restorePoint(L('Antes de actualizar todo', 'Before updating everything'));
        if (S.updates.windows.some((u) => !u.grande && !u.opcional && u.tipo !== "driver")) {
          S.busy.label = 'Windows Update';
          const r = await rl.run('actualizaciones', { accion: 'instalarWU', todos: true });
          pendientesWU = arr(r.resultados).filter(x=>!x.ok).length;
          if (r.reinicio) S.needsReboot = true;
        }
        let fallos = [];
        // Programa por programa: se ve cuál va, cuántos faltan, y Cancelar para entre uno y otro
        const apps = [...S.updates.apps];
        let i = 0;
        for (const app of apps) {
          if (S.cancelRequested) break;
          S.busy.label = L(`Actualizando programas (${++i}/${apps.length})`, `Updating programs (${i}/${apps.length})`);
          S.busy.msg = app.nombre || app.id; S.busy.pct = Math.round(((i - 1) / apps.length) * 100); render();
          const r = await rl.run('actualizaciones', { accion: 'winget', ids: [app.id] });
          fallos.push(...await wingetResultados(r.resultados));
        }
        checkCancel();
        if (fallos.some((f) => !f.solo)) wingetAvisar(fallos); else if(pendientesWU) toast(L('Windows tiene resultados pendientes o parciales.','Some Windows results need review.'),'err');else toast(L('Revisión terminada. Comprueba los resultados.','Review complete. Check the results.'));
        await loadUpdates();
        refreshAfter('drivers', 'hardware', 'programas');
      });
    case 'backupDrivers':
      return taskC(L('Copia de drivers', 'Driver backup'), async () => {
        const r = await rl.run('drivers', { accion: 'respaldar' });
        toast(r.ok ? L('Copia guardada (', 'Backup saved (') + fmtBytes(r.tamano) + ').' : L('No se pudo hacer la copia.', 'Backup failed.'), r.ok ? 'ok' : 'err');
        await loadDrivers();
        refreshAfter('cuarentena');
      });
    case 'purgeExpired':
      if(!confirm(L('¿Eliminar definitivamente los lotes vencidos? No se podrán recuperar.','Permanently delete expired batches? This cannot be undone.'))) return;
      return taskC(L('Revisando lotes','Checking batches'),async()=>{await rl.run('cuarentena',{accion:'purgar',dias:Number(S.settings.diasCuarentena)||7});await loadQuarantine()});
    case 'openRestore': return rl.run('restauracion', { accion: 'abrir' });
    case 'trust': return showTrust();
    case 'trustOk': $('#modal').classList.add('hidden'); S.settings = await rl.setSettings({ confianzaVista: true }); if (!S.settings.tourVisto) startTour(); else if (window.six?.needsTour()) startTour(true); else if (!S.settings.recordatoriosPreguntado) showReminders(); return;
    case 'remindYes': {
      const dias = Number(($('#remFreq') || {}).value) || 3;
      const r = await rl.autostart(true, dias); S.settings = r.settings; $('#modal').classList.add('hidden');
      toast(r.ok ? L('¡Hecho! Te avisaré cuando tu PC necesite un repaso.', "Done! I'll let you know when your PC needs a tune-up.") : L('No se pudo activar el inicio con Windows.', 'Could not enable start with Windows.'), r.ok ? 'ok' : 'err');
      return render();
    }
    case 'remindNo': S.settings = await rl.setSettings({ recordatoriosPreguntado: true }); $('#modal').classList.add('hidden'); return;
    case 'checkNow': {
      toast(L('Revisando... tarda unos segundos.', 'Checking... takes a few seconds.'));
      const res = await rl.checkNow();
      S.settings = await rl.getSettings();
      if (res) toast(L('Resultado: ', 'Result: ') + res);
      return render();
    }
    case 'checkUpdate': {
      S.checkingUpd = true; render();
      const r = await rl.checkUpdate().catch(() => ({ disponible: false, error: 'x' }));
      S.checkingUpd = false; S.appUpdate = r;
      if (r.error) toast(L('No se pudo comprobar. ¿Hay conexión a internet?', 'Could not check. Are you online?'), 'err');
      else if (!r.disponible) toast(L('Tienes la última versión. ✔', 'You have the latest version. ✔'));
      else toast(r.modo === 'auto' ? L(`Versión ${r.version} encontrada: se está descargando sola.`, `Version ${r.version} found: downloading by itself.`) : L(`Hay una versión nueva: ${r.version}.`, `New version: ${r.version}.`));
      return render();
    }
    case 'installUpdate': S.updInstalling = true; S.updLater = false; S.updHide = false; render(); renderUpdWin(); return rl.installUpdate();
    case 'updLater': S.updLater = true; S.updCount = null; renderUpdWin(); return render();
    case 'updHide': S.updHide = true; renderUpdWin(); return render();
  }
});

document.addEventListener('change', async (e) => {
  if(e.target.id==='autoUpdateRL') return rl.enableUpdates(e.target.checked);
  const t = e.target;
  if (t.dataset.sort !== undefined) { S.progSort = t.value; return render(); }
  if (t.dataset.upd) { t.checked ? S.updSel.add(t.dataset.upd) : S.updSel.delete(t.dataset.upd); return render(); }
  if (t.dataset.sel) { t.checked ? S.sel.add(t.dataset.sel) : S.sel.delete(t.dataset.sel); return render(); }
  if (t.dataset.formProg) { t.checked ? formSel().add(t.dataset.formProg) : formSel().delete(t.dataset.formProg); return render(); }
  if (t.dataset.formCom) { if (!S.formCom) S.formCom = new Set(['ver_extensiones', 'explorador_este_equipo']); t.checked ? S.formCom.add(t.dataset.formCom) : S.formCom.delete(t.dataset.formCom); return; }
  if (t.dataset.intens) { S.settings = await rl.setSettings({ juegoIntensidad: t.dataset.intens }); return render(); }
  if (t.dataset.juegoApp !== undefined) { t.checked ? S.juegoSel.add(t.dataset.juegoApp) : S.juegoSel.delete(t.dataset.juegoApp); return render(); }
  if (t.dataset.juegoAuto !== undefined) { S.settings = await rl.setSettings({ juegoAuto: t.checked }); toast(t.checked ? L('Listo: el Modo Juego se activará solo al abrir uno de tus juegos.', 'Done: Game Mode will turn on when you open one of your games.') : L('Modo automático apagado.', 'Auto mode off.')); return render(); }
  if (t.dataset.juegoReabrir !== undefined) { S.settings = await rl.setSettings({ juegoReabrir: t.checked }); return; }
  if (t.dataset.resto !== undefined) { t.checked ? S.restosSel.add(t.dataset.resto) : S.restosSel.delete(t.dataset.resto); return render(); }
  if (t.dataset.junk) { t.checked ? S.junkSel.add(t.dataset.junk) : S.junkSel.delete(t.dataset.junk); return render(); }
  if (t.dataset.finding) { const f = S.scan.findings.find((x) => x.id === t.dataset.finding); if (f) f.elegido = t.checked; return render(); }
  if (t.dataset.res) { const [g, r] = t.dataset.res.split(':').map(Number); S.pendingResidues[g].restos[r].elegido = t.checked; return; }
  if (t.dataset.startup) {
    const id = t.dataset.startup, on = t.checked;
    return taskC(on ? L('Activando', 'Enabling') : L('Desactivando', 'Disabling'), async () => {
      await rl.run('inicio', { accion: 'cambiar', id, activar: on }); await loadStartup(); refreshAfter('programas');
      const nombre = (S.startup?.elementos || []).find((i) => i.id === id)?.nombre || '';
      if (!on && window.rlDeshacer) rlDeshacer(L(`${nombre} ya no arrancará con Windows.`, `${nombre} will no longer start with Windows.`), () => taskC(L('Activando', 'Enabling'), async () => { await rl.run('inicio', { accion: 'cambiar', id, activar: true }); await loadStartup(); }), 8);
    });
  }
  if (t.dataset.autostart !== undefined) {
    const r = await rl.autostart(t.checked, S.settings.frecuenciaDias); S.settings = r.settings;
    toast(t.checked ? (r.ok ? L('RetroLimpia arrancará con Windows y te avisará.', 'RetroLimpia will start with Windows and remind you.') : L('No se pudo activar.', 'Could not enable.')) : L('Ya no arrancará con Windows.', 'It will no longer start with Windows.'), r.ok ? 'ok' : 'err');
    return render();
  }
  if (t.dataset.priv) { if (S.busy) { t.checked = !t.checked; return toast(L('Espera a que termine la tarea actual.', 'Wait for the current task to finish.'), 'err'); } return privCambiar([t.dataset.priv], t.checked); }
  if (t.dataset.setting) {
    const k = t.dataset.setting;
    const v = t.type === 'checkbox' ? (t.dataset.invertir ? !t.checked : t.checked) : (['diasCuarentena', 'frecuenciaDias'].includes(k) ? Number(t.value) : t.value);
    S.settings = await rl.setSettings({ [k]: v });
    if (k === 'idioma') document.documentElement.lang = v;
    render();
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'search') { S.search = e.target.value; render(); }
  if (e.target.id === 'procSearch') { S.procSearch = e.target.value; render(); }
});

rl.onProgress((p) => {
  if (p.log) { monLog(p.log); return; }
  if (S.mon && !S.mon.done && p.script === 'desinstalar') monProgress(p);
  // Progreso de las cargas en segundo plano de cada pestaña
  S.sp = S.sp || {}; S.sp[p.script] = { at: Date.now(), detail: p, pct: p.pct, msg: S.settings.idioma === 'en' ? p.en : p.msg };
  if (bgScriptActive(p.script) && !(S.scan && S.scan.state === 'running')) { updateLoadCard(); if (!S.busy || !S.busy.script || S.busy.script !== p.script) return; }
  if (p.script === 'actualizaciones' && S.buscandoWU && S.scan?.state !== 'running') return;
  if (!S.busy) return;
  if (S.busy.cleanup && p.script !== 'limpieza') return;
  S.busy.detail = p;
  S.busy.ultimo = Date.now();
  const msg = S.settings.idioma === 'en' ? p.en : p.msg;
  if (S.scan.state === 'running') {
    S.scan.pct[p.script] = p.pct;
    S.busy.pct = scanPct();
    if (p.pct < 100) S.busy.msg = msg;
  } else if (!S.cancelRequested) {
    S.busy.pct = p.pct; S.busy.msg = msg;
  }
  updateProgressOnly();
});
// El reloj sigue visible mientras esperamos nuevos datos.
setInterval(() => { if (document.hidden) return; if (S.busy) updateProgressOnly();
  const wu = document.getElementById('wu-elapsed');
  if (wu && S.buscandoWU) wu.textContent = activityText(S.wuStart, S.sp?.actualizaciones?.at >= S.wuStart ? S.sp.actualizaciones.at : null); if (S.loads && Object.keys(S.loads).length) updateLoadCard(); }, 1000);
