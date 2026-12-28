'use strict';
// ============================================================ Pulido visual (6.0.5)
// Funciona en los dos sitios: el panel rápido (ui/) y "Todas las herramientas" (suite).
// - Aplica el tema elegido también al panel rápido.
// - Anima la entrada de cada sección y hace que los números "cuenten" hasta su valor.
// - rlDeshacer(): aviso con botón Deshacer y cuenta atrás.
// Si el movimiento está apagado (Modo ligero, Reducir movimiento, Windows), no anima nada.
(function () {
  const mm = (q) => typeof matchMedia === 'function' && matchMedia(q).matches;
  // sinMovimiento: el usuario lo apagó. quieto: además, PC modesto (Modo ligero) → nada de lo que cuesta
  const sinMovimiento = () =>
    document.body.classList.contains('still') ||
    document.body.dataset.motion === 'false' ||
    mm('(prefers-reduced-motion: reduce)');
  const quieto = () => sinMovimiento() || document.body.classList.contains('ligero');

  // ---------- Tema del panel rápido (usa el mismo que elegiste en Personalizar) ----------
  const panel = !!document.querySelector('aside nav') && !document.getElementById('main');
  async function temaPanel() {
    if (!panel) return;
    document.body.classList.add('rl-panel');
    let t = 'grafito', a = '#ff4fa3', s = null;
    try {
      s = await window.rl?.getSettings?.();
      // Misma regla que six.js: sin diseño 2, "Nova" con su violeta pasa a Grafito neón
      const st = s?.studio || {}, nuevo = st.design !== 2;
      const temas = ['grafito', 'nova', 'light', 'oled', 'cyber', 'minimal', 'classic'];
      t = nuevo && (!st.theme || st.theme === 'nova') ? 'grafito' : temas.includes(st.theme) ? st.theme : 'grafito';
      const base = { grafito: '#ff4fa3', light: '#7c4dff', minimal: '#5eead4' }[t] || '#9e8aff';
      a = /^#[a-f0-9]{6}$/i.test(st.accent || '') && !(nuevo && st.accent.toLowerCase() === '#9e8aff') ? st.accent : base;
    } catch (_) {}
    document.body.dataset.theme = t;
    // Modo ligero (PCs modestos): sin animaciones ni estela, igual que en Todas las herramientas
    try { const info = await window.rl?.info?.(); const m = s?.modoLigero || 'auto'; document.body.classList.toggle('ligero', m === 'on' || (m !== 'off' && !!info?.equipoLimitado)); } catch (_) {}
    window.rlCursor?.set(s?.studio?.cursor !== false && s?.mascota !== 'off');
    document.body.style.setProperty('--accent', a);
  }

  // ---------- Números que cuentan ----------
  const NUM = /^(\D*?)(\d{1,3}(?:[.,\s]\d{3})*|\d+)([.,]\d+)?(\s?\S*)$/;
  function contar(el) {
    // Solo la primera vez que aparece: los datos en vivo que cambian cada segundo no se animan (más ligero)
    if ('rlContado' in el.dataset) return;
    const txt = el.textContent.trim(), m = txt.match(NUM);
    el.dataset.rlContado = txt;
    if (!m || quieto()) return;
    const sep = (m[2].match(/[.,\s]/) || [''])[0];
    const entero = Number(m[2].replace(/[.,\s]/g, ''));
    const dec = m[3] || '';
    const fin = entero + (dec ? Number('0.' + dec.slice(1)) : 0);
    if (!isFinite(fin) || fin < 2 || fin > 1e9) return;
    const nd = dec ? dec.length - 1 : 0, t0 = performance.now(), dur = 650;
    const fmt = (v) => {
      const e = Math.floor(v), s = String(e).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
      return m[1] + s + (nd ? dec[0] + v.toFixed(nd).split('.')[1] : '') + m[4];
    };
    const paso = (ahora) => {
      if (el.dataset.rlContado !== txt) return; // alguien cambió el texto: paramos
      const k = Math.min(1, (ahora - t0) / dur), v = fin * (1 - Math.pow(1 - k, 3));
      el.textContent = k < 1 ? fmt(v) : txt;
      if (k < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }
  const OBJETIVOS = '.cards b, .stat b, .big-num, .kpi b, [data-contar]';
  const contarTodo = (raiz) => raiz.querySelectorAll?.(OBJETIVOS).forEach(contar);

  // ---------- Entrada de sección ----------
  function entrar(el) {
    if (!el || sinMovimiento()) return;
    el.classList.remove('rl-entra');
    void el.offsetWidth;
    el.classList.add('rl-entra');
    setTimeout(() => el.classList.remove('rl-entra'), 600);
  }

  // Lectores de pantalla: los interruptores sin nombre toman el título de su fila
  function etiquetar(raiz) {
    raiz.querySelectorAll?.('.switch input:not([aria-label]), .row input.check:not([aria-label])').forEach((i) => {
      const fila = i.closest('.row, .setting, li') || i.closest('label');
      const t = fila?.querySelector('b, .name')?.textContent?.trim();
      if (t) i.setAttribute('aria-label', t);
    });
  }
  // Marca del menú lateral que se desliza hasta la opción elegida (el menú se rehace en cada render)
  let marcaTop = null;
  function marcaMenu() {
    const nav = document.getElementById('nav');
    const act = nav?.querySelector('.nav-item.active');
    if (!nav || !act) return;
    let m = nav.querySelector('.rl-marca');
    if (!m) { m = document.createElement('i'); m.className = 'rl-marca'; m.setAttribute('aria-hidden', 'true'); nav.prepend(m); }
    const top = act.offsetTop, alto = act.offsetHeight;
    if (marcaTop == null || sinMovimiento()) { m.style.transition = 'none'; m.style.transform = `translateY(${top}px)`; m.style.height = alto + 'px'; marcaTop = top; return; }
    m.style.transition = 'none'; m.style.transform = `translateY(${marcaTop}px)`; m.style.height = alto + 'px';
    void m.offsetWidth;
    m.style.transition = ''; m.style.transform = `translateY(${top}px)`;
    marcaTop = top;
  }
  function vigilarMenu() {
    const nav = document.getElementById('nav');
    if (!nav) return;
    new MutationObserver((c) => { if (c.some((x) => [...x.addedNodes].some((n) => n.classList?.contains('nav-item')))) marcaMenu(); }).observe(nav, { childList: true });
    marcaMenu();
  }
  // Dirección de la transición: bajar en el menú desliza hacia arriba, subir desliza hacia abajo
  const ordenVista = (v) => { const ids = [...document.querySelectorAll('#nav [data-nav]')].map((b) => b.dataset.nav); return ids.indexOf(v); };
  // Suite: render() reemplaza #main entero. Solo animamos cuando cambia de sección,
  // no en cada refresco de progreso (eso haría parpadear la pantalla).
  let vistaAnterior = null;
  function vigilarSuite() {
    const main = document.getElementById('main');
    if (!main) return;
    new MutationObserver(() => {
      const vista = window.S?.view;
      const v = main.querySelector('.view');
      if (vista !== vistaAnterior) {
        const d = vistaAnterior == null ? 1 : Math.sign(ordenVista(vista) - ordenVista(vistaAnterior)) || 1;
        document.body.style.setProperty('--rl-dir', String(d));
        vistaAnterior = vista; entrar(v);
      }
      contarTodo(main);
      etiquetar(main);
    }).observe(main, { childList: true });
  }

  // Panel rápido: las secciones se muestran/ocultan con "hidden"
  function vigilarPanel() {
    if (!panel) return;
    const secciones = document.querySelectorAll('main > section');
    const obs = new MutationObserver((cambios) => {
      for (const c of cambios) if (c.attributeName === 'hidden' && !c.target.hidden) { entrar(c.target); contarTodo(c.target); }
    });
    secciones.forEach((s) => obs.observe(s, { attributes: true, attributeFilter: ['hidden'] }));
    new MutationObserver((cambios) => {
      for (const c of cambios) {
        const el = c.target.nodeType === 3 ? c.target.parentElement : c.target;
        if (el?.matches?.(OBJETIVOS)) contar(el);
        else if (el) contarTodo(el);
      }
    }).observe(document.querySelector('main') || document.body, { childList: true, subtree: true, characterData: true });
  }

  // ---------- Aviso con "Deshacer" ----------
  // rlDeshacer(texto, alDeshacer, segundos=8): muestra el aviso; si pulsas Deshacer llama a alDeshacer().
  window.rlDeshacer = function (texto, alDeshacer, segundos = 8) {
    let caja = document.querySelector('.toasts');
    if (!caja) { caja = document.createElement('div'); caja.className = 'toasts'; document.body.appendChild(caja); }
    const t = document.createElement('div');
    t.className = 'toast ok rl-deshacer';
    t.setAttribute('role', 'status');
    t.style.setProperty('--t', segundos + 's');
    const span = document.createElement('span'); span.textContent = texto;
    const b = document.createElement('button'); b.type = 'button';
    b.textContent = (window.L ? L('Deshacer', 'Undo') : 'Deshacer');
    const barra = document.createElement('i'); barra.className = 'rl-cuenta';
    t.append(span, b, barra);
    caja.appendChild(t);
    let hecho = false;
    const cerrar = () => { t.style.opacity = '0'; setTimeout(() => t.remove(), 220); };
    b.onclick = async () => {
      if (hecho) return; hecho = true; b.disabled = true;
      try { await alDeshacer(); span.textContent = window.L ? L('Hecho, lo dejé como estaba', 'Done, put it back') : 'Hecho, lo dejé como estaba'; }
      catch (e) { span.textContent = (window.L ? L('No se pudo deshacer: ', 'Could not undo: ') : 'No se pudo deshacer: ') + (e?.message || e); }
      setTimeout(cerrar, 2200);
    };
    setTimeout(() => { if (!hecho) cerrar(); }, segundos * 1000);
    return t;
  };

  function iniciar() { temaPanel(); vigilarSuite(); vigilarMenu(); vigilarPanel(); contarTodo(document); }
  // Al encender o apagar un interruptor, su fila brilla un instante (confirma que se notó el clic)
  document.addEventListener('change', (e) => {
    if (sinMovimiento() || !e.target.closest?.('.switch, .pf-chip, label.prog')) return;
    const fila = e.target.closest('.row, .setting, label.prog');
    if (!fila) return;
    fila.classList.remove('rl-destello'); void fila.offsetWidth; fila.classList.add('rl-destello');
    setTimeout(() => fila.classList.remove('rl-destello'), 700);
  }, true);
  // Errores en cristiano para el panel rápido (la suite usa errorAmable, que hace lo mismo)
  window.rlAmable = function (e) {
    const en = document.documentElement.lang === 'en', T = (a, b) => (en ? b : a);
    const t = String((e && e.message) || e || '').replace(/^Error invoking remote method '[^']+': (Error: )?/, '').replace(/^Error: /, '').slice(0, 140), x = t.toLowerCase();
    if (/cancel/.test(x)) return t;   // lo paraste tú: no es un error
    const p = /acceso denegado|access is denied|0x80070005|permiso|permission/.test(x) ? T('Windows no dio permiso: prueba a abrir RetroLimpia como administrador.', 'Windows did not allow it: try running RetroLimpia as administrator.')
      : /tiempo de espera|timed? ?out|timeout/.test(x) ? T('Tardó demasiado: espera un poco y vuelve a intentarlo.', 'It took too long: wait a bit and try again.')
      : /internet|network|dns|connection|conexi/.test(x) ? T('Parece un problema de conexión: revisa tu internet.', 'Looks like a connection problem: check your internet.')
      : /en uso|being used|in use|locked|bloquead/.test(x) ? T('Algún archivo está en uso: cierra los programas abiertos y reintenta.', 'A file is in use: close open programs and retry.')
      : T('Vuelve a intentarlo; si se repite, usa "Reportar un problema".', 'Try again; if it repeats, use "Report a problem".');
    return T('No se pudo terminar. ', 'Could not finish. ') + p + (t ? ' (' + t + ')' : '');
  };
  window.rlPulido = { temaPanel, contar, entrar };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
