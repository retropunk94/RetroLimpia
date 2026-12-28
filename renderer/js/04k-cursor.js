'use strict';
// ============================================================ Cursor de Retro (6.0.5)
// El puntero es Retro: la punta de su antena es el punto exacto del clic.
// - Al pasar por algo que se puede pulsar abre los ojos de ilusión.
// - Al hacer clic guiña y suelta un destello.
// - Al moverte deja una estela de propulsor.
// El cursor es nativo (CSS), así que no se retrasa aunque el PC vaya justo. La estela se dibuja
// en un lienzo que solo trabaja mientras hay partículas, y se apaga en Modo ligero, con
// "Reducir movimiento", con Retro tranquilo/apagado o desde Personalizar.
(function () {
  // Las consultas de pantalla se crean una vez (se mira en cada movimiento del ratón: tiene que ser barato)
  const consultas = {};
  const mm = (q) => typeof matchMedia === 'function' && (consultas[q] ??= matchMedia(q)).matches;
  const ojos = {
    normal: '<rect x="12" y="13" width="3" height="5" rx="1.5"/><rect x="19" y="13" width="3" height="5" rx="1.5"/>',
    ilusion: '<circle cx="13.5" cy="15.5" r="2.6"/><circle cx="20.5" cy="15.5" r="2.6"/><circle cx="14.3" cy="14.6" r=".9" fill="#fff"/><circle cx="21.3" cy="14.6" r=".9" fill="#fff"/>',
    guino: '<path d="M11.6 15.6q1.9-2.2 3.8 0" stroke="#69f4df" stroke-width="1.7" fill="none" stroke-linecap="round"/><rect x="19" y="13" width="3" height="5" rx="1.5"/>',
  };
  function svg(tipo, acento) {
    // 32x32, antena arriba a la izquierda (punto 1,1 = donde haces clic)
    const dibujo = (lado) => `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="0 0 32 32">
<path d="M1.5 1.5L8.5 8.5" stroke="#0e0f13" stroke-width="3.6" stroke-linecap="round"/>
<path d="M1.5 1.5L8.5 8.5" stroke="${acento}" stroke-width="1.8" stroke-linecap="round"/>
<circle cx="1.8" cy="1.8" r="1.8" fill="${acento}" stroke="#0e0f13" stroke-width=".8"/>
<g transform="rotate(-12 17 17)">
<rect x="6.5" y="7.5" width="21" height="17" rx="7" fill="#e9e7ff" stroke="#0e0f13" stroke-width="1.4"/>
<rect x="9" y="10" width="16" height="11" rx="5" fill="#1d2140"/>
<g fill="#69f4df">${ojos[tipo]}</g>
<path d="M14.5 19q2.5 1.6 5 0" stroke="#69f4df" stroke-width="1.2" fill="none" stroke-linecap="round"/>
<rect x="12" y="24.5" width="10" height="4" rx="2" fill="#bdb8f0" stroke="#0e0f13" stroke-width="1"/>
</g></svg>`;
    const uri = (lado) => `url("data:image/svg+xml,${encodeURIComponent(dibujo(lado).replace(/\n/g, ''))}")`;
    // Nítido también con la pantalla escalada al 150-200%: versión doble para pantallas de alta densidad
    return `-webkit-image-set(${uri(32)} 1x, ${uri(64)} 2x) 1 1`;
  }
  const PULSABLE = 'button,a[href],[data-act],[data-nav],[data-go],[data-open],summary,label,select,[role="button"],[role="menuitem"],input[type="checkbox"],input[type="radio"],input[type="range"],input[type="color"],.clic';

  let activo = false, preferido = true, estilo = null, lienzo = null, ctx = null, parts = [], anim = 0, ultimo = null, acento = '#ff4fa3';
  const quieto = () =>
    document.body.classList.contains('still') ||
    document.body.classList.contains('ligero') ||
    document.body.dataset.motion === 'false' ||
    mm('(prefers-reduced-motion: reduce)');
  const tactil = () => mm('(pointer: coarse)');

  function hoja() {
    acento = getComputedStyle(document.body).getPropertyValue('--accent').trim() || acento;
    if (!/^#[0-9a-f]{6}$/i.test(acento)) acento = '#ff4fa3';
    const n = svg('normal', acento), i = svg('ilusion', acento), g = svg('guino', acento);
    if (!estilo) { estilo = document.createElement('style'); estilo.id = 'rlCursorCss'; document.head.appendChild(estilo); }
    estilo.textContent =
      `html.rl-cursor, html.rl-cursor body { cursor: ${n}, auto; }
       html.rl-cursor :is(${PULSABLE}) { cursor: ${i}, pointer; }
       html.rl-cursor.rl-clic, html.rl-cursor.rl-clic * { cursor: ${g}, pointer !important; }
       html.rl-cursor :is(input:not([type]), input[type="text"], input[type="search"], input[type="number"], textarea, [contenteditable="true"]) { cursor: text; }
       html.rl-cursor :is(:disabled, [aria-disabled="true"]) { cursor: ${n}, not-allowed; }`;
  }

  function preparaLienzo() {
    if (lienzo) return;
    lienzo = document.createElement('canvas');
    lienzo.id = 'rlEstela';
    lienzo.setAttribute('aria-hidden', 'true');
    lienzo.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483646';
    document.body.appendChild(lienzo);
    try { ctx = lienzo.getContext('2d'); } catch (_) { ctx = null; }
    if (ctx) medir();
  }
  function medir() {
    if (!ctx) return;
    const d = Math.min(2, devicePixelRatio || 1);
    lienzo.width = innerWidth * d; lienzo.height = innerHeight * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  function hex(a) { return [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)); }

  function soltar(x, y, vx, vy, tipo) {
    preparaLienzo();
    if (!ctx) return;
    if (parts.length > 140) parts.splice(0, parts.length - 140);
    parts.push({ x, y, vx, vy, t: 0, vida: tipo === 'chispa' ? 520 : tipo === 'anillo' ? 420 : 380, r: tipo === 'chispa' ? 1.8 + Math.random() * 1.4 : 3 + Math.random() * 2.6, tipo });
    if (!anim) { anim = requestAnimationFrame(dibujar); }
  }
  let antes = 0;
  function dibujar(ahora) {
    const dt = Math.min(40, ahora - (antes || ahora)); antes = ahora;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const [ar, ag, ab] = hex(acento);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96;
      const k = 1 - p.t / p.vida;
      if (k <= 0) continue;
      if (p.tipo === 'anillo') {
        ctx.strokeStyle = `rgba(${ar},${ag},${ab},${k * 0.8})`; ctx.lineWidth = 2 * k;
        ctx.beginPath(); ctx.arc(p.x, p.y, 4 + (1 - k) * 22, 0, 7); ctx.stroke();
        continue;
      }
      // fuego: blanco → amarillo → acento al enfriarse
      const caliente = p.tipo === 'fuego' ? Math.max(0, k * 1.6 - 0.6) : 0;
      const r = Math.round(ar + (255 - ar) * caliente), g = Math.round(ag + (214 - ag) * caliente), b = Math.round(ab + (120 - ab) * caliente);
      ctx.fillStyle = `rgba(${r},${g},${b},${k * 0.85})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.4 + k * 0.6), 0, 7); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    parts = parts.filter((p) => p.t < p.vida);
    anim = parts.length ? requestAnimationFrame(dibujar) : 0;
    if (!anim) { antes = 0; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  }

  // El propulsor sale de los pies de Retro (abajo a la derecha de la punta), contrario al movimiento
  function mover(e) {
    if (!activo || quieto() || e.pointerType === 'touch') return;
    const x = e.clientX + 17, y = e.clientY + 27;
    if (ultimo) {
      const dx = x - ultimo.x, dy = y - ultimo.y, dist = Math.hypot(dx, dy);
      if (dist < 3) return;
      const n = Math.min(4, 1 + Math.floor(dist / 14));
      for (let i = 0; i < n; i++) {
        const f = i / n;
        soltar(ultimo.x + dx * f + (Math.random() - 0.5) * 3, ultimo.y + dy * f + (Math.random() - 0.5) * 3,
          -dx / dist * 0.05 + (Math.random() - 0.5) * 0.04, -dy / dist * 0.05 + 0.03 + Math.random() * 0.03, 'fuego');
      }
    }
    ultimo = { x, y };
  }
  function clic(e) {
    if (!activo || e.button !== 0) return;
    document.documentElement.classList.add('rl-clic');
    clearTimeout(clic.t); clic.t = setTimeout(() => document.documentElement.classList.remove('rl-clic'), 260);
    if (quieto()) return;
    soltar(e.clientX, e.clientY, 0, 0, 'anillo');
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.random() * 0.4, v = 0.12 + Math.random() * 0.1;
      soltar(e.clientX, e.clientY, Math.cos(a) * v, Math.sin(a) * v, 'chispa');
    }
  }
  const salir = () => { ultimo = null; };

  function aplicar() {
    const quiere = preferido && !tactil();
    if (quiere === activo) { if (activo) hoja(); return; }
    activo = quiere;
    document.documentElement.classList.toggle('rl-cursor', activo);
    if (activo) hoja();
    else { parts = []; if (ctx) ctx.clearRect(0, 0, innerWidth, innerHeight); }
  }
  addEventListener('pointermove', mover, { passive: true });
  addEventListener('pointerdown', clic, { passive: true });
  document.addEventListener('pointerleave', salir);
  addEventListener('blur', salir);
  addEventListener('resize', medir);
  // El acento puede cambiar en Personalizar: rehacemos los cursores si cambia
  new MutationObserver(() => { if (activo) { const a = getComputedStyle(document.body).getPropertyValue('--accent').trim(); if (a && a !== acento) hoja(); } })
    .observe(document.body, { attributes: true, attributeFilter: ['style', 'data-theme'] });

  window.rlCursor = { set(v) { preferido = v !== false; aplicar(); }, get activo() { return activo; } };
  aplicar();
})();
