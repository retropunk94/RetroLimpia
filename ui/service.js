(() => {
  const api = window.__TAURI__.core;
  const call = (op, arg = null) => api.invoke("desk", { op, arg });
  const callbacks = {},
    on = (k) => (fn) => {
      (callbacks[k] ??= new Set()).add(fn);
      return () => callbacks[k].delete(fn);
    },
    emit = (k, v) => callbacks[k]?.forEach((fn) => fn(v));
  const defaults = {
    idioma: "es",
    modoExperto: false,
    restosAutomaticos: true,
    puntoRestauracion: true,
    confianzaVista: false,
    diasCuarentena: 7,
    inicioWindows: false,
    recordatoriosPreguntado: false,
    frecuenciaDias: 3,
    ultimaRevision: 0,
    procesosAviso: false,
    bandejaAvisada: false,
    notificaciones: true,
    tourVisto: false,
    ultimoResumen: "",
    relanzarEnBandeja: false,
    ultimaVersion: "",
    modoLigero: "auto",
    mascota: "activa",
    mascotaPresentada: false,
    misJuegos: [],
    juegoAuto: false,
    juegoIntensidad: "equilibrado",
    juegoCerrar: [],
    juegoReabrir: true,
    juegoPartidas: 0,
    formateoPasos: {},
    sonidoAvisos: true,
    wgSolos: {},
    wgOk: {},
    wgNoAplica: {},
  };
  const portableKeys = [
    "idioma",
    "modoExperto",
    "restosAutomaticos",
    "puntoRestauracion",
    "diasCuarentena",
    "frecuenciaDias",
    "modoLigero",
    "mascota",
    "misJuegos",
    "juegoAuto",
    "juegoIntensidad",
    "juegoCerrar",
    "juegoReabrir",
  ];
  function filter(x) {
    const picked = {};
    for (const k of portableKeys) {
      if (x && Object.hasOwn(x, k) && typeof x[k] === typeof defaults[k])
        picked[k] = x[k];
    }
    if (picked.misJuegos)
      picked.misJuegos = Array.isArray(picked.misJuegos)
        ? picked.misJuegos
            .filter(
              (g) =>
                typeof g?.ruta === "string" &&
                /^[a-z]:\\.*\.exe$/i.test(g.ruta),
            )
            .map((g) => ({
              ruta: g.ruta,
              nombre: String(g.nombre || "Juego").slice(0, 80),
            }))
            .slice(0, 100)
        : [];
    if (picked.juegoCerrar)
      picked.juegoCerrar = Array.isArray(picked.juegoCerrar)
        ? picked.juegoCerrar.filter(
            (n) => typeof n === "string" && /^[\w .-]{1,60}$/.test(n),
          )
        : [];
    for (let k of ["diasCuarentena", "frecuenciaDias"])
      if (
        k in picked &&
        (!Number.isInteger(picked[k]) || picked[k] < 1 || picked[k] > 365)
      )
        delete picked[k];
    return picked;
  }
  let config = { ...defaults },
    test = false,
    inUse = false,
    pending = 0,
    worker = false,
    missing = 0,
    serial = 0;
  const ready = (async () => {
    test = await api.invoke("self_test");
    if (test) {
      Object.assign(config, {
        confianzaVista: true,
        tourVisto: true,
        recordatoriosPreguntado: true,
        mascotaPresentada: true,
      });
      return;
    }
    let raw;
    try {
      raw = JSON.parse(localStorage.getItem("rl5Settings"));
    } catch {}
    const bridge = await call("bridge").catch(() => false);
    const existing = raw && typeof raw === "object" && !Array.isArray(raw);
    if (!existing || bridge) {
      const old = await call("saved").catch(() => null);
      // Never commit defaults over an unreadable Electron profile.
      if (bridge && (!old || !Object.keys(old).length)) return;
      const imported = filter(old);
      if (bridge) {
        for (const [key, initial] of Object.entries(defaults)) {
          if (portableKeys.includes(key) || ["ultimaVersion","relanzarEnBandeja"].includes(key)) continue;
          const v = old[key];
          if (typeof v !== typeof initial || v === null || Array.isArray(v)) continue;
          if (typeof v === "number" && (!Number.isSafeInteger(v) || v < 0)) continue;
          imported[key] = v;
        }
        // A profile already used with 5.x takes priority, including explicit false.
        raw = { ...imported, ...(existing ? raw : {}) };
        if (!existing && raw.inicioWindows && !(await call("start", true))) return;
      } else {
        raw = { ...imported, juegoAuto: false, ultimaVersion: "" };
      }
      localStorage.rl5Settings = JSON.stringify(raw);
      if (bridge) {
        const persisted = JSON.parse(localStorage.rl5Settings);
        const keys = Object.keys(imported);
        if (!keys.every(k => JSON.stringify(raw[k]) === JSON.stringify(persisted[k]))) return;
        await call("bridgeReady", { existing: !!existing, keys });
      }
    }
    config = { ...defaults, ...raw };
  })();
  async function save(x) {
    await ready;
    let merged = { ...config, ...x };
    if (!test) localStorage.rl5Settings = JSON.stringify(merged);
    config = merged;
    return { ...config };
  }
  const readOnly = new Set([
    "listar",
    "analizar",
    "buscar",
    "revisar",
    "estado",
  ]);
  const queue = [],
    inflight = new Map();
  function drain() {
    while (queue.length && pending < (config.modoLigero === "on" ? 1 : 3)) {
      const task = queue.shift();
      pending++;
      task().finally(() => {
        pending--;
        drain();
      });
    }
  }
  function run(name, params = {}) {
    const read =
      readOnly.has(params.accion) ||
      ["hardware", "reinicios", "programas", "restos", "residuos"].includes(
        name,
      );
    const key = JSON.stringify([name, params]),
      id = serial;
    if (read && inflight.has(key)) return inflight.get(key);
    const start = async () => {
      if (test && name === "actualizaciones")
        return { apps: [], windows: [], error: "Autoprueba sin conexión" };
      if (
        name === "limpieza" &&
        params.accion === "limpiar" &&
        !confirm(
          config.idioma === "en"
            ? "Advanced cleanup permanently deletes the selected files. Continue?"
            : "La limpieza avanzada elimina definitivamente los archivos de las categorías seleccionadas. ¿Continuar?",
        )
      )
        throw Error("CANCELADO");
      if (read && id !== serial) throw Error("CANCELADO");
      const progress = new api.Channel();
      progress.onmessage = (p) => emit("progress", p);
      try {
        const result = await api.invoke("suite_run", { name, params, progress });
        if (name === "modojuego" && params.accion === "restaurar" && result.ok && !params.auto && !params.soloServicios) {
          // Do not immediately reactivate the same running game after a manual stop.
          if (config.juegoAuto && config.misJuegos?.length) localStorage.pauseGameUntilExit = "1";
          delete localStorage.autoGame5;
        }
        return result;
      } catch (e) {
        throw Error(String(e));
      }
    };
    if (!read) return start();
    const request = new Promise((resolve, reject) => {
      queue.push(() => start().then(resolve, reject));
      drain();
    }).finally(() => inflight.delete(key));
    inflight.set(key, request);
    return request;
  }
  async function checkNow() {
    const [junk, update] = await Promise.all([
      run("limpieza", { accion: "analizar" }).catch(() => null),
      run("actualizaciones", { accion: "buscar" }).catch(() => null),
    ]);
    let bytes = junk?.categorias
      ?.filter((c) => c.color === "verde")
      .reduce((s, c) => s + c.tamano, 0);
    const msg = [
      bytes == null ? "Cachés sin datos" : Math.round(bytes / 1048576) + " MiB",
      !update || update.error
        ? "Windows Update sin datos"
        : (update.windows || []).filter((u) => !u.opcional && !u.grande)
            .length + " de Windows",
      !update?.wingetDisponible
        ? "WinGet sin datos"
        : (update.apps || []).length + " apps",
    ].join(" · ");
    await save({ ultimaRevision: Date.now(), ultimoResumen: msg });
    emit("resumen", msg);
    await call("notice", msg);
    return msg;
  }
  async function tick() {
    await ready;
    if (test || worker || inUse || pending || applying) return;
    worker = true;
    try {
      if (
        (config.juegoAuto && config.misJuegos?.length) ||
        localStorage.autoGame5 === "1"
      ) {
        const list = config.misJuegos || [],
          idx = await call(
            "games",
            list.map((g) => g.ruta),
          ),
          game = list[idx];
        if (!game) delete localStorage.pauseGameUntilExit;
        if (game && localStorage.pauseGameUntilExit === "1") return;
        if (game) missing = 0;
        if (game && config.juegoAuto && localStorage.autoGame5 !== "1") {
          if (!(await run("modojuego", { accion: "estado" })).activo) {
            const names = list.map((g) => g.ruta.split("\\").pop());
            const r = await run("modojuego", {
              accion: "activar",
              auto: true,
              intensidad: config.juegoIntensidad,
              cerrar: config.juegoCerrar,
              juego: names[idx],
              juegos: names,
            });
            if (r.ok !== false && !r.yaActivo) {
              localStorage.autoGame5 = "1";
              emit("juego", {
                activo: true,
                juego: game.nombre,
                estado: r.estado,
              });
            }
          }
        } else if (!game && localStorage.autoGame5 === "1" && ++missing >= 2) {
          const status = await run("modojuego", { accion: "estado" });
          if (status.activo && status.estado?.auto) {
            const r = await run("modojuego", {
              accion: "restaurar", auto: true,
              reabrir: config.juegoReabrir !== false,
            });
            if (!r.ok) {
              if (missing === 2) emit("juego", {activo:true, estado:status.estado, pendientes:r.pendientes || [r.mensaje]});
              return;
            }
            await save({
              juegoPartidas: Number(config.juegoPartidas || 0) + 1,
            });
            emit("juego", { activo: false, serviciosPendientes:r.serviciosPendientes, partidas: config.juegoPartidas });
          }
          delete localStorage.autoGame5;
        }
      }
      if (
        config.inicioWindows && localStorage.autoGame5 !== "1" && !document.querySelector("dialog[open]") &&
        Date.now() - config.ultimaRevision >= config.frecuenciaDias * 86400000
      )
        await checkNow();
    } catch (e) {
      await call(
        "notice",
        "No se completó la revisión. Abre RetroLimpia.",
      ).catch(() => {});
    } finally {
      worker = false;
    }
  }
  const info = async () => ({
    plataforma: "win32",
    faltan: [],
    demo: false,
    equipoLimitado: false,
    discoLento: false,
    ...(await call("info")),
  });
  const clean = (s) =>
    String(s || "")
      .replace(/[A-Z]:\\Users\\[^\\\r\n]+/gi, "[usuario]")
      .replace(/\S+@\S+\.\S+/g, "[correo]")
      .replace(/https?:\/\/\S+/gi, "[enlace]");
  let version = null;
  const enabled = () => localStorage.autoRL !== "0";
  let lastInput = Date.now(), nextCheck = 0, staged = "", working = false, applying = false, retryAt = 0;
  const message = text => {
    const node = document.getElementById("autoState");
    if (node) node.textContent = text;
    if (typeof toast === "function") toast(text);
    else if (typeof note === "function") note(text);
  };
  const idle = () => !inUse && !worker && !pending && !queue.length &&
    Date.now()-lastInput >= 60000 && !document.querySelector(".modal-back:not(.hidden),.monitor-back:not(.hidden),dialog[open],textarea:focus,input:focus,[contenteditable]:focus") &&
    (document.hidden || !document.querySelector(".tour:not(.hidden)")) &&
    (!window.rlPanelBusy || !window.rlPanelBusy());
  function enableUpdates(value) {
    localStorage.autoRL = value ? "1" : "0";
    nextCheck = 0; staged = "";
    api.invoke("discard_ready").catch(()=>{});
    message(value ? "Actualizaciones automáticas activadas." : "Actualizaciones automáticas desactivadas.");
  }
  async function autoTick(){
    if(test || !enabled() || working || applying || (inUse && !staged)) return;
    working=true;
    try {
      if(!staged && Date.now()>=nextCheck){
        nextCheck=Date.now()+6*3600000;
        const result=await api.invoke("updates",{install:null,automatic:true});
        if(!enabled()){await api.invoke("discard_ready");return;}
        if(result.ready){
          staged=result.version;
          message("RetroLimpia "+staged+" verificada. Se instalará tras un minuto sin actividad en la aplicación.");
          lastInput=Date.now();
        }
        if(result.portable) {const el=document.getElementById("autoState");if(el)el.textContent="Las actualizaciones automáticas requieren la versión instalada.";}
      }
      if(staged && enabled() && idle() && Date.now()>=retryAt){
        applying=true;
        try { await api.invoke("apply_ready",{automatic:true}); }
        catch(e){ applying=false;retryAt=Date.now()+60000;message("Actualización pendiente. "+String(e)); }
      }
    }catch(e){nextCheck=Date.now()+30*60000;const el=document.getElementById("autoState");if(el)el.textContent="Se volverá a intentar en 30 minutos. "+String(e);}
    finally {working=false;}
  }
  // La ventana pide cerrarse: con una tarea a medias se avisa; con el inicio con Windows activado
  // se pregunta una vez si esconder en la bandeja (y se recuerda la respuesta).
  window.rlClosing = (reason) => {
    const en = config.idioma === "en";
    const say = (t) => { const el = document.getElementById("titlebarStatus") || document.getElementById("status"); if (el) el.textContent = t; if (typeof toast === "function") toast(t); };
    if (reason === "busy") return say(en ? "Wait for the current task to finish or cancel it before closing." : "Espera a que termine la operación o cancélala antes de cerrar.");
    const choice = localStorage.rlCloseChoice;
    if (choice === "tray") return call("window", "hide");
    if (choice === "exit") return call("window", "quit").catch((e) => say(String(e)));
    let d = document.getElementById("rlCloseAsk");
    if (!d) {
      d = document.createElement("dialog");
      d.id = "rlCloseAsk";
      d.className = "rl-close-ask";
      document.body.appendChild(d);
    }
    d.innerHTML = `<h3>${en ? "Keep RetroLimpia in the tray?" : "¿Dejar RetroLimpia en la bandeja?"}</h3>
      <p>${en ? "You turned on Start with Windows, so RetroLimpia can keep watching your PC from the tray (next to the clock) and run the scheduled check-ups. It uses almost nothing while hidden." : "Tienes activado el inicio con Windows: RetroLimpia puede seguir en la bandeja (junto al reloj) para hacer las revisiones programadas. Escondido casi no gasta nada."}</p>
      <label><input type="checkbox" id="rlCloseRemember" checked> ${en ? "Remember my choice" : "Recordar mi elección"}</label>
      <div class="rl-close-row"><button data-c="exit">${en ? "Quit completely" : "Salir del todo"}</button><button class="primary" data-c="tray">${en ? "Hide in the tray" : "Esconder en la bandeja"}</button></div>`;
    d.onclick = (e) => {
      const c = e.target.closest("[data-c]")?.dataset.c;
      if (!c) return;
      if (d.querySelector("#rlCloseRemember").checked) localStorage.rlCloseChoice = c;
      d.close();
      if (c === "tray") call("window", "hide");
      else call("window", "quit").catch((err) => say(String(err)));
    };
    if (!d.open) d.showModal();
  };
  window.rl = {
    autoEnabled:enabled, enableUpdates,
    autoStatus:()=>staged ? "Versión "+staged+" verificada y pendiente de instalación." : "",
    uiReady:async()=>{
      await ready;
      if(test)return;
      const result=await api.invoke("update_result").catch(()=>null);
      if(result) message(result);
    },
    run,
    cancel: () => {
      serial++;
      return api.invoke("suite_cancel");
    },
    info,
    data: (k) => call("data", k),
    getSettings: async () => {
      await ready;
      return { ...config };
    },
    setSettings: save,
    open: (x) => call("open", x),
    openFolder: (x) => call("folder", x),
    reveal: (x) => call("reveal", x),
    saveReport: (x) => call("save", x),
    atencion: (x) => call("notice", x),
    setBusy: (b) => {
      inUse = !!b;
    },
    win: (x) => call("window", x),
    onProgress: on("progress"),
    onSettings: on("settings"),
    onUpdate: on("update"),
    onResumen: on("resumen"),
    onJuego: on("juego"),
    autostart: async (on, dias) => {
      let ok = await call("start", on).catch(() => false);
      return {
        ok,
        settings: await save({
          inicioWindows: ok ? on : config.inicioWindows,
          recordatoriosPreguntado: true,
          frecuenciaDias: Number(dias) || 3,
        }),
      };
    },
    checkNow,
    pickExe: () => call("exe"),
    configExport: async (extra) =>
      call("export", {
        app: "RetroLimpia",
        tipo: "configuracion",
        version: (await info()).version,
        fecha: new Date().toISOString(),
        ajustes: filter(config),
        studio: config.studio || null,
        privacidad: extra?.privacidad || [],
      }),
    configImport: async () => {
      try {
        const data = await call("import");
        if (!data) return null;
        if (
          data.app !== "RetroLimpia" ||
          data.tipo !== "configuracion" ||
          !data.ajustes
        )
          throw Error("Archivo inválido");
        const input = filter(data.ajustes);
        if (data.studio && window.six) input.studio = window.six.validate(data.studio);
        if (input.juegoAuto)
          input.juegoAuto = confirm(
            "¿Activar la detección automática de juegos de este archivo?",
          );
        return {
          ajustes: await save(input),
          privacidad: Array.isArray(data.privacidad)
            ? data.privacidad.filter((v) => typeof v === "string")
            : [],
          juegosQuitados: 0,
        };
      } catch (e) {
        return { error: String(e) };
      }
    },
    updateState: async () => ({ auto: true, estado: "inactivo" }),
    checkUpdate: async () => {
      let r = await api.invoke("updates", { install: null });
      version = r.available ? r.version : null;
      if (
        version &&
        confirm(
          "Versión " +
            version +
            " disponible. ¿Descargar, verificar la firma e instalar?",
        )
      )
        await window.rl.installUpdate();
      return {
        version: r.version,
        disponible: r.available,
        modo: "consulta",
        error: !r.current && !r.available ? "Paquete no disponible" : null,
      };
    },
    installUpdate: async () => {
      if (!version || inUse || pending)
        throw Error("Termina la operación en curso.");
      return api.invoke("updates", { install: version });
    },
    reportCapture: async () => {
      if (
        !confirm(
          "¿Adjuntar una captura de esta ventana? Puedes revisarla antes de enviar.",
        )
      )
        return null;
      // Resolve modern CSS colors before html2canvas copies pseudo-elements.
      const body = document.body;
      body.classList.add("rl-capturing");
      try {
        const canvas = await window.html2canvas(body, {
          logging: false,
          scale: Math.min(1, 1440 / innerWidth),
          imageTimeout: 3500,
          allowTaint: false,
          onclone(doc) {
            const ctx = doc.createElement("canvas").getContext("2d", {willReadFrequently:true});
            for (const el of doc.body.querySelectorAll("*")) {
              const css = doc.defaultView.getComputedStyle(el);
              for (const prop of ["color","background-color","border-top-color","border-right-color","border-bottom-color","border-left-color","text-decoration-color","box-shadow","text-shadow","background-image"]) {
                const value = css.getPropertyValue(prop);
                if (!value.includes("color(")) continue;
                const rgb = value.replace(/color\([^)]+\)/g, color => {
                  ctx.clearRect(0,0,1,1);
                  ctx.fillStyle = color;
                  ctx.fillRect(0,0,1,1);
                  const [r,g,b,a] = ctx.getImageData(0,0,1,1).data;
                  return "rgba(" + [r,g,b,a/255].join(",") + ")";
                });
                el.style.setProperty(prop,rgb,"important");
              }
            }
          },
        });
        return canvas.toDataURL("image/jpeg", 0.81);
      } finally {
        body.classList.remove("rl-capturing");
      }
    },
    reportPrepare: async () => {
      let v = await info(),
        m = await api.invoke("machine"),
        detalle = await call("report").catch(() => "");
      return {
        version: v.version,
        windows: v.windows,
        equipo: m.diagnostic.model,
        log: clean(
          [
            "RetroLimpia " + v.version,
            v.windows,
            m.diagnostic.model,
            m.cpu,
            "RAM " + Math.round(m.memory / 1073741824) + " GiB",
            "Administrador: " + (v.esAdmin ? "sí" : "no"),
            "Cierre inesperado la vez anterior: " + (v.cierreRaro ? "SÍ" + (v.cierreDetalle ? " (hacía " + v.cierreDetalle + ")" : "") : "no"),
            "",
            detalle,
          ].join("\n"),
        ),
      };
    },
    admin: () => call("admin"),
    quit: () => call("window", "quit"),
    legacy: () => call("legacy"),
    legacyRemove: () => call("legacyRemove"),
    reportPickImage: () => call("capture").catch((e) => ({ error: String(e) })),
    reportSend: (r) =>
      call("send", {
        ...r,
        descripcion: clean(r.descripcion),
        log: clean(r.log),
      }),
  };
  if (!window.__TAURI__.core.Channel) return;
  // Minimizado o escondido en la bandeja: se pide a Windows que RetroLimpia use la mínima memoria
  document.addEventListener("visibilitychange", () => {
    window.__TAURI__.core.invoke("desk", { op: "memoria", arg: document.hidden }).catch(() => {});
  });
  ready.then(() => {
    if (!test) {
      for(const type of ["keydown","pointerdown","pointermove","wheel","input"]) document.addEventListener(type,()=>{lastInput=Date.now()},{passive:true,capture:true});
      setTimeout(autoTick,12000);
      setInterval(autoTick,15000);
      setInterval(tick, 15000);
      setTimeout(tick, 5500);
    }
  });
})();
