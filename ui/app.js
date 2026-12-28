"use strict";
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
function safeList(name) {
  try {
    const value = JSON.parse(localStorage[name] || "[]");
    return Array.isArray(value)
      ? value.filter((x) => x && typeof x === "object").slice(0, 12)
      : [];
  } catch {
    return [];
  }
}

const invoke = (cmd, args) => window.__TAURI__.core.invoke(cmd, args);
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const fmt = (n) =>
  n >= 2 ** 30
    ? (n / 2 ** 30).toFixed(1) + " GiB"
    : n >= 2 ** 20
      ? (n / 2 ** 20).toFixed(1) + " MiB"
      : Math.ceil(n / 1024) + " KiB";
const line = (a, b, c = "") =>
  '<div class="line"><div>' +
  esc(a) +
  "<em>" +
  esc(c) +
  "</em></div><strong>" +
  esc(b) +
  "</strong></div>";
const note = (s) => ($("#status").textContent = s);
const names = [
  "Resumen",
  "Limpieza",
  "Procesos",
  "Modo Juego",
  "Mi equipo",
  "Actualizaciones",
  "Programas",
  "FPS y tirones",
  "Diagnóstico",
  "Privacidad",
];
const icons = [
  "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  "M14 10l7-7M11 8l5 5-5 8H3v-8zM7 21l2-4",
  "M2 12h5l3-9 4 18 3-9h5",
  "M8 6h8q4 0 5 7l1 6q-2 3-6-2H8q-4 5-6 2l1-6q1-7 5-7M6 12h5M8.5 9.5v5M16 10h1M18 13h1",
  "M2 4h20v13H2zM12 17v4M7 21h10",
  "M20 11a8 8 0 1 0-2 7M20 4v7h-7",
  "M3 4h18v16H3zM3 9h18M8 9v11",
  "M3 20h18M5 16V9M10 16V4M15 16v-5M20 16V6",
  "M4 3h16v18H4zM7 12h3l2-5 2 10 2-5h2",
  "M12 2l8 3v7q0 6-8 10-8-4-8-10V5zM9 11l2 2 4-4",
];
$("nav").innerHTML = names
  .map(
    (n, i) =>
      '<button data-go="' +
      i +
      '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="' +
      icons[i] +
      '"/></svg>' +
      n +
      "</button>",
  )
  .join("");
$("#grid").setAttribute(
  "d",
  Array.from(
    { length: 19 },
    (_, i) => "M340 150L" + (i * 100 - 600) + " 260",
  ).join(""),
);
let page = 0,
  pc,
  live,
  result,
  busy = false,
  session = null,
  version,
  historyData = safeList("historyRL"),
  sessions = safeList("sessionsRL");
const samples = [[], []],
  disk = () =>
    pc?.disks.find((d) =>
      d[0].toLowerCase().startsWith((pc.systemDrive || "c:").toLowerCase()),
    ) || pc?.disks[0];
