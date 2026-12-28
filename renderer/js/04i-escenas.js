'use strict';
// ============================================================ Escenas animadas de Retro
// Mientras RetroLimpia trabaja, Retro "hace" la tarea: tritura el programa que se desinstala,
// busca basura con la lupa, barre, repara, instala... Todo es SVG + CSS (casi no gasta) y se
// queda quieto con el Modo ligero o si Windows pide reducir el movimiento.
(() => {
  const T = (es, en) => (typeof L === 'function' ? L(es, en) : es);
  const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Retro: el mismo robot de la versión 6; si no está disponible, uno sencillo con los mismos colores
  function retro(mood) {
    if (window.six?.robot) return window.six.robot(mood);
    const eyes = mood === 'feliz'
      ? '<path d="M83 99Q93 82 104 99M134 99Q145 82 156 99" fill="none" stroke="#74f4ff" stroke-width="8" stroke-linecap="round"/>'
      : '<rect x="86" y="78" width="15" height="32" rx="8" fill="#74f4ff"/><rect x="139" y="78" width="15" height="32" rx="8" fill="#74f4ff"/>';
    return `<svg class="s-bot" viewBox="0 0 240 220" aria-hidden="true"><g fill="#e6ebff" stroke="#393461" stroke-width="2">
      <path d="M82 136C70 204 164 219 160 133Z"/><rect x="39" y="35" width="162" height="115" rx="51"/>
      <rect x="51" y="50" width="138" height="87" rx="39" fill="#10132f"/>${eyes}<path d="M120 43V22" stroke-width="6"/><circle cx="120" cy="17" r="9" fill="#74f4ff"/></g></svg>`;
  }

  // Dibujos de cada tarea. Todo lo que se mueve lleva una clase "rl-a-*" (animaciones en escenas.css).
  const props = {
    triturar: (n) => `
      <g class="rl-a-caer"><rect x="118" y="6" width="74" height="54" rx="10" fill="#2a2457" stroke="#b14cff" stroke-width="3"/>
        <text x="155" y="40" text-anchor="middle" font-size="22" font-weight="800" fill="#fff">${e(n)}</text></g>
      <rect x="96" y="62" width="118" height="16" rx="6" fill="#0c0b1d"/>
      <rect x="88" y="70" width="134" height="48" rx="12" fill="#ff4fa3"/><rect x="88" y="70" width="134" height="12" rx="6" fill="#ff7fbf"/>
      <circle cx="110" cy="96" r="5" fill="#2a0f22"/><circle cx="200" cy="96" r="5" fill="#a6ff92" class="rl-a-luz"/>
      <g fill="#b14cff">${[0, 1, 2, 3, 4, 5].map((i) => `<rect class="rl-a-tira" style="animation-delay:${(i * 0.17).toFixed(2)}s" x="${112 + i * 16}" y="118" width="7" height="22" rx="2"/>`).join('')}</g>`,
    buscar: () => `
      ${[0, 1, 2, 3, 4, 5].map((i) => `<g class="rl-a-archivo" style="animation-delay:${(i * 0.33).toFixed(2)}s"><path d="M${30 + i * 44} 78h24l10 10v34h-34z" fill="#2a2457" stroke="#3fd0f0" stroke-width="2"/><path d="M${54 + i * 44} 78v10h10" fill="none" stroke="#3fd0f0" stroke-width="2"/></g>`).join('')}
      <g class="rl-a-lupa"><circle cx="40" cy="62" r="22" fill="rgba(116,244,255,.15)" stroke="#74f4ff" stroke-width="6"/><path d="M56 78l18 18" stroke="#74f4ff" stroke-width="9" stroke-linecap="round"/></g>`,
    barrer: () => `
      <path d="M232 92h46l-6 50h-34z" fill="#2a2457" stroke="#3fd0f0" stroke-width="3"/><path d="M226 92h58" stroke="#3fd0f0" stroke-width="5" stroke-linecap="round"/>
      ${[0, 1, 2, 3, 4].map((i) => `<circle class="rl-a-polvo" style="animation-delay:${(i * 0.3).toFixed(2)}s" cx="${70 + i * 18}" cy="${128 - (i % 2) * 8}" r="${5 + (i % 3)}" fill="#b9a4ff"/>`).join('')}
      <g class="rl-a-escoba"><path d="M80 10L116 112" stroke="#ffce66" stroke-width="7" stroke-linecap="round"/><path d="M98 108l40-6 6 26-44 10z" fill="#ff4fa3"/></g>`,
    reparar: () => `
      <g class="rl-a-girar" style="transform-origin:150px 78px"><circle cx="150" cy="78" r="30" fill="none" stroke="#b14cff" stroke-width="14" stroke-dasharray="12 9"/><circle cx="150" cy="78" r="13" fill="#2a2457" stroke="#b14cff" stroke-width="4"/></g>
      <g class="rl-a-girar-r" style="transform-origin:212px 104px"><circle cx="212" cy="104" r="18" fill="none" stroke="#3fd0f0" stroke-width="10" stroke-dasharray="8 7"/></g>
      <g class="rl-a-llave" style="transform-origin:96px 120px"><path d="M96 120L70 40" stroke="#ffce66" stroke-width="10" stroke-linecap="round"/><path d="M62 34a14 14 0 1 0 18-8l-6 10z" fill="#ffce66"/></g>`,
    instalar: () => `
      <rect x="110" y="106" width="110" height="26" rx="8" fill="#2a2457" stroke="#3fd0f0" stroke-width="3"/>
      <g class="rl-a-paquete"><rect x="140" y="20" width="50" height="44" rx="6" fill="#ffce66"/><path d="M140 34h50M165 20v44" stroke="#c98d00" stroke-width="4"/></g>
      ${[0, 1, 2].map((i) => `<path class="rl-a-flecha" style="animation-delay:${(i * 0.25).toFixed(2)}s" d="M${238} ${40 + i * 18}l10 10 10-10" fill="none" stroke="#a6ff92" stroke-width="5" stroke-linecap="round"/>`).join('')}`,
    rebobinar: () => `
      <g class="rl-a-girar-r" style="transform-origin:160px 78px"><path d="M160 34a44 44 0 1 1-40 26" fill="none" stroke="#3fd0f0" stroke-width="9" stroke-linecap="round"/><path d="M106 48l14 14 6-20z" fill="#3fd0f0"/></g>
      <path d="M160 56v24l16 10" stroke="#ffce66" stroke-width="6" stroke-linecap="round" fill="none"/>`,
    jugar: () => `
      <g class="rl-a-saltar"><path d="M100 70h120a26 26 0 0 1 22 40l-10 16a14 14 0 0 1-22 2l-14-14h-52l-14 14a14 14 0 0 1-22-2l-10-16a26 26 0 0 1 22-40z" fill="#2a2457" stroke="#b14cff" stroke-width="3"/>
        <path d="M120 92h20M130 82v20" stroke="#74f4ff" stroke-width="6" stroke-linecap="round"/><circle cx="196" cy="88" r="6" fill="#ff4fa3"/><circle cx="208" cy="100" r="6" fill="#a6ff92"/></g>
      ${[0, 1, 2].map((i) => `<path class="rl-a-chispa" style="animation-delay:${(i * 0.4).toFixed(2)}s" d="M${110 + i * 60} ${30 + (i % 2) * 14}l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#ffce66"/>`).join('')}`,
    listo: () => `
      ${Array.from({ length: 14 }, (_, i) => `<rect class="rl-a-confeti" style="animation-delay:${((i * 0.13) % 1.4).toFixed(2)}s;fill:${['#ff4fa3', '#3fd0f0', '#ffce66', '#a6ff92', '#b14cff'][i % 5]}" x="${20 + i * 22}" y="-10" width="8" height="12" rx="2"/>`).join('')}
      <g class="rl-a-pop" style="transform-origin:160px 80px"><circle cx="160" cy="80" r="38" fill="#a6ff92"/><path d="M142 80l12 13 24-28" fill="none" stroke="#0c2a14" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></g>`,
  };

  // Frases que van rotando: un poco de humor y, sobre todo, qué está pasando de verdad
  const frases = {
    triturar: [
      ['Metiendo el programa en la trituradora…', 'Feeding the program to the shredder…'],
      ['Primero usa su propio desinstalador; luego busca lo que deja atrás.', 'First its own uninstaller runs; then I look for what it leaves behind.'],
      ['Lo que quede va a la cuarentena unos días, por si acaso.', 'Anything left goes to quarantine for a few days, just in case.'],
    ],
    buscar: [
      ['Buscando con la lupa…', 'Searching with the magnifier…'],
      ['Solo miro, no borro nada: luego tú decides.', 'I only look, I do not delete anything: you decide later.'],
      ['Los archivos temporales son copias que Windows y los programas ya no necesitan.', 'Temporary files are copies Windows and your apps no longer need.'],
    ],
    barrer: [
      ['Barriendo la basura del disco…', 'Sweeping junk off the disk…'],
      ['Si un archivo está en uso, lo salto: no se rompe nada.', 'If a file is in use, I skip it: nothing breaks.'],
      ['Al terminar te digo cuánto espacio recuperaste.', 'When done I will tell you how much space you got back.'],
    ],
    reparar: [
      ['Apretando tornillos…', 'Tightening screws…'],
      ['Un driver es el "traductor" entre Windows y una pieza de tu PC.', 'A driver is the "translator" between Windows and a part of your PC.'],
    ],
    instalar: [
      ['Descargando e instalando…', 'Downloading and installing…'],
      ['Windows Update puede tardar varios minutos: puedes seguir usando el PC.', 'Windows Update can take several minutes: you can keep using the PC.'],
    ],
    rebobinar: [
      ['Volviendo todo a como estaba…', 'Putting everything back as it was…'],
    ],
    jugar: [
      ['Dejando el PC listo para jugar…', 'Getting the PC ready to play…'],
      ['Al terminar, un botón lo devuelve todo a como estaba.', 'When you finish, one button puts everything back.'],
    ],
    listo: [['¡Listo!', 'Done!']],
  };

  const elegir = (texto = '') => {
    const t = texto.toLowerCase();
    if (/desinstal|uninstall|triturad|quit/.test(t)) return 'triturar';
    if (/restaur|deshac|undo|restore|cuarentena|quarantine/.test(t)) return 'rebobinar';
    if (/limpi|clean|borr|papelera|recycle/.test(t) && !/analiz|anali|scan/.test(t)) return 'barrer';
    if (/driver|repar|arregl|fix|dispositiv/.test(t)) return 'reparar';
    if (/actualiz|instal|update|winget/.test(t)) return 'instalar';
    if (/juego|game/.test(t)) return 'jugar';
    return 'buscar';
  };
  const mood = { triturar: 'piensa', buscar: 'piensa', barrer: 'normal', reparar: 'piensa', instalar: 'normal', rebobinar: 'normal', jugar: 'gafas', listo: 'feliz' };

  // HTML de la escena. tipo: uno de los de arriba o un texto libre (se elige por palabras clave).
  function escena(tipo, opts = {}) {
    const k = props[tipo] ? tipo : elegir(tipo);
    const inicial = String(opts.nombre || '?').trim().slice(0, 2).toUpperCase();
    const lista = frases[k] || frases.buscar;
    const [es, en] = lista[0];
    return `<div class="rl-escena rl-e-${k}" data-escena="${k}" aria-hidden="true">
      <div class="rl-e-bot">${retro(mood[k] || 'normal')}</div>
      <svg class="rl-e-props" viewBox="0 0 320 150">${props[k](inicial)}</svg>
      <div class="rl-e-frase" data-frases="${e(JSON.stringify(lista))}">${e(T(es, en))}</div></div>`;
  }

  // Rotación de frases: un solo temporizador para todas las escenas visibles; nada si la ventana está oculta
  let paso = 0;
  setInterval(() => {
    if (document.hidden) return;
    paso++;
    for (const el of document.querySelectorAll('.rl-e-frase[data-frases]')) {
      try {
        const lista = JSON.parse(el.dataset.frases);
        const [es, en] = lista[paso % lista.length];
        el.textContent = T(es, en);
      } catch {}
    }
  }, 5200);

  window.rlEscena = { html: escena, elegir };
})();
