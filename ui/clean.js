"use strict";
let days = 14,
  excluded = new Map(),
  offset = 0,
  requestId = 0;
const hints = [
  "Puede causar tirones al regenerar shaders.",
  "Conserva estos shaders si juegas habitualmente.",
  "Caché local, sin carpetas de sesiones.",
  "Solo caché web del cliente.",
  "Perfil predeterminado.",
  "Cachés web de perfiles predeterminados.",
  "Solo GPU y caché web de los editores.",
  "Caché web de la aplicación de escritorio.",
];
function selected() {
  return all("#clean input:checked").map((c) => +c.value);
}
function sum(ids, k) {
  return ids.reduce((a, i) => a + result.groups[i][k], 0);
}
function choose() {
  const ids = selected();
  $("#review").disabled = !ids.length;
  $("#review").textContent = "Revisar selección · " + fmt(sum(ids, "eligible"));
}
function age() {
  return (
    '<label>Antigüedad mínima <select id="age">' +
    [7, 14, 30, 90]
      .map(
        (n) =>
          "<option " +
          (days === n ? "selected" : "") +
          ' value="' +
          n +
          '">' +
          n +
          " días</option>",
      )
      .join("") +
    "</select></label>"
  );
}
function clean(message = "") {
  $("#clean").innerHTML =
    "<article><small>ALMACENAMIENTO</small><h2>Elige qué revisar</h2><p>" +
    esc(
      message ||
        "Analiza ocho grupos de cachés. No se vacía la Papelera ni se borran archivos automáticamente.",
    ) +
    '</p><div class="section">' +
    age() +
    '<button id="scan" class="primary">Analizar cachés</button></div></article><div id="receipts"></div>';
  $("#scan").onclick = scan;
  $("#age").onchange = (e) => (days = +e.target.value);
  const list = safeList("receiptsRL");
  if (list.length)
    $("#receipts").innerHTML =
      "<article><h3>Movimientos a la Papelera</h3>" +
      list
        .map(
          (r, i) =>
            line(
              r.date,
              fmt(r.bytes),
              r.ok +
                " movidos · " +
                r.skipped +
                " omitidos · " +
                r.cancelled +
                " cancelados",
            ) +
            (r.batch
              ? '<button data-restore="' + i + '">Restaurar este lote</button>'
              : ""),
        )
        .join("") +
      '<button data-settings="bin">Abrir Papelera ↗</button></article>';
  all("[data-restore]").forEach(
    (btn) =>
      (btn.onclick = async () => {
        if (busy) return;
        busy = true;
        btn.disabled = true;
        $("#analyze").disabled = true;
        $("#scan").disabled = true;
        try {
          let out = await invoke("undo_clean", {
            batch: list[+btn.dataset.restore].batch,
          });
          btn.textContent =
            out.restored +
            " restaurados · " +
            out.conflicts +
            " conflictos · " +
            out.unverified +
            " no localizados";
          note("Se conservaron los archivos existentes.");
        } catch (e) {
          note(rlAmable(e));
          btn.disabled = false;
        } finally {
          busy = false;
          $("#analyze").disabled = false;
          $("#scan").disabled = false;
        }
      }),
  );
}
async function scan() {
  if (busy) return;
  busy = true;
  go(1);
  note("Analizando…");
  $("#analyze").disabled = true;
  $("#clean").innerHTML =
    '<article><h3>Contando archivos…</h3>' + (window.rlEscena ? rlEscena.html("buscar") : "") + '<progress></progress><button id="cancel">Cancelar</button></article>';
  $("#cancel").onclick = () => invoke("cancel");
  try {
    result = await invoke("scan", { days });
    let { groups, ms } = result;
    let ids = groups.map((_, i) => i),
      size = sum(ids, "eligible"),
      count = sum(ids, "candidates");
    historyData.unshift({
      time: new Date().toLocaleString(),
      size,
      count,
      ms,
      days,
    });
    historyData = historyData.slice(0, 8);
    localStorage.historyRL = JSON.stringify(historyData);
    historyView();
    $("#headline").textContent = fmt(size) + " para revisar";
    $("#intro").textContent =
      count +
      " archivos candidatos en " +
      ms +
      " ms. Revisa las categorías antes de limpiar.";
    $("#clean").innerHTML =
      "<article><small>" +
      sum(ids, "files").toLocaleString("es-MX") +
      " ARCHIVOS ANALIZADOS · " +
      ms +
      " MS</small><h2>" +
      fmt(size) +
      " en " +
      count +
      " candidatos</h2><p>Antigüedad mínima de " +
      days +
      " días · " +
      sum(ids, "skipped") +
      " entradas omitidas. Selecciona solo las cachés que quieras revisar.</p>" +
      groups
        .map(
          (g, i) =>
            '<label class="line"><input type="checkbox" value="' +
            i +
            '" ' +
            (g.candidates ? "" : "disabled") +
            "><div>" +
            esc(g.name) +
            "<em>" +
            hints[i] +
            '</em><div class="mini"><i style="width:' +
            (100 * g.eligible) / Math.max(1, size) +
            '%"></i></div></div><strong>' +
            fmt(g.eligible) +
            "<em>" +
            g.candidates +
            " de " +
            g.files +
            " archivos</em></strong></label>",
        )
        .join("") +
      '<div class="section dock"><button id="again">Cambiar filtro</button><button class="primary" id="review"></button></div></article>';
    all("#clean input").forEach((c) => (c.onchange = choose));
    choose();
    $("#again").onclick = () => clean();
    $("#review").onclick = () => {
      excluded.clear();
      offset = 0;
      $("#summary").innerHTML =
        '<p id="selectedCount"></p><p>Cierra las aplicaciones correspondientes. Desmarca los archivos que quieras conservar. La búsqueda solo filtra la vista. La Papelera sigue ocupando espacio.</p><input id="query" placeholder="Filtrar por nombre" aria-label="Filtrar por nombre"><div id="matches"></div><div class="section"><button id="prev">← Anterior</button><span id="range"></span><button id="next">Siguiente →</button></div>';
      $("#matches").scrollTop = 0;
      $("#prev").onclick = () => {
        offset = Math.max(0, offset - 40);
        preview();
      };
      $("#next").onclick = () => {
        offset += 40;
        preview();
      };
      let debounce;
      $("#query").oninput = () => {
        clearTimeout(debounce);
        debounce = setTimeout(() => {
          if ($("dialog").open) {
            offset = 0;
            preview();
          }
        }, 180);
      };
      $("dialog").showModal();
      preview();
    };
    note("Análisis completo · " + ms + " ms");
  } catch (e) {
    clean(rlAmable(e));
    note("Análisis detenido");
  } finally {
    busy = false;
    $("#analyze").disabled = false;
  }
}
function selectionCount() {
  const ids = selected(),
    count = sum(ids, "candidates") - excluded.size,
    size =
      sum(ids, "eligible") - [...excluded.values()].reduce((x, y) => x + y, 0);
  $("#selectedCount").textContent =
    count +
    " archivos seleccionados · " +
    fmt(size) +
    " · " +
    excluded.size +
    " excluidos";
  $("#confirm").disabled = count <= 0;
}
async function preview() {
  const seq = ++requestId;
  $("#confirm").disabled = true;
  try {
    const pageData = await invoke("preview", {
      ids: selected(),
      epoch: result.epoch,
      offset,
      query: $("#query").value,
    });
    if (seq !== requestId || !$("dialog").open) return;
    const { rows, count } = pageData;
    $("#matches").scrollTop = 0;
    $("#matches").innerHTML =
      rows
        .map(
          ([index, g, name, len, age]) =>
            '<label class="line"><input type="checkbox" ' +
            (excluded.has(index) ? "" : "checked") +
            "><div>" +
            esc(name) +
            "<em>" +
            esc(result.groups[g].name) +
            " · " +
            age +
            " días</em></div><strong>" +
            fmt(len) +
            "</strong></label>",
        )
        .join("") || "<p>Sin coincidencias</p>";
    all("#matches input").forEach(
      (c, i) =>
        (c.onchange = () => {
          const [idx, , , bytes] = rows[i];
          if (c.checked) excluded.delete(idx);
          else excluded.set(idx, bytes);
          selectionCount();
        }),
    );
    $("#prev").disabled = offset === 0;
    $("#next").disabled = offset + 40 >= count;
    $("#range").textContent =
      (count ? offset + 1 : 0) + "–" + (offset + rows.length) + " de " + count;
    selectionCount();
  } catch (e) {
    $("#matches").textContent = rlAmable(e);
  }
}
$("#back").onclick = () => $("dialog").close();
$("#confirm").onclick = async () => {
  const ids = selected();
  ++requestId;
  $("dialog").close();
  busy = true;
  $("#analyze").disabled = true;
  $("#clean").innerHTML =
    '<article>Moviendo archivos a la Papelera…' + (window.rlEscena ? rlEscena.html("barrer") : "") + '<progress></progress><button id="stopMove">Detener después del archivo actual</button></article>';
  note("Procesando…");
  $("#stopMove").onclick = () => invoke("cancel");
  try {
    let r = await invoke("recycle", {
      ids,
      epoch: result.epoch,
      excluded: [...excluded.keys()],
    });
    localStorage.receiptsRL = JSON.stringify(
      [
        { ...r, date: new Date().toLocaleString() },
        ...safeList("receiptsRL"),
      ].slice(0, 12),
    );
    clean(
      r.ok +
        " archivos en la Papelera · " +
        fmt(r.bytes) +
        " · " +
        r.skipped +
        " omitidos · " +
        r.cancelled +
        " cancelados. Puedes restaurarlos desde Windows.",
    );
    note("Operación terminada");
    $("#headline").textContent = "Vuelve a analizar";
    $("#intro").textContent = "Calcula cuánto queda tras la limpieza.";
  } catch (e) {
    clean(rlAmable(e));
    note("No se completó");
  } finally {
    busy = false;
    $("#analyze").disabled = false;
  }
};
$("#analyze").onclick = scan;
clean();