function go(i) {
  page = i;
  all("section").forEach((s, j) => (s.hidden = j !== i));
  all("nav button").forEach((b, j) => {
    b.classList.toggle("on", j === i);
    b.setAttribute("aria-current", j === i ? "page" : "false");
  });
  $("h1").textContent = names[i];
  if (i === 9) preferences();
  if (i === 2) processes();
  if (i === 3) game();
  if (i === 6 && !catalog) loadCatalog();
  scrollTo(0, 0);
}
all("[data-go]").forEach((b) => (b.onclick = () => go(+b.dataset.go)));
function motion(v) {
  document.body.classList.toggle("still", v);
  $("#motion").textContent = v ? "Activar movimiento" : "Reducir movimiento";
  localStorage.still = +v;
}
motion(localStorage.still === "1");
$("#motion").onclick = () => motion(!document.body.classList.contains("still"));
function historyView() {
  $("#history").innerHTML =
    historyData
      .map((r) =>
        line(
          r.time,
          fmt(r.size),
          r.ms +
            " ms · " +
            (r.days || 7) +
            " días · " +
            r.count +
            " archivos candidatos",
        ),
      )
      .join("") ||
    "<p>Cuando analices tu PC, aquí verás las candidatas a limpieza y el tiempo del análisis.</p>";
  $("#forget").hidden = !historyData.length;
}
$("#forget").onclick = () => {
  historyData = [];
  delete localStorage.historyRL;
  historyView();
};
function graph(values, color) {
  const points = values
    .map((v, i) => (i + 30 - values.length) * 10 + "," + (48 - 0.45 * v))
    .join(" ");
  return (
    '<svg viewBox="0 0 290 50" preserveAspectRatio="none"><path d="M0 12H290M0 28H290M0 45H290" stroke="#302d47"/><polyline points="' +
    points +
    '" stroke="' +
    color +
    '" stroke-width="2.5" fill="none" vector-effect="non-scaling-stroke"/></svg>'
  );
}
function cards() {
  let d = disk();
  $("#cards").innerHTML = [
    "Procesador",
    "Memoria RAM",
    "Disco " + (d?.[0] || ""),
  ]
    .map(
      (n, i) =>
        "<article><small>" +
        esc(n.toUpperCase()) +
        "</small><b>" +
        (i < 2
          ? samples[i].length
            ? Math.round(samples[i].at(-1)) + " %"
            : "…"
          : d
            ? fmt(d[1]) + " libres"
            : "Sin datos") +
        "</b>" +
        (i < 2
          ? graph(samples[i], ["#63f3d4", "#b791ff"][i])
          : d
            ? '<div class="track"><i style="width:' +
              100 * (1 - d[1] / d[2]) +
              '%"></i></div><p>' +
              fmt(d[2]) +
              " en total</p>"
            : "") +
        "</article>",
    )
    .join("");
}
let paused = false;
function processes() {
  if (!live || paused) return;
  const key = $("#search").value.toLowerCase().trim(),
    sort = $("#sort").value;
  let rows = live.rows.filter(
    (r) => r[0].toLowerCase().includes(key) || String(r[3]) === key,
  );
  if (sort === "cpu") rows.sort((a, b) => b[2] - a[2]);
  if (sort === "name") rows.sort((a, b) => a[0].localeCompare(b[0]));
  $("#rows").innerHTML =
    "<h3>" +
    rows.length +
    " de " +
    live.count +
    " procesos</h3>" +
    (rows
      .map(([n, m, c, pid]) =>
        line(n, fmt(m), "PID " + pid + " · " + c.toFixed(1) + " % CPU"),
      )
      .join("") || "<p>Sin coincidencias.</p>");
}
$("#sort").onchange = processes;
$("#pause").onclick = () => {
  paused = !paused;
  $("#pause").textContent = paused ? "Reanudar lista" : "Pausar lista";
  processes();
};
function advice() {
  const d = pc.diagnostic,
    vol = disk();
  const issues = [];
  if (d.reboot.length)
    issues.push(
      "Reinicio indicado por " +
        d.reboot.join(" y ") +
        ". Guarda tu trabajo antes de reiniciar.",
    );
  if (vol && vol[1] / vol[2] < 0.1)
    issues.push(
      "Queda menos del 10 % del disco. Revisa el almacenamiento antes de instalar juegos.",
    );
  if (samples[1].length >= 6 && samples[1].slice(-6).every((n) => n >= 90))
    issues.push(
      "La RAM se ha mantenido sobre el 90 %. Revisa los procesos por memoria.",
    );
  if (samples[0].length >= 6 && samples[0].slice(-6).every((n) => n >= 90))
    issues.push(
      "CPU alta durante seis muestras. Comprueba si estás ejecutando un juego o una exportación.",
    );
  if (d.unknown)
    issues.push("No se pudieron leer todas las señales de reinicio.");
  const message =
    issues.join(" ") ||
    "No hay alertas en las lecturas disponibles. Revisa la actividad antes y después de tu próxima partida.";
  if ($("#coach").dataset.last === message) return;
  $("#coach").dataset.last = message;
  $("#coach").innerHTML =
    '<article class="tip"><div><small>' +
    (issues.length ? "PARA REVISAR" : "RETRO · CONSEJO") +
    "</small><p>" +
    esc(message) +
    "</p></div><button data-tip>Ver detalle →</button></article>";
  $("[data-tip]").onclick = () =>
    go(
      issues.length
        ? d.reboot.length
          ? 5
          : vol && vol[1] / vol[2] < 0.1
            ? 1
            : 2
        : 3,
    );
}
$("#search").oninput = processes;
async function refresh() {
  try {
    pc = await invoke("machine");
    rl.info().then((v) => { const el = document.getElementById("appVersion"); if (el && v?.version) el.textContent = "v" + v.version + " · WINDOWS"; }).catch(() => {});
    $("#hardware").innerHTML =
      "<article><h3>Sistema</h3>" +
      line(pc.os, "Windows") +
      line(pc.cpu, pc.threads + " hilos") +
      line("RAM física", fmt(pc.memory)) +
      pc.disks
        .map((d) => line(d[0], fmt(d[1]) + " libres", fmt(d[2]) + " en total"))
        .join("") +
      '</article><article><h3>Controladores</h3><p>La fecha por sí sola no confirma que falte una actualización. En Surface comprueba Windows Update y el modelo del equipo antes de cambiar un controlador.</p><button data-settings="updates">Abrir Windows Update ↗</button></article>';
    const diag = pc.diagnostic;
    $("#hardware").innerHTML +=
      "<article><h3>" +
      esc(diag.model || "Equipo") +
      "</h3><p>Adaptadores registrados. Puede haber entradas históricas.</p>" +
      diag.video.map(([name, v, p]) => line(name, v, p)).join("") +
      line(
        "Reinicio",
        diag.reboot.join(" · ") ||
          (diag.unknown ? "Lectura parcial" : "Sin señales detectadas"),
        "Windows Update y mantenimiento del sistema",
      ) +
      "</article>";
    advice();
    cards();
    if (!busy) note("●  Monitoreo local");
  } catch (e) {
    note(rlAmable(e));
  }
}
$("#refresh").onclick = refresh;
let first = true;
async function tick() {
  try {
    if (session || (!document.hidden && [0, 2, 3].includes(page))) {
      live = await invoke("pulse");
      if (!first) {
        let v = [live.cpu, (100 * live.used) / live.total];
        v.forEach((x, i) => {
          samples[i].push(x);
          if (samples[i].length > 30) samples[i].shift();
        });
        sampleSession();
      }
      first = false;
      if (!page) {
        cards();
        if (pc) advice();
      }
      if (page === 2) processes();
      if (
        page === 3 &&
        !session &&
        $("#target").options.length === 1 &&
        live.rows.length
      )
        game();
    }
  } catch (e) {
    note(rlAmable(e));
  } finally {
    // Midiendo una partida o viendo Procesos: cada 1,5 s. En el resumen basta cada 3 s. Escondido: casi en reposo.
    setTimeout(tick, document.hidden && !session ? 6000 : session || page === 2 ? 1500 : 3000);
  }
}
$("#settings").innerHTML =
  '<article><h3>RetroLimpia 6</h3><p id="checkmsg">La consulta usa GitHub. Las versiones de la aplicación y las actualizaciones de Windows se consultan por separado.</p><button id="check">Buscar actualización</button> <button hidden id="install">Descargar e instalar versión firmada</button></article><article><label><input type="checkbox" id="auto"> Actualizaciones automáticas</label><p>Descarga firmada y reinicio tras un minuto sin actividad en la aplicación, sin tareas ni modo juego.</p><p id="autoState" role="status"></p></article>';
