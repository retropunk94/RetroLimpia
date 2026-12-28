"use strict";
window.six = (() => {
  const invoke = window.__TAURI__.core.invoke;
  const items = NAV.filter(Array.isArray),
    ids = items.map((x) => x[0]);
  const presets = {
    daily: ["segunda", "limpieza", "arranque"],
    game: ["juego", "procesos", "hardware"],
    stream: ["procesos", "juego", "arranque"],
    work: ["arranque", "privacidad", "actualizaciones"],
    laptop: ["segunda", "hardware", "limpieza"],
  };
  const names = () => ({
    daily: L("Diario", "Daily"),
    game: "Gaming",
    stream: "Streaming",
    work: L("Trabajo", "Work"),
    laptop: L("Portátil", "Laptop"),
  });
  const pick = (x, a) => (a.includes(x) ? x : a[0]);
  const clean = (x, a) =>
    Array.isArray(x) ? [...new Set(x.filter((k) => a.includes(k)))] : [];
  const cards = ["vitals", "favorites", "tools", "timeline"];
  const THEMES = ["grafito", "nova", "light", "oled", "cyber", "minimal", "classic"];
  const themeAccent = (t) => ({ grafito: "#ff4fa3", light: "#7c4dff", minimal: "#5eead4" })[t] || "#9e8aff";
  function validate(x = {}) {
    if (!x || typeof x !== "object") x = {};
    const profile = pick(x.profile, Object.keys(presets));
    return {
      profile,
      // Diseño 2 (6.0.5): "Grafito neón" pasa a ser el tema por defecto. Quien tenía el de
      // antes sin tocar (Nova con su violeta) pasa al nuevo; quien eligió otro lo conserva.
      ...(() => {
        const nuevo = x.design !== 2;
        let theme = pick(nuevo && (!x.theme || x.theme === "nova") ? "grafito" : x.theme, THEMES);
        let accent = /^#[a-f0-9]{6}$/i.test(x.accent) ? x.accent.toLowerCase() : "";
        if (!accent || (nuevo && accent === "#9e8aff")) accent = themeAccent(theme);
        return { theme, accent, design: 2 };
      })(),
      tone: pick(x.tone, ["friendly", "brief", "tech"]),
      skin: pick(x.skin, ["ice", "sun", "rose", "lime"]),
      level: pick(x.level, ["guided", "regular", "expert"]),
      size: pick(x.size, ["100", "110", "120"]),
      motion: x.motion !== false,
      glass: x.glass !== false,
      cursor: x.cursor !== false,
      favorites: Array.isArray(x.favorites)
        ? clean(x.favorites, ids)
        : presets[profile].slice(),
      order: (() => {
        const o = clean(x.order, ids);
        for (const id of ids) if (!o.includes(id)) { const prev = ids[ids.indexOf(id) - 1]; o.splice(prev && o.includes(prev) ? o.indexOf(prev) + 1 : o.length, 0, id); }
        return o;
      })(),
      cards: Array.isArray(x.cards) ? clean(x.cards, cards) : cards.slice(),
    };
  }
  const prefs = () => validate(S.settings.studio);
  const styleKey = () => prefs().skin;
  const name = (id) => {
    const n = items.find((v) => v[0] === id);
    return n ? L(n[1], n[2]) : "";
  };
  function navigation() {
    return prefs().order.map((k) => items.find((n) => n[0] === k));
  }
  const svg = (id) =>
    `<svg viewBox="0 0 24 24" class="s-icon" aria-hidden="true">${ICONS[id]}</svg>`;
  const btn = (k, v, c = "") =>
    `<button type="button" class="s-btn ${c}" data-six="${k}">${v}</button>`;
  const nav = (k) =>
    `<button class="s-btn" data-nav="${k}">${svg(k)}${name(k)}</button>`;
  let serial = 0;
  function robot(mood = "normal") {
    const id = "nova" + ++serial,
      ink = {
        ice: "#74f4ff",
        sun: "#ffce66",
        rose: "#ff83d7",
        lime: "#a6ff92",
      }[styleKey()];
    const eyes = ["feliz", "guino", "duerme"].includes(mood)
      ? '<path d="M83 99Q93 82 104 99M134 99Q145 82 156 99" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>'
      : '<g class="s-eyes"><rect x="86" y="78" width="15" height="32" rx="8"/><rect x="139" y="78" width="15" height="32" rx="8"/><path d="M109 111q11 10 22 0" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></g>';
    return `<svg class="s-bot" viewBox="0 0 240 220" aria-hidden="true" style="color:${ink}">
 <defs><linearGradient id="${id}metal" x2=".65" y2="1"><stop stop-color="white"/><stop offset=".42" stop-color="#e6ebff"/><stop offset=".76" stop-color="#acb6ec"/><stop offset="1" stop-color="#595694"/></linearGradient>
 <linearGradient id="${id}glass" x2=".38" y2="1"><stop stop-color="#3e417a"/><stop offset=".5" stop-color="#10132f"/><stop offset="1" stop-color="#1b204c"/></linearGradient></defs>
 <ellipse cx="120" cy="207" rx="45" ry="5" fill="currentColor" opacity=".27"/>
 <g class="s-hover" fill="url(#${id}metal)" stroke="#393461" stroke-width="2">
 <path d="M82 136C70 204 164 219 160 133Z"/><path fill="#282659" d="M93 148Q120 161 148 148L139 170Q119 183 101 170Z"/><circle cx="120" cy="165" r="6" fill="currentColor"/>
 <rect x="51" y="141" width="23" height="43" rx="13" transform="rotate(27 63 160)"/><g class="s-wave"><rect x="168" y="134" width="24" height="42" rx="13" transform="rotate(-34 180 154)"/></g>
 <g transform="rotate(-5 120 90)"><path d="M120 43V22" stroke-width="6"/><circle cx="120" cy="17" r="9" fill="currentColor"/>
 <rect x="26" y="72" width="188" height="47" rx="18" fill="#6154b3"/><rect x="39" y="35" width="162" height="115" rx="51"/>
 <rect x="51" y="50" width="138" height="87" rx="39" fill="url(#${id}glass)"/>
 <path d="M70 70Q83 55 112 58" fill="none" stroke="#7679c9" stroke-width="4" stroke-linecap="round"/>
 <g fill="currentColor" stroke="none">${eyes}</g>
 <path d="M68 109h9m86 0h9" stroke="#fb8bbf" stroke-width="4" stroke-linecap="round"/>
 ${mood === "piensa" ? '<path d="M107 69h26" stroke="currentColor" stroke-width="4"/>' : mood === "preocupado" ? '<path d="M79 69l22 6M137 75l24-6" stroke="#ffd279" stroke-width="5"/>' : ""}
 </g></g></svg>`;
  }
  const portrait = () => (modoMascota() === "off" ? "" : robot(animoActual()));
  function intro() {
    $("#modal").innerHTML =
      `<div class="modal s-intro" role="dialog" aria-modal="true"><div class="s-stage">${portrait()}</div>
 <div class="s-kicker">RETROLIMPIA &nbsp; / &nbsp; ${quien() === "nuevo" ? L("BIENVENIDA", "WELCOME") : "06"}</div>${quien() === "nuevo"
   ? `<h2>${L("¡Hola! Soy Retro.", "Hi! I’m Retro.")}</h2>
 <p>${L("Te ayudo a que tu PC vaya más rápido y más limpia, aunque no sepas nada de informática. Te explico cada cosa antes de tocarla y <b>casi todo se puede deshacer</b>.", "I help your PC run faster and cleaner, even if you know nothing about computers. I explain everything before touching it and <b>almost everything can be undone</b>.")}</p>`
   : `<h2>${L("Reconstruida desde cero. Mucho más potente.", "Rebuilt from scratch. More powerful than ever.")}</h2>
 <p>${L("Soy Retro. Te guiaré por el nuevo escritorio. Puedes analizar, comparar y revisar mis consejos antes de decidir qué cambiar.", "I’m Retro. Explore your new dashboard, compare results and check my tips before making changes.")}</p>`}
 <p class="s-muted">${L("La aplicación no tiene firma de editor de Windows. Verifica su origen. Algunas acciones necesitan permisos de administrador y no todas pueden deshacerse.", "This app has no Windows publisher signature. Check its source. Some actions need administrator access and cannot be undone.")}</p>
 <div class="foot"><button class="btn primary" data-act="trustOk">${quien() === "nuevo" ? L("Empezar", "Get started") : L("Conocer la versión 6", "Explore version 6")} →</button><button class="btn ghost" data-open="https://github.com/retropunk94/RetroLimpia">GitHub</button></div></div>`;
    $("#modal").classList.remove("hidden");
    $("#modal [data-act]").focus();
  }
  // ---------- Tour adaptado a cada persona ----------
  // nuevo: nunca usó RetroLimpia → tour completo.
  // v4: viene de RetroLimpia 4 → "así es la 6".
  // v6: ya usaba la 6 y se actualizó → solo lo nuevo desde su versión (si no hay nada, no molesta).
  const NUEVO = {
    "6.0.5": [
      ["inicio", "", "Diseño nuevo, más claro", "A cleaner new design",
        "Estrenamos el tema <b>Grafito neón</b>: menos colores chillones, más fácil de leer y con animaciones suaves. Si prefieres otro, lo cambias en <b>Personalizar</b>. En PCs modestos las animaciones se apagan solas.",
        "Meet the <b>Graphite neon</b> theme: calmer colors, easier to read and smooth animations. Prefer another one? Change it in <b>Customize</b>. On modest PCs animations turn off by themselves."],
      ["segunda", "", "Segunda vida para tu PC", "A second life for your PC",
        "¿Tu PC es viejita o va muy lenta? <b>Segunda vida</b> la revisa, te explica qué la frena y la optimiza paso a paso. Todo se guarda para poder <b>volver atrás</b>.",
        "Is your PC old or very slow? <b>Second life</b> checks it, explains what slows it down and optimizes it step by step. Everything is saved so you can <b>go back</b>."],
      ["programas", "", "Desinstalar sin dejar rastro", "Uninstall without a trace",
        "Al quitar un programa, busco también lo que deja escondido: <b>carpetas, tareas y entradas del registro</b>. Antes de borrar te lo enseño, y va a la cuarentena por si acaso.",
        "When you remove a program I also look for what it leaves hidden: <b>folders, tasks and registry entries</b>. I show them first and they go to quarantine just in case."],
      ["formateo", "", "Programas para empezar de cero", "Programs for a fresh start",
        "¿Acabas de formatear? Elige tu perfil (<b>gamer, estudiante, creador, oficina…</b>) y te propongo programas buenos y gratuitos, sin basura.",
        "Just reinstalled Windows? Pick your profile (<b>gamer, student, creator, office…</b>) and I suggest good free programs, no junk."],
      ["ajustes", "", "Explícamelo fácil", "Explain it simply",
        "Cada sección tiene ahora una guía corta que te dice <b>qué es, para qué sirve y si es seguro</b>. Si ya te la sabes, la ocultas desde Ajustes.",
        "Every section now has a short guide that tells you <b>what it is, what it is for and whether it is safe</b>. Already know it? Hide it in Settings."],
    ],
  };
  const vNum = (v) => String(v || "0").split(/[.-]/).slice(0, 3).map((n) => Number(n) || 0);
  const vMayor = (a, b) => { const x = vNum(a), y = vNum(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
  const quien = () => {
    const st = S.settings || {};
    if (!st.tourVisto) return "nuevo";
    if (!st.tourVersion || !/^6\./.test(st.tourVersion)) return "v4";
    return "v6";
  };
  const novedades = () =>
    Object.keys(NUEVO)
      .filter((v) => vMayor(v, S.settings.tourVersion) && !vMayor(v, S.info.version))
      .sort((a, b) => (vMayor(a, b) ? 1 : -1))
      .flatMap((v) => NUEVO[v]);
  const needsTour = () =>
    !S.info.test &&
    S.settings.tourVersion !== S.info.version &&
    (quien() !== "v6" || novedades().length > 0);
  function tour(original, mini) {
    if (mini && quien() === "v6") {
      const n = novedades();
      return [
        [null, "", `Novedades de la versión ${S.info.version}`, `What's new in ${S.info.version}`,
          `Te actualizaste desde la ${esc(S.settings.tourVersion)}. Te enseño <b>solo lo nuevo</b>: ${n.length} cosas, menos de un minuto.`,
          `You updated from ${esc(S.settings.tourVersion)}. I'll show you <b>only what's new</b>: ${n.length} things, under a minute.`],
        ...n,
        [null, "", "Listo, todo sigue en su sitio", "Done, everything is where it was",
          "Tus ajustes, juegos y copias de seguridad se mantienen. Si quieres el tour completo, está en <b>Ajustes</b>.",
          "Your settings, games and backups are kept. For the full tour, go to <b>Settings</b>."],
      ];
    }

    const list = [
      [
        null,
        "",
        "RetroLimpia 6 se reconstruyó desde cero",
        "RetroLimpia 6 was rebuilt from scratch",
        "<b>Ahora es mucho más potente.</b> El nuevo motor usa Rust y la interfaz usa Tauri. Soy Retro y te ayudo a detectar duplicados, medir cambios y montar tu propio escritorio. Tus herramientas siguen en el mismo sitio.<br><br><b>7 temas · 5 perfiles · 13 secciones</b>",
        "<b>Now more powerful than ever.</b> A new Rust engine and a redesigned Tauri interface. Find duplicates, compare changes and build your own dashboard. Your tools are still in place.<br><br><b>7 themes · 5 profiles · 13 sections</b>",
      ],
      [
        "inicio",
        "",
        "¿Por qué va lento?",
        "What is slowing me down?",
        "Mira la actividad del equipo. Con <b>Comparar</b> guarda una medición, realiza un cambio y vuelve a medir con los mismos programas abiertos.",
        "Look at live activity. Use <b>Compare</b> before and after a change with the same apps open.",
      ],
      [
        "limpieza",
        "",
        "Encuentra lo que ocupa espacio",
        "Find what takes up space",
        "Abre <b>Mapa de espacio</b> o <b>Duplicados</b> en Inicio. Elige una carpeta y te mostraré los resultados sin borrar archivos.",
        "Open <b>Storage map</b> or <b>Duplicates</b> on Home and pick a folder. No files are deleted.",
      ],
      [
        "ajustes",
        "",
        "Tu espacio de trabajo",
        "Your workspace",
        "Pulsa <b>Personalizar</b> para cambiar mis colores, elegir un perfil y ordenar tus herramientas. <b>Ctrl + K</b> abre el buscador.",
        "Select <b>Customize</b> to change colors, profiles and order. <b>Ctrl + K</b> opens search.",
      ],
    ];
    const end = [
      null,
      "",
      "Tú decides cada cambio",
      "You control each change",
      "Comprueba el riesgo y la recuperación antes de aplicar nada. Pulsa mi cara para consultar consejos o repetir este recorrido.",
      "Review risks and recovery before acting. Click my face for advice or to restart the tour.",
    ];
    // Quien nunca usó RetroLimpia no necesita saber que "se reconstruyó": le damos la bienvenida
    if (quien() === "nuevo")
      list[0] = [null, "", "Bienvenido a RetroLimpia", "Welcome to RetroLimpia",
        "En un minuto te enseño qué hace cada parte. <b>No necesitas saber de informática</b>: te explico todo y nada cambia sin que lo confirmes.<br><br><b>Empieza por \"Revisar mi PC\"</b>: mira tu PC sin tocar nada y te dice qué mejorar.",
        "In one minute I show you what each part does. <b>You do not need to know about computers</b>: I explain everything and nothing changes without your OK.<br><br><b>Start with \"Check my PC\"</b>: it looks at your PC without changing anything and tells you what to improve."];
    return [
      ...list,
      ...(mini
        ? Object.values(NUEVO).flat() // de la 4 a la 6: también lo último
        : original
            .slice(1, -1)
            .filter(
              (t) =>
                ![
                  "inicio",
                  "ajustes",
                  "deshacer",
                  "sel:.retro .rt-cara",
                ].includes(t[0]),
            )
            .flatMap((t) => (t[0] === "programas" ? [NUEVO["6.0.5"][1], t] : [t]))),
      end,
    ];
  }
  function tourHead(i) {
    return `<div class="s-tourhead">${portrait()}<span>RETRO &nbsp; / &nbsp; ${i ? L("GUÍA", "GUIDE") : (quien() === "v6" ? L("NOVEDADES", "WHAT'S NEW") : L("ESTRENO", "PREMIERE")) + " · " + esc(S.info.version)}</span></div>`;
  }
  const history = () => {
    try {
      const h = JSON.parse(localStorage.history6 || "[]");
      return Array.isArray(h)
        ? h.filter((r) => r && Number.isFinite(r.time))
        : [];
    } catch {
      return [];
    }
  };
  function log(r) {
    try {
      localStorage.history6 = JSON.stringify(
        [{ ...r, time: Date.now() }, ...history()].slice(0, 50),
      );
    } catch {
      toast(
        L("No se pudo guardar el historial", "Could not save history"),
        "err",
      );
    }
  }
  let live = null,
    trend = [],
    sampling = false;
  const pct = (v) => (Number.isFinite(v) ? Math.round(v) + "%" : "—");
  async function sample() {
    try {
      const r = await invoke("vitals");
      if (!r.total) return null;
      live = {
        cpu: r.cpu,
        ram: (100 * r.used) / r.total,
        used: r.used,
        time: Date.now(),
      };
      trend.push(live);
      trend = trend.slice(-32);
      return live;
    } catch {
      return null;
    }
  }
  async function measure() {
    await sample();
    const points = [];
    for (let i = 0; i < 4; i++) {
      await new Promise((r) => setTimeout(r, 780));
      const p = await sample();
      if (p) points.push(p);
    }
    if (points.length < 3)
      throw Error(
        L("Faltan muestras. Reintenta.", "Not enough samples. Retry."),
      );
    const avg = (k) => points.reduce((a, b) => a + b[k], 0) / points.length;
    return {
      cpu: avg("cpu"),
      ram: avg("ram"),
      used: avg("used"),
      time: Date.now(),
    };
  }
  async function record(label, before, status) {
    const a = await before,
      b = await sample();
    log({ label, status, a, b });
  }
  function recordScan() {
    log({
      label: L("Revisión", "Checkup"),
      score: S.scan.score,
      findings: S.scan.findings.length,
      errors: Object.values(S.scan.steps).filter((v) => v === "err").length,
    });
  }
  function risk(action) {
    if (!action) return "";
    const copy = {
      junk: [
        "Cachés • algunas se regeneran. Revisa la selección.",
        "Caches • some rebuild. Review selection.",
      ],
      startup: [
        "Reversible • reactiva el programa desde Arranque.",
        "Reversible • enable again in Startup.",
      ],
      bloat: [
        "Puede eliminar datos • guarda una copia antes de desinstalar.",
        "Data loss possible • back up before uninstalling.",
      ],
      wu: [
        "Puede requerir reinicio. No todas las actualizaciones se pueden revertir.",
        "May require restart. Rollback is not always possible.",
      ],
      apps: [
        "Recuperar una versión anterior depende del proveedor.",
        "Rollback depends on the publisher.",
      ],
      segunda: [
        "Reversible • cada ajuste se deshace con su interruptor en Segunda vida.",
        "Reversible • undo each tweak with its switch in Second life.",
      ],
      pnp: [
        "Reversible • si el dispositivo sigue igual, reinicia el PC y vuelve a probar.",
        "Reversible • if the device stays the same, restart and try again.",
      ],
    }[action];
    return `<div class="s-risk">${copy ? L(...copy) : L("Comprueba cómo revertir el cambio antes de continuar.", "Check how to undo before continuing.")}</div>`;
  }
  function graph(k) {
    const points = trend
      .map((r, i) =>
        [
          (i * 120) / Math.max(1, trend.length - 1),
          29 - Math.min(100, r[k]) * 0.26,
        ].join(","),
      )
      .join(" ");
    return `<svg class="s-graph" viewBox="0 0 120 32" preserveAspectRatio="none" aria-hidden="true"><path d="M0 29H120M0 16H120M0 3H120" stroke="currentColor" opacity=".15"/><polyline points="${points}" stroke="currentColor" fill="none" stroke-width="2" stroke-linejoin="round"/></svg>`;
  }
  function vitalHTML() {
    return (
      ["cpu", "ram"]
        .map(
          (k) =>
            `<button class="s-vital" data-six="slow"><small>${k.toUpperCase()}</small><strong>${pct(live?.[k])}</strong>${graph(k)}</button>`,
        )
        .join("") +
      `<button class="s-vital" data-six="compare"><small>${L("ÚLTIMA REVISIÓN", "LAST SCAN")}</small><strong>${history().find((h) => h.score != null)?.score ?? (Array.isArray(S.settings.historial) ? S.settings.historial.slice(-1)[0]?.n : null) ?? "—"}<small> / 100</small></strong></button>`
    );
  }
  function slowText() {
    const t = trend.slice(-4);
    if (t.length < 3)
      return L(
        "Estoy tomando muestras. Vuelve en unos segundos.",
        "Sampling. Check again shortly.",
      );
    if (t.every((x) => x.ram > 85))
      return L(
        "La memoria supera el 85 % en las últimas muestras. Revisa las aplicaciones abiertas y guarda tu trabajo antes de cerrar alguna.",
        "Memory has stayed above 85%. Review open apps and save work before closing anything.",
      );
    if (t.every((x) => x.cpu > 80))
      return L(
        "El procesador lleva varias muestras por encima del 80 %. Ordena Procesos por CPU y revisa qué aplicación lo utiliza.",
        "CPU has stayed above 80%. Sort processes by CPU to see which app is using it.",
      );
    return L(
      "No veo una carga sostenida alta de CPU o RAM en estas muestras. Si el equipo tarda en iniciar, revisa Arranque y el espacio libre de la unidad.",
      "No sustained heavy CPU or RAM load in these samples. Check startup apps and free storage next.",
    );
  }
  const tools = () => [
    ["map", L("Mapa de espacio", "Storage map"), "hardware"],
    ["dupes", L("Duplicados", "Duplicates"), "programas"],
    ["slow", L("¿Por qué va lento?", "Why is it slow?"), "procesos"],
    ["sensors", L("Temperaturas", "Temperatures"), "drivers"],
    ["compare", L("Comparar", "Compare"), "actualizaciones"],
    ["schedule", L("Mantenimiento", "Maintenance"), "arranque"],
  ];
  function dashboard() {
    const p = prefs(),
      guided = p.level === "guided";
    return `<section class="s-desk"><div class="s-top"><span class="s-kicker">${L("MI EQUIPO", "MY PC")} &nbsp; / &nbsp; ${names()[p.profile]}</span>${btn("studio", svg("ajustes") + L("Personalizar", "Customize"))}</div>
 <div class="s-hero"><div class="s-copy"><div class="s-pill"><i></i>${modoMascota() !== "off" ? L("Retro en línea", "Retro online") : L("Análisis local", "Local checks")}</div>
 <h1>${L("¿Cómo está tu PC?", "How is your PC?")}</h1>
 <p>${guided ? L("Reviso el arranque, el espacio y la salud del equipo. Tú eliges qué cambiar.", "I check startup, storage and system health. You choose what to change.") : L("Diagnóstico de Windows, hardware, programas y actualizaciones.", "Windows, hardware, software and update diagnostics.")}</p>
 <div class="s-row"><button class="btn primary big" data-act="scan" ${S.busy ? "disabled" : ""}>${L("Revisar mi PC", "Check my PC")} &nbsp; →</button>${btn("guide", L("Ver consejos", "Get tips"), "s-subtle")}</div></div>
 <button class="s-stage" data-six="guide" aria-label="Retro"><span class="s-orbit"></span>${portrait() || svg("hardware")}</button></div>
 ${p.cards
   .map(
     (k) =>
       ({
         vitals: `<div id="s-vitals">${vitalHTML()}</div>`,
         favorites: p.favorites.length
           ? `<div class="s-label">${L("Mis favoritos", "My favorites")}</div><div class="s-row">${p.favorites.map(nav).join("")}</div>`
           : "",
         tools: `<div class="s-label">${L("Explorar", "Explore")}</div><div class="s-grid">${tools()
           .map(([k, v, i]) => btn(k, svg(i) + v))
           .join("")}</div>`,
         timeline: history().length
           ? `<div class="s-label">${L("Actividad reciente", "Recent activity")}</div>${entries(2)}`
           : "",
       })[k],
   )
   .join("")}</section>`;
  }

  const dialog = document.createElement("dialog");
  dialog.className = "s-dialog";
  dialog.setAttribute("aria-labelledby", "s-title");
  document.body.append(dialog);
  const active = (k) => dialog.open && dialog.dataset.panel === k;
  let baseline = null,
    exploring = false,
    reading = false;
  const close = () => dialog.close();
  function pane(k, title, html) {
    dialog.dataset.panel = k;
    dialog.innerHTML = `<header><h2 id="s-title">${title}</h2>${btn("close", "×", "s-close")}</header><div class="s-content">${html}</div>`;
    if (!dialog.open) dialog.showModal();
  }
  function entries(max = 50) {
    return (
      history()
        .slice(0, max)
        .map(
          (
            r,
          ) => `<article class="s-event"><small>${new Date(r.time).toLocaleString()}</small><b>${esc(String(r.label))} ${r.status === "error" ? "⚠" : r.status === "cancel" ? L("· Cancelada", "· Cancelled") : ""}</b>
 ${r.score != null ? `<meter min="0" max="100" value="${Number(r.score)}"></meter> ${Number(r.score)}/100 · ${Number(r.findings)} ${L("hallazgos", "findings")} ${r.errors ? L("· parcial", "· partial") : ""}` : ""}
 ${r.a && r.b ? `<div>CPU &nbsp; ${pct(r.a.cpu)} → ${pct(r.b.cpu)} &nbsp; · &nbsp; RAM &nbsp; ${pct(r.a.ram)} → ${pct(r.b.ram)}</div>` : ""}</article>`,
        )
        .join("") ||
      L(
        "Aquí aparecerán tus revisiones y cambios.",
        "Your checkups and changes will appear here.",
      )
    );
  }
  function studio() {
    const p = prefs();
    const select = (id, label, opts, v = p[id]) =>
      `<label>${label}<select data-pref="${id}">${Object.entries(opts)
        .map(
          ([val, txt]) =>
            `<option value="${val}" ${v === val ? "selected" : ""}>${txt}</option>`,
        )
        .join("")}</select></label>`;
    const check = (id, label, v) =>
      `<label class="s-checkbox"><input type="checkbox" data-pref="${id}" ${v ? "checked" : ""}>${label}</label>`;
    const labels = [
      L("Actividad", "Activity"),
      L("Favoritos", "Favorites"),
      L("Explorar", "Explore"),
      L("Historial", "History"),
    ];
    pane(
      "studio",
      L("Personalizar", "Customize"),
      `
 <div class="s-custom">
 ${select("profile", L("Perfil de accesos", "Shortcut profile"), names())}
 ${select("level", L("Nivel de ayuda", "Guidance"), { guided: L("Principiante", "Beginner"), regular: L("Intermedio", "Intermediate"), expert: L("Experto", "Expert") })}
 ${select("theme", L("Tema", "Theme"), { grafito: L("Grafito neón", "Graphite neon"), nova: "Nova", light: L("Claro", "Light"), oled: "AMOLED", cyber: "Cyberpunk", minimal: L("Minimalista", "Minimal"), classic: L("Clásico", "Classic") })}
 <label>${L("Color de acento", "Accent")}<input type="color" data-pref="accent" value="${p.accent}"></label>
 ${select("size", L("Escala", "Scale"), { 100: "100%", 110: "110%", 120: "120%" })}
 ${select("mascota", "Retro", { activa: L("Activo", "Active"), tranquila: L("Quieto", "Still"), off: L("Oculto", "Hidden") }, S.settings.mascota)}
 ${select("skin", L("Visor de Retro", "Visor"), { ice: L("Hielo", "Ice"), sun: L("Sol", "Sun"), rose: L("Rosa", "Rose"), lime: L("Lima", "Lime") })}
 ${select("tone", L("Personalidad", "Personality"), { friendly: L("Amigable", "Friendly"), brief: L("Directo", "Direct"), tech: L("Técnico", "Technical") })}
 ${check("motion", L("Animaciones", "Motion"), p.motion)}${check("glass", L("Transparencia", "Transparency"), p.glass)}${check("cursor", L("Cursor de Retro con propulsor", "Retro cursor with jet trail"), p.cursor)}
 </div>
 <p>${L("Los perfiles cambian los accesos y consejos. No modifican Windows.", "Profiles change shortcuts and tips. Windows settings are untouched.")}</p>
 <h3>${L("Tarjetas de inicio", "Home cards")}</h3><div class="s-row">${cards.map((k, i) => check("card-" + k, labels[i], p.cards.includes(k))).join("")}</div>
 <h3>${L("Orden y favoritos", "Order and favorites")}</h3>
 ${p.order.map((k, i) => `<div class="s-sort">${check("fav-" + k, name(k), p.favorites.includes(k))} ${i ? btn("up-" + k, "↑") : ""}${i < p.order.length - 1 ? btn("down-" + k, "↓") : ""}</div>`).join("")}
 <div class="s-row">${btn("export", L("Exportar perfil", "Export profile"))}${btn("import", L("Importar perfil", "Import profile"))}${btn("reset", L("Restablecer diseño", "Reset design"))}</div>`,
    );
  }
  function guide() {
    const p = prefs();
    const tips = {
      daily: L(
        "Empieza con una revisión. Mira los detalles antes de aplicar cambios.",
        "Start with a scan. Read the details before making changes.",
      ),
      game: L(
        "Mide la misma partida con los mismos ajustes. Comprueba los tiempos de fotograma.",
        "Compare the same scene and settings. Check frame times.",
      ),
      stream: L(
        "Abre tu codificador y observa la carga antes de iniciar el directo. Evita cerrar tus fuentes.",
        "Check usage with the encoder open before going live. Keep your sources running.",
      ),
      laptop: L(
        "Compara el rendimiento con la misma fuente de alimentación y revisa la batería en Hardware.",
        "Compare under the same power conditions and check battery health in Hardware.",
      ),
      work: L(
        "Guarda tus documentos antes de revisar el inicio o reiniciar Windows.",
        "Save documents before reviewing startup or restarting Windows.",
      ),
    };
    const contexts = {
      limpieza: L(
        "Revisa la antigüedad y el contenido de cada grupo. No borres una carpeta solo por su tamaño.",
        "Check age and contents. Size alone is not a reason to delete.",
      ),
      arranque: L(
        "Desactivar el inicio no desinstala la aplicación. Conserva la seguridad y los controladores.",
        "Disabling startup does not uninstall an app. Keep security and driver services.",
      ),
      procesos: L(
        "Un pico breve de CPU es normal. Guarda el trabajo antes de cerrar un proceso.",
        "Brief CPU spikes are normal. Save work before closing a process.",
      ),
      programas: L(
        "Haz copia de tus datos antes de desinstalar. La cuarentena no recupera una aplicación entera.",
        "Back up before uninstalling. Quarantine cannot restore a whole app.",
      ),
      drivers: L(
        "Usa el proveedor del dispositivo y confirma el modelo exacto.",
        "Use the device vendor and confirm the exact model.",
      ),
      actualizaciones: L(
        "Conecta el equipo a la corriente antes de actualizar.",
        "Connect to power before updating.",
      ),
      deshacer: L(
        "Comprueba cuándo caducan los archivos y restaura solo lo que reconozcas.",
        "Check expiry dates and restore only files you recognize.",
      ),
    };
    const tip = contexts[S.view] || tips[p.profile];
    const text =
      p.tone === "brief"
        ? tip.split(". ")[0]
        : p.tone === "tech"
          ? tip + " · CPU " + pct(live?.cpu) + " · RAM " + pct(live?.ram)
          : L("Vamos paso a paso. ", "One step at a time. ") + tip;
    return `<div class="s-coach">${portrait()}<p>${text}</p></div><p>${slowText()}</p><div class="s-row">${btn("tour", L("Recorrido completo", "Full tour"))}${btn("new", L("Novedades", "What’s new"))}${btn("studio", L("Personalizar", "Customize"))}</div>`;
  }
  function search() {
    pane(
      "search",
      L("Buscar herramientas", "Search tools"),
      `<input id="s-query" type="search" placeholder="${L("Ej. limpiar, RAM, juegos…", "Try cleanup, RAM, games…")}"><div id="s-results"></div>`,
    );
    const q = $("#s-query"),
      normalize = (s) =>
        s
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");
    const all = [
      ...items.map(([k, a, b]) => [a + " " + b + " " + k, nav(k)]),
      ...tools().map(([k, v, i]) => [v + " " + k, btn(k, svg(i) + v)]),
      [
        "personalizar temas color profile customize",
        btn("studio", L("Personalizar", "Customize")),
      ],
      ["retro ayuda tour", btn("guide", L("Consejos", "Tips"))],
    ];
    q.oninput = () => {
      let s = normalize(q.value.trim());
      s =
        {
          ram: "proces",
          cpu: "proces",
          limpiar: "limpieza",
          juegos: "juego",
          disco: "map",
          storage: "map",
          historial: "compare",
        }[s] || s;
      $("#s-results").innerHTML =
        all
          .filter(([t]) => normalize(t).includes(s))
          .map((x) => x[1])
          .join("") || L("Sin coincidencias", "No matches");
    };
    q.onkeydown = (e) => {
      if (e.key === "Enter") $("#s-results button")?.click();
    };
    q.oninput();
    q.focus();
  }
  function compare() {
    pane(
      "compare",
      L("Antes y después", "Before and after"),
      `<p>${L("Mido el uso medio de CPU y RAM durante unos tres segundos. Repite la misma tarea para comparar. La carga cambia con otros programas y por sí sola no mide la velocidad.", "Compare average CPU and RAM use over about three seconds with the same workload. Usage varies and is not a speed measurement.")}</p>
 <div class="s-row">${btn("measure", sampling ? L("Midiendo…", "Measuring…") : baseline ? L("Medir después", "Measure after") : L("Medir antes", "Measure before"), "s-primary")}${baseline ? btn("again", L("Descartar muestra", "Discard sample")) : ""}</div>
 ${baseline ? `<p>CPU ${pct(baseline.cpu)} · RAM ${pct(baseline.ram)}</p>` : ""}
 <h3>${L("Últimas 50 actividades", "Last 50 activities")}</h3>
 <p>${L("Los cambios registran lecturas puntuales al iniciar y terminar. Consulta el resultado de cada acción para saber si se aplicó.", "Changes record snapshots at start and finish. Check each operation’s result to confirm it was applied.")}</p>
 ${entries()}${btn("clear", L("Borrar historial local", "Clear local activity"))}`,
    );
  }
  async function sensors() {
    if (reading) return;
    reading = true;
    pane(
      "sensors",
      L("Sensores", "Sensors"),
      L("Consultando sensores…", "Reading sensors…"),
    );
    try {
      await loadHardware();
      if (!active("sensors")) return;
      const h = S.hardware;
      const rows = [
        ["CPU · ACPI", h.cpu.temp, ""],
        ...h.gpus.map((g) => [g.nombre, g.temp, ""]),
        ...h.discos.map((d) => [
          d.nombre || d.modelo || L("Disco", "Disk"),
          d.temperatura,
          d.salud,
        ]),
      ];
      pane(
        "sensors",
        L("Sensores y discos", "Sensors and drives"),
        rows
          .map(
            ([k, t, s]) =>
              `<article class="s-event"><b>${esc(k || "GPU")}</b>${Number.isFinite(t) ? t + " °C" : L("Sin lectura", "Unavailable")} ${esc(s || "")}</article>`,
          )
          .join("") +
          `<p>${L("ACPI puede indicar una zona térmica en lugar del núcleo. Los valores dependen del controlador. Actualizo cada minuto mientras esta vista esté abierta.", "ACPI may report a thermal zone, not a CPU core. Readings depend on drivers. Refreshes every minute while open.")}</p>${btn("sensors", L("Actualizar", "Refresh"))} ${nav("hardware")}`,
      );
    } catch (e) {
      if (active("sensors")) pane("sensors", "Hardware", esc(String(e)));
    } finally {
      reading = false;
    }
  }
  async function explore(dupes) {
    if (exploring) return;
    const key = dupes ? "dupes" : "map",
      title = tools().find((t) => t[0] === key)[1];
    exploring = true;
    pane(
      key,
      title,
      `<p>${L("Elige una carpeta local. Solo lectura.", "Choose a local folder. Read only.")}</p>${btn("stop", L("Cancelar", "Cancel"))}`,
    );
    try {
      const r = await invoke("explore", { duplicates: dupes });
      if (!active(key)) return;
      if (!r) return close();
      const rows = r.rows
        .map(
          ([k, n]) =>
            `<div class="s-bar"><span>${k === "." ? L("Archivos sueltos", "Loose files") : esc(k)}</span><b>${fmtBytes(n)}</b><i style="width:${(100 * n) / Math.max(1, r.bytes)}%"></i></div>`,
        )
        .join("");
      const groups = r.groups
        .map(
          (g) =>
            `<details><summary>${g.count} × ${fmtBytes(g.size)}</summary>${g.paths.map((p) => `<button class="s-path" data-reveal="${esc(p)}">${esc(p)}</button>`).join("")}</details>`,
        )
        .join("");
      pane(
        key,
        title,
        `<p>${esc(r.root)} · ${fmtBytes(r.bytes)} · ${r.files} ${L("archivos", "files")} · ${r.skipped} ${L("omitidos", "skipped")}</p>
 <p>${dupes ? L("Mismo tamaño y SHA-256. Pueden ser enlaces al mismo archivo. Pulsa una ruta para localizarla. Hasta 100 grupos y 12 rutas por grupo.", "Same size and SHA-256. Hard links may point to one file. Click a path to locate it. Up to 100 groups and 12 paths each.") : L("Las 20 entradas más grandes del primer nivel. Tamaños lógicos.", "Top 20 first-level entries by logical size.")}</p>
 ${r.limited ? `<p class="s-risk">${L("Resultado parcial. Límite de 100 000 entradas, 8 GiB leídos o 100 grupos.", "Partial results. Limit of 100,000 entries, 8 GiB read or 100 groups.")}</p>` : ""}
 ${dupes ? groups || L("Sin coincidencias entre los archivos revisados.", "No matches among checked files.") : rows}
 <div class="s-row">${btn(key, L("Otra carpeta", "Another folder"))}</div>`,
      );
    } catch (e) {
      if (active(key)) pane(key, title, esc(String(e)));
    } finally {
      exploring = false;
    }
  }

  function schedule() {
    pane(
      "schedule",
      L("Mantenimiento", "Maintenance"),
      `<p>${L("Revisión de cachés y actualizaciones al iniciar sesión y mientras RetroLimpia esté en la bandeja. Se aplaza durante otras tareas. Solo avisa, no elimina archivos. Al activar se inicia con Windows.", "Check caches and updates at login and in the tray. Waits for tasks to finish. Reports only, never deletes. Enabling starts RetroLimpia with Windows.")}</p>
 <p>${esc(S.settings.ultimoResumen || "")}</p>
 <label>${L("Frecuencia", "Frequency")} <select id="s-days">${[...new Set([1, 3, 7, 14, 30, S.settings.frecuenciaDias || 3])].map((d) => `<option value="${Number(d)}" ${d === S.settings.frecuenciaDias ? "selected" : ""}>${Number(d)} ${L("día(s)", "day(s)")}</option>`).join("")}</select></label>
 <div class="s-row">${btn("enable", S.settings.inicioWindows ? L("Guardar intervalo", "Save interval") : L("Activar", "Enable"))}${S.settings.inicioWindows ? btn("disable", L("Desactivar inicio y avisos", "Disable startup and reminders")) : ""}</div>`,
    );
  }
  function show(k) {
    if (k === "search") return search();
    if (k === "studio") return studio();
    if (k === "guide") return pane(k, "Retro", guide());
    if (k === "compare") return compare();
    if (k === "slow")
      return pane(
        k,
        L("Diagnóstico de carga", "Load diagnosis"),
        `<p id="s-slow">${slowText()}</p>${nav("procesos")} ${nav("arranque")} ${btn("map", L("Mapa de espacio", "Storage map"))}`,
      );
    if (k === "sensors") return sensors();
    if (k === "map" || k === "dupes") return explore(k === "dupes");
    if (k === "schedule") return schedule();
  }
  let lastView = "";
  function paint() {
    if (lastView !== S.view) {
      lastView = S.view;
      const hints = {
        programas: L(
          "Guarda los datos de la aplicación antes de quitarla.",
          "Back up app data before uninstalling.",
        ),
        limpieza: L(
          "Prueba el mapa para identificar las carpetas más grandes sin borrar nada.",
          "Try the map to spot large folders without deleting files.",
        ),
        deshacer: L(
          "Comprueba la fecha de cada copia antes de restaurarla.",
          "Check backup dates before restoring.",
        ),
        juego: L(
          "Guarda tu trabajo antes de cerrar aplicaciones para jugar.",
          "Save your work before closing other apps.",
        ),
      };
      if (
        !S.info.test &&
        hints[S.view] &&
        !S.busy &&
        prefs().level === "guided" &&
        $("#tour").classList.contains("hidden")
      )
        retroDice(hints[S.view], 4800, "six-" + S.view);
    }
    const p = prefs(),
      d = document.body;
    d.dataset.theme = p.theme;
    d.dataset.glass = String(p.glass && !modoLigero());   // el desenfoque es caro en gráficas viejas
    // PCs modestos: movimiento "suave" (transiciones cortas y baratas, sin bucles ni desenfoques)
    d.dataset.motion = !p.motion || modoMascota() === "tranquila" ? "false" : modoLigero() ? "suave" : "true";
    d.dataset.level = p.level;
    d.style.setProperty("--accent", p.accent);
    window.rlCursor?.set(p.cursor && modoMascota() !== "off");
    d.style.setProperty("--scale", String(Number(p.size) / 100));
    const header = $(".titlebar");
    if (header && !$("#s-actions")) {
      const wrap = document.createElement("div");
      wrap.id = "s-actions";
      wrap.innerHTML =
        btn("search", `<span>${L("Buscar", "Search")}</span> Ctrl K`) +
        btn("studio", svg("ajustes"));
      wrap.lastChild.setAttribute("aria-label", L("Personalizar", "Customize"));
      if (window.rlSupport?.methods(S.info).length) {
        const give = document.createElement("button");
        give.id = "s-donate";
        give.onclick = showDonate;
        wrap.prepend(give);
      }
      $("#quickHome").before(wrap);
    }
    if ($("#s-donate")) $("#s-donate").textContent = L("♥ Donar", "♥ Donate");
    if ($("#s-actions span"))
      $("#s-actions span").textContent = L("Buscar", "Search");
    if ($("#quickHome"))
      $("#quickHome").textContent = L("Panel rápido", "Quick panel");
    if (S.view === "ajustes")
      $("#main .view")?.insertAdjacentHTML(
        "afterbegin",
        `<div class="s-row">${btn("studio", L("Personalizar", "Customize"))}${btn("new", L("Novedades", "What’s new"))}${btn("schedule", L("Mantenimiento", "Maintenance"))}</div>`,
      );
    if (S.view === "limpieza")
      $("#main .view")?.insertAdjacentHTML(
        "afterbegin",
        `<div class="s-row">${btn("map", L("Mapa de espacio", "Storage map"))}${btn("dupes", L("Duplicados", "Duplicates"))}</div>`,
      );
  }
  async function save(p, extra = {}) {
    const prev = dialog.querySelector(".s-content")?.scrollTop || 0;
    S.settings = await rl.setSettings({ studio: validate(p), ...extra });
    render();
    if (active("studio")) {
      studio();
      dialog.querySelector(".s-content").scrollTop = prev;
    }
  }
  dialog.addEventListener("change", async (e) => {
    const k = e.target.dataset.pref;
    if (!k) return;
    const v = e.target.type === "checkbox" ? e.target.checked : e.target.value,
      p = prefs(),
      extra = {};
    if (k.startsWith("fav-") || k.startsWith("card-")) {
      const a = k.startsWith("fav-") ? "favorites" : "cards",
        id = k.split("-")[1];
      p[a] = v ? [...p[a], id] : p[a].filter((x) => x !== id);
    } else if (k === "mascota") extra.mascota = v;
    else {
      // Al cambiar de tema, el acento sigue al tema si no lo habías personalizado
      if (k === "theme" && p.accent === themeAccent(p.theme)) p.accent = themeAccent(v);
      p[k] = v;
      if (k === "profile") p.favorites = presets[v].slice();
      if (k === "level") extra.modoExperto = v === "expert";
    }
    await save(p, extra);
  });
  dialog.addEventListener("cancel", () => {
    if (exploring) invoke("cancel_space");
  });
  dialog.addEventListener("click", (e) => {
    if (e.target.closest("[data-nav]")) close();
  });
  document.addEventListener("keydown", (e) => {
    if (
      e.ctrlKey &&
      e.key.toLowerCase() === "k" &&
      $("#tour").classList.contains("hidden") &&
      $("#modal").classList.contains("hidden") &&
      !exploring
    ) {
      e.preventDefault();
      search();
    }
  });
  document.addEventListener("click", async (e) => {
    const el = e.target.closest("[data-six]");
    if (!el) return;
    const k = el.dataset.six;
    try {
      if (k === "close" || k === "stop") {
        if (exploring) await invoke("cancel_space");
        return close();
      }
      if (k === "tour" || k === "new") {
        close();
        return startTour(k === "new");
      }
      if (k === "reset") return await save({});
      if (k === "export" || k === "import") {
        close();
        return await (k === "export" ? cfgExport() : cfgImport());
      }
      if (k === "enable" || k === "disable") {
        const r = await rl.autostart(
          k === "enable",
          Number($("#s-days").value),
        );
        if (!r.ok)
          throw Error(
            L(
              "No pude cambiar el inicio de Windows",
              "Could not change Windows startup",
            ),
          );
        S.settings = r.settings;
        return schedule();
      }
      if (k === "measure" && !sampling) {
        sampling = true;
        compare();
        try {
          const m = await measure();
          if (!baseline) baseline = m;
          else {
            log({
              label: L("Comparación manual", "Manual comparison"),
              a: baseline,
              b: m,
            });
            baseline = null;
          }
        } finally {
          sampling = false;
          if (active("compare")) compare();
        }
        return;
      }
      if (k === "again" && !sampling) {
        baseline = null;
        return compare();
      }
      if (k === "clear") {
        if (
          confirm(
            L(
              "¿Borrar las comparaciones y la actividad de este panel?",
              "Clear activity and comparisons from this panel?",
            ),
          )
        ) {
          localStorage.removeItem("history6");
          render();
          compare();
        }
        return;
      }
      if (/^(up|down)-/.test(k)) {
        const p = prefs(),
          [a, id] = k.split("-"),
          i = p.order.indexOf(id),
          j = i + (a === "up" ? -1 : 1);
        if (i >= 0 && p.order[j]) {
          [p.order[i], p.order[j]] = [p.order[j], p.order[i]];
          await save(p);
        }
        return;
      }
      await show(k);
    } catch (err) {
      if (dialog.open) pane("error", "Retro", esc(String(err)));
      else toast(String(err), "err");
    }
  });
  setInterval(async () => {
    if (
      document.hidden ||
      !S.info.version ||
      S.info.test ||
      sampling ||
      reading ||
      exploring ||
      S.busy ||
      (!$("#s-vitals") && !active("slow"))
    )
      return;
    if (modoLigero() && live && Date.now() - live.time < 15000) return;
    await sample();
    const v = $("#s-vitals");
    if (v && !v.contains(document.activeElement)) v.innerHTML = vitalHTML();
    if (active("slow") && $("#s-slow")) $("#s-slow").textContent = slowText();
  }, 3200);
  setInterval(() => {
    if (active("sensors") && !document.hidden && !S.busy) sensors();
  }, 60000);
  return {
    paint,
    studio,
    robot,
    styleKey,
    show,
    navigation,
    dashboard,
    tour,
    tourHead,
    needsTour,
    intro,
    sample,
    record,
    recordScan,
    risk,
    validate,
  };
})();
