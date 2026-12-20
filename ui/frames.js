"use strict";
// Accept an exported frame-time series. Isolate a single process and swap chain.
function parseCapture(csv) {
  const lines = csv
      .trim()
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/),
    header = lines.shift();
  const sep = header.includes(";") ? ";" : header.includes("\t") ? "\t" : ",";
  const split = (s) => {
    let parts = [],
      v = "",
      quoted = false;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '"') {
        if (quoted && s[i + 1] === '"') {
          v += '"';
          i++;
        } else quoted = !quoted;
      } else if (s[i] === sep && !quoted) {
        parts.push(v.trim());
        v = "";
      } else v += s[i];
    }
    if (quoted) return [];
    parts.push(v.trim());
    return parts;
  };
  const names = split(header).map((x) =>
    x.toLowerCase().replace(/[\s_()\[\]]/g, ""),
  );
  const col = [
    "msbetweenpresents",
    "frametimems",
    "frametime",
    "msbetweenpresent",
  ]
    .map((k) => names.indexOf(k))
    .find((i) => i >= 0);
  if (col == null)
    throw Error("Se requiere una columna MsBetweenPresents o FrameTime (ms).");
  const fields = ["application", "processid", "swapchainaddress"]
    .map((k) => names.indexOf(k))
    .filter((i) => i >= 0);
  const streams = new Map();
  for (const raw of lines) {
    const r = split(raw);
    if (!r.length || r.length !== names.length) continue;
    const ms = Number(r[col].replace(",", "."));
    if (!Number.isFinite(ms) || ms <= 0) continue;
    const key = fields.map((i) => r[i]).join(" · ") || "Serie única";
    if (!streams.has(key)) streams.set(key, []);
    streams.get(key).push(ms);
  }
  const list = [...streams]
    .filter((x) => x[1].length >= 100)
    .sort((a, b) => b[1].length - a[1].length);
  if (!list.length)
    throw Error("Necesitas al menos 100 intervalos válidos de la misma serie.");
  return list;
}
function frameStats(data) {
  const order = [...data].sort((a, b) => a - b),
    n = data.length,
    ms = data.reduce((a, b) => a + b, 0);
  const tail = order.slice(-Math.ceil(n / 100));
  return {
    n,
    ms,
    fps: (n * 1000) / ms,
    low: (1000 * tail.length) / tail.reduce((a, b) => a + b, 0),
    p99: order[Math.ceil(0.99 * n) - 1],
    slow: (100 * data.filter((x) => x > 1000 / 30).length) / n,
  };
}
function drawFrames(data, cap, colour) {
  const len = Math.min(220, data.length),
    peaks = Array(len).fill(0);
  data.forEach((v, i) => {
    let j = Math.floor((i * len) / data.length);
    peaks[j] = Math.max(peaks[j], v);
  });
  const y = (v) => 84 - 80 * Math.min(1, v / cap);
  let path = peaks
    .map((x, i) => (i ? "L" : "M") + (i * 440) / (len - 1) + " " + y(x))
    .join("");
  return (
    '<svg class="times" viewBox="0 0 440 88" preserveAspectRatio="none" aria-label="Tiempo por fotograma"><path d="M0 ' +
    y(1000 / 60) +
    'H440" stroke="#aca0ca" stroke-dasharray="5 5"/><path d="' +
    path +
    ' L440 84H0Z" fill="' +
    colour +
    '" opacity=".12"/><path d="' +
    path +
    '" stroke="' +
    colour +
    '" stroke-width="1.5" fill="none"/></svg>'
  );
}
const captures = [null, null];
function compareFrames() {
  const chosen = captures.map((v, i) => v?.[+$("#series" + i).value || 0]);
  const stats = chosen.map((s) => s && frameStats(s[1]));
  const cap = Math.max(34, ...stats.map((v) => (v ? v.p99 * 1.3 : 0)));
  for (let i = 0; i < 2; i++) {
    const el = $("#frame" + i),
      v = stats[i];
    el.innerHTML = v
      ? "<h2>" +
        v.fps.toFixed(1) +
        " FPS</h2>" +
        drawFrames(chosen[i][1], cap, i ? "#b394ff" : "#60f5ce") +
        "<p>" +
        v.n.toLocaleString("es-MX") +
        " intervalos · " +
        (v.ms / 1000).toFixed(1) +
        " s</p>" +
        line("1% low", v.low.toFixed(1) + " FPS") +
        line("Tiempo P99", v.p99.toFixed(2) + " ms") +
        line("Más de 33.3 ms", v.slow.toFixed(2) + " %")
      : "<p>Esperando archivo…</p>";
  }
  const [a, b] = stats;
  $("#delta").innerHTML =
    a && b
      ? "<h3>Variación B frente a A</h3>" +
        ["fps", "low", "p99"]
          .map((k, i) => {
            const d = 100 * (b[k] / a[k] - 1);
            return line(
              ["FPS promedio", "1% low", "Tiempo P99"][i],
              (d > 0 ? "+" : "") + d.toFixed(1) + " %",
              i === 2 ? "Menos es mejor" : "Más es mejor",
            );
          })
          .join("") +
        "<p>" +
        (Math.abs(a.ms / b.ms - 1) > 0.1
          ? "Las capturas difieren más de 10 % en duración. "
          : "") +
        "Repite con la misma escena, resolución y límite de FPS. La línea punteada marca 16.67 ms y los picos se recortan a " +
        cap.toFixed(1) +
        " ms.</p>"
      : "<p>Importa dos capturas para comparar. Los archivos se procesan en tu equipo.</p>";
}
function setupFrames() {
  $("#frames").innerHTML =
    '<article><small>RENDIMIENTO EN JUEGOS</small><h2>¿Mejoraron los tirones?</h2><p>Compara dos CSV de tiempos de fotograma. Admite MsBetweenPresents o FrameTime en milisegundos. Elige la misma aplicación en ambas capturas. Máximo 32 MiB por archivo.</p></article><div class="pair">' +
    ["A · Referencia", "B · Con cambios"]
      .map(
        (name, i) =>
          "<article><h3>" +
          name +
          '</h3><input type="file" id="file' +
          i +
          '" accept=".csv,.tsv" aria-label="' +
          name +
          '"><select hidden id="series' +
          i +
          '" aria-label="Serie ' +
          i +
          '"></select><p id="error' +
          i +
          '"></p><div id="frame' +
          i +
          '"></div></article>',
      )
      .join("") +
    '</div><article id="delta"></article><p class="fine">FPS = 1000 / intervalo medio. 1% low usa la media del 1 % de intervalos más lentos. P99 es el tiempo que no supera el 99 % de las muestras. Los intervalos entre presentaciones no miden directamente lo que muestra la pantalla.</p>';
  for (let i = 0; i < 2; i++) {
    const select = $("#series" + i),
      input = $("#file" + i);
    select.onchange = compareFrames;
    input.onchange = async () => {
      captures[i] = null;
      select.hidden = true;
      select.innerHTML = "";
      $("#error" + i).textContent = "";
      input.disabled = true;
      try {
        let f = input.files[0];
        if (!f) return;
        if (f.size > 33554432) throw Error("El archivo supera 32 MiB.");
        captures[i] = parseCapture(await f.text());
        select.innerHTML = captures[i]
          .map(
            ([name, data], j) =>
              '<option value="' +
              j +
              '">' +
              esc(name) +
              " · " +
              data.length +
              "</option>",
          )
          .join("");
        select.hidden = false;
      } catch (e) {
        $("#error" + i).textContent = e.message;
      } finally {
        input.disabled = false;
        compareFrames();
      }
    };
  }
  compareFrames();
}
setupFrames();