async function update(install = null) {
  $("#check").disabled = true;
  $("#install").hidden = true;
  let p = $("#checkmsg");
  if (install && (busy || session)) {
    $("#check").disabled = false;
    $("#install").hidden = false;
    note("Termina la sesión o limpieza antes de instalar.");
    return;
  }
  p.textContent = install
    ? "Descargando y verificando la firma…"
    : "Consultando GitHub…";
  try {
    let r = await invoke("updates", { install });
    version = r.version;
    p.textContent = r.current
      ? "Estás al día. Última publicación estable · " + version
      : r.signed
        ? r.available
          ? "Nueva versión " + version
          : "Sin actualizaciones disponibles"
        : "Última publicación estable · " +
          version +
          ". No se ofrece un paquete compatible con esta versión.";
    $("#install").hidden = !(r.signed && r.available);
  } catch (e) {
    p.textContent = "No se completó la comprobación. " + e;
  } finally {
    $("#check").disabled = false;
  }
}
$("#check").onclick = () => update();
$("#install").onclick = () => update(version);
window.rlPanelBusy=()=>!!(busy || session || (typeof reviewing!=="undefined" && reviewing));
$("#auto").checked = window.rl.autoEnabled();
$("#auto").onchange = e => window.rl.enableUpdates(e.target.checked);
$("#autoState").textContent=window.rl.autoStatus();
void window.rl.uiReady();
