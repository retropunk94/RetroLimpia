"use strict";
let catalog,
  tab = "apps";
function showCatalog() {
  if (!catalog) return;
  let query = $("#filter").value.trim().toLowerCase();
  let rows = catalog[tab].filter((row) =>
    row.join(" ").toLowerCase().includes(query),
  );
  if (tab === "apps" && $("#size").checked) rows.sort((a, b) => b[4] - a[4]);
  $("#count").textContent = rows.length + " entradas";
  $("#catalog").innerHTML =
    rows
      .map((r) =>
        tab === "apps"
          ? line(
              r[0],
              r[4] ? fmt(r[4]) : "Sin tamaño",
              [r[1], r[2], r[3]].filter(Boolean).join(" · "),
            )
          : line(r[0], r[1]),
      )
      .join("") || "<p>No se encontraron entradas.</p>";
}
async function loadCatalog() {
  $("#catalog").textContent = "Leyendo el registro de Windows…";
  try {
    catalog = await invoke("inventory");
    showCatalog();
  } catch (e) {
    $("#catalog").textContent = rlAmable(e);
  }
}
$("#filter").oninput = showCatalog;
$("#size").onchange = showCatalog;
$("#switch").onclick = () => {
  tab = tab === "apps" ? "startup" : "apps";
  $("#switch").textContent = tab === "apps" ? "Ver inicio" : "Ver programas";
  $("#filter").value = "";
  $("#sizeLabel").hidden = tab !== "apps";
  $("#about").textContent =
    tab === "apps"
      ? "Programas de escritorio registrados. El tamaño es una estimación del instalador."
      : "Entradas del registro Run. Pueden estar desactivadas. Consulta su estado en Windows.";
  showCatalog();
};
$("#manage").onclick = () => invoke("settings", { page: tab }).catch(note);
$("#reload").onclick = loadCatalog;
document.addEventListener("click", (e) => {
  if (e.target.dataset.settings)
    invoke("settings", { page: e.target.dataset.settings }).catch(note);
});
