"use strict";
let sessionPid = 0,
  lastPower,
  changing = false;
async function powerStatus() {
  try {
    const r = (lastPower = await invoke("power", { op: "status" }));
    const el = $("#powerBadge");
    el.hidden = !r.pending;
    el.textContent = r.pending
      ? r.owned
        ? "● Plan temporal · Revisar"
        : "Plan pendiente · Revisar"
      : "";
    if (page !== 3) return;
    $("#powerState").textContent = r.pending
      ? r.owned
        ? "Sesión de energía temporal activa."
        : "Hay un cambio anterior pendiente de revisar."
      : r.high
        ? "Alto rendimiento ya está activo."
        : r.supported
          ? "Alto rendimiento disponible."
          : "Este equipo no ofrece el plan Alto rendimiento.";
    $("#boost").disabled = changing || (!r.pending && (!r.supported || r.high));
    $("#boost").textContent = r.pending
      ? r.high
        ? "Restaurar plan anterior"
        : "Conservar plan actual y cerrar registro"
      : "Activar 30 minutos";
  } catch (e) {
    if (page === 3) $("#powerState").textContent = rlAmable(e);
  }
}
async function changePower() {
  if (changing || !lastPower) return;
  changing = true;
  $("#boost").disabled = true;
  try {
    note(await invoke("power", { op: lastPower.pending ? "stop" : "start" }));
  } catch (e) {
    note(rlAmable(e));
  } finally {
    changing = false;
    await powerStatus();
  }
}
function game() {
  const target = session?.target || "Equipo completo";
  $("#game").innerHTML =
    '<article class="play"><small>SESIÓN DE JUEGO</small><h2>Compara dos partidas</h2><p>Registra CPU y memoria cada 1.5 segundos. Puedes aislar un juego sin cerrar Discord, OBS ni otros procesos.</p><div class="section"><select id="target" aria-label="Proceso a medir" ' +
    (session ? "disabled" : "") +
    '><option value="0">Equipo completo</option>' +
    (live?.rows || [])
      .filter((r) => r[3] > 0)
      .map(
        (r) =>
          '<option value="' +
          r[3] +
          '">' +
          esc(r[0]) +
          " · PID " +
          r[3] +
          "</option>",
      )
      .join("") +
    '</select><button class="primary" id="record">' +
    (session ? "Terminar medición" : "Iniciar medición") +
    '</button></div><p id="timer" aria-live="polite">' +
    esc(target) +
    '</p><div id="liveChart"></div><button id="framesLink">Comparar FPS desde CSV ↗</button></article><article><h3>Energía temporal</h3><p id="powerState">Consultando Windows…</p><p>El plan Alto rendimiento puede aumentar consumo y temperatura. Solo se cambia al pulsar el botón. Se intenta recuperar al cerrar o tras 30 minutos. Si hay un cierre inesperado, revisa el aviso al volver a abrir.</p><button id="boost" disabled>Consultar plan</button> <button data-settings="game">Modo Juego de Windows ↗</button></article><article><div class="section"><h3>Últimas mediciones</h3><button id="clearSessions">Borrar sesiones</button></div>' +
    sessions
      .map((r) =>
        line(
          (r.target || "Equipo completo") + " · " + r.date,
          "CPU " +
            r.cpu +
            " % · RAM " +
            (r.meanBytes != null ? fmt(r.meanBytes) : r.ram + " %"),
          r.n + " muestras · Pico CPU " + r.peak + " %",
        ),
      )
      .join("") +
    compareSessions() +
    "</article>";
  $("#target").value = String(session?.pid || sessionPid);
  if (!$("#target").value) $("#target").value = "0";
  $("#framesLink").onclick = () => go(7);
  $("#boost").onclick = changePower;
  powerStatus();
  $("#clearSessions").onclick = () => {
    sessions = [];
    delete localStorage.sessionsRL;
    game();
  };
  $("#record").onclick = () => {
    if (!session) {
      sessionPid = +$("#target").value;
      const row = live?.rows.find((r) => r[3] === sessionPid);
      if (sessionPid && !row)
        return note("Actualiza la lista. El proceso terminó.");
      session = {
        pid: sessionPid,
        target: sessionPid ? row[0] : "Equipo completo",
        n: 0,
        cpu: 0,
        ram: 0,
        peak: 0,
        start: Date.now(),
        trace: [],
      };
    } else finishSession();
    game();
  };
}
function finishSession() {
  const s = session;
  session = null;
  if (s.n) {
    sessions.unshift({
      target: s.target,
      date: new Date(s.start).toLocaleString(),
      cpu: +(s.cpu / s.n).toFixed(2),
      meanBytes: Math.round(s.ram / s.n),
      peak: +s.peak.toFixed(2),
      n: s.n,
    });
    sessions = sessions.slice(0, 8);
    localStorage.sessionsRL = JSON.stringify(sessions);
  } else note("Sesión demasiado corta");
}
function compareSessions() {
  const a = sessions[0],
    b = sessions
      .slice(1)
      .find((x) => x.target === a?.target && x.meanBytes != null);
  if (!b || !a || a.meanBytes == null)
    return "<p>Repite la medición sobre el mismo proceso para comparar.</p>";
  const sign = (n) => (n > 0 ? "+" : "");
  return (
    "<p>Respecto a " +
    esc(b.date) +
    " · CPU " +
    sign(a.cpu - b.cpu) +
    (a.cpu - b.cpu).toFixed(2) +
    " puntos · RAM " +
    (a.meanBytes < b.meanBytes ? "−" : "+") +
    fmt(Math.abs(a.meanBytes - b.meanBytes)) +
    "</p>" +
    (Math.min(a.n, b.n) < 20 || Math.abs(a.n / b.n - 1) > 0.15
      ? "<p>Comparación orientativa. Usa al menos 20 muestras por sesión y duraciones similares.</p>"
      : "")
  );
}
function sampleSession() {
  const s = session;
  if (!s) return;
  const row = s.pid
    ? live.rows.find((r) => r[3] === s.pid && r[0] === s.target)
    : ["", live.used, live.cpu];
  if (!row) {
    finishSession();
    note("Proceso finalizado");
    if (page === 3) game();
    return;
  }
  const [, mem, cpu] = row;
  s.n++;
  s.cpu += cpu;
  s.ram += mem;
  s.peak = Math.max(s.peak, cpu);
  s.trace.push(cpu);
  if (s.trace.length > 30) s.trace.shift();
  if (page === 3) {
    $("#timer").textContent =
      s.target +
      " · " +
      s.n +
      " muestras · " +
      cpu.toFixed(1) +
      " % CPU · " +
      fmt(mem);
    $("#liveChart").innerHTML = graph(s.trace, "#72f9d5");
  }
}
$("#powerBadge").onclick = () => go(3);
powerStatus();
setInterval(() => {
  if (lastPower?.pending || page === 3) powerStatus();
}, 15000);
