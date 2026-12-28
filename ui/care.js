"use strict";
const prefs = {
  ads: [
    "Identificador publicitario",
    "Limita el uso del identificador publicitario de tu cuenta por las aplicaciones.",
  ],
  tips: [
    "Consejos de Windows",
    "Reduce los mensajes de sugerencias del sistema.",
  ],
  suggestions: [
    "Sugerencias en Inicio",
    "Desactiva las sugerencias de aplicaciones en el menú Inicio.",
  ],
  silent: [
    "Instalación de apps sugeridas",
    "Desactiva la preferencia de instalación silenciosa de contenido sugerido.",
  ],
  sync: [
    "Avisos del proveedor de sincronización",
    "Oculta recomendaciones del proveedor en el Explorador de archivos.",
  ],
};
let prefPending = false;
async function preferences(id = "", op = "list") {
  if (prefPending) return;
  prefPending = true;
  const box = $("#preferences");
  try {
    const state = await invoke("preferences", { id, op });
    box.innerHTML = Object.entries(prefs)
      .map(([k, [title, text]]) => {
        const r = state[k] || { locked: true };
        return (
          '<div class="line"><div><b>' +
          title +
          "</b><em>" +
          text +
          "</em><small>" +
          (r.locked
            ? "No disponible"
            : r.state === 0
              ? "Desactivado"
              : r.state === 1
                ? "Activado"
                : "Predeterminado") +
          '</small></div><button data-pref="' +
          k +
          '" ' +
          (r.locked || (r.state === 0 && !r.saved) ? "disabled" : "") +
          ">" +
          (r.saved
            ? "Restaurar"
            : r.state === 0
              ? "Sin cambio"
              : "Desactivar") +
          "</button></div>"
        );
      })
      .join("");
    all("[data-pref]").forEach(
      (btn) =>
        (btn.onclick = () => {
          let k = btn.dataset.pref;
          preferences(k, state[k].saved ? "restore" : "off");
        }),
    );
    $("#privacyNotice").textContent = id
      ? "Preferencia verificada en el registro. Puede tardar en reflejarse en Windows."
      : "Solo se modifican ajustes de tu cuenta. El efecto depende de la versión y de las políticas de Windows.";
  } catch (e) {
    $("#privacyNotice").textContent = rlAmable(e);
  } finally {
    prefPending = false;
  }
}
$("#privacy").innerHTML =
  '<article><small>CONTROL PERSONAL</small><h2>Privacidad y sugerencias</h2><p id="privacyNotice"></p><div id="preferences"></div><button id="readPrefs">Volver a comprobar</button> <button data-settings="privacy">Configuración de Windows ↗</button></article>';
$("#readPrefs").onclick = () => preferences();
const wuLabels = [
  "Sin iniciar",
  "En curso",
  "Correcta",
  "Con errores",
  "Fallida",
  "Cancelada",
];
function reportHistory(rows) {
  const seen = new Set();
  return (
    rows
      .map((r) => {
        const key = [r.id, r.revision, r.operation].join("/");
        const repeated = r.id && seen.has(key);
        seen.add(key);
        return line(
          r.title || "Sin nombre",
          wuLabels[r.code] || "Sin confirmar",
          r.date +
            " · " +
            (r.operation === 2 ? "Desinstalación" : "Instalación") +
            " · revisión " +
            r.revision +
            (repeated
              ? " · Existe un intento posterior con la misma revisión"
              : ""),
        );
      })
      .join("") || "<p>Sin entradas disponibles.</p>"
  );
}
function deriveHealth(a, m) {
  const findings = [],
    passed = [];
  const check = (label, fail, why, skipped) => {
    if (!skipped)
      (fail ? findings : passed).push([label, fail ? why : "Sin alertas"]);
  };
  check(
    "Dispositivos",
    a.issues.length,
    a.issues.length + " con aviso",
    a.skipped.includes("Dispositivos"),
  );
  check(
    "Estado físico",
    a.disks.some((d) => d.health !== "Healthy"),
    "Revisa el estado que informa Windows",
    !a.disks.length || a.skipped.includes("Estado físico de discos"),
  );
  check(
    "Espacio",
    m.disks.some((d) => d[2] > 0 && d[1] / d[2] < 0.1),
    "Alguna unidad tiene menos del 10 % libre",
    !m.disks.length,
  );
  check(
    "Reinicio",
    m.diagnostic.reboot.length,
    "Guarda tu trabajo y revisa el reinicio pendiente",
    m.diagnostic.unknown && !m.diagnostic.reboot.length,
  );
  const recent = new Map();
  for (const row of a.updates) {
    let k = row.id || row.title;
    if (!recent.has(k)) recent.set(k, row);
  }
  const failed = [...recent.values()].filter(
    (r) => r.operation === 1 && [3, 4, 5].includes(r.code),
  ).length;
  check(
    "Historial de actualizaciones",
    failed,
    failed + " resultados sin éxito completo. Comprueba su estado actual.",
    !a.updates.length || a.skipped.includes("Historial de Windows Update"),
  );
  return { findings, passed, total: findings.length + passed.length };
}
const noData = "<p>Sin datos para mostrar.</p>";
let reviewing = false;
function auditIdle() {
  $("#audit").innerHTML =
    '<article class="play"><small>DIAGNÓSTICO LOCAL</small><h2>¿Qué necesita tu equipo?</h2><p>Revisa discos, controladores, pantallas conectadas, reinicios y actualizaciones. No se instalará nada.</p><button class="primary" id="auditStart">Revisar mi PC</button></article>';
  $("#auditStart").onclick = audit;
}
async function audit() {
  go(8);
  if (reviewing) return;
  reviewing = true;
  $("#audit").innerHTML =
    "<article><h3>Consultando Windows…</h3><p>La revisión es de solo lectura. Puedes seguir usando otras secciones.</p><progress></progress></article>";
  try {
    const [a, m] = await Promise.all([invoke("inspect"), invoke("machine")]);
    const { findings, passed, total } = deriveHealth(a, m);
    const status = total
      ? findings.length
        ? findings.length +
          (findings.length === 1
            ? " punto para revisar"
            : " puntos para revisar")
        : "Sin avisos en las comprobaciones realizadas"
      : "Sin datos suficientes";
    const missing = a.skipped.length
      ? '<p class="warning">Sin acceso a ' + esc(a.skipped.join(", ")) + ".</p>"
      : "";
    const controls = a.issues
      .map((d) =>
        line(
          d.device || d.class || "Dispositivo",
          "Código " + d.code,
          d.code === 28
            ? "Falta un controlador. Comprueba primero Windows Update y el fabricante del equipo."
            : d.code === 22
              ? "Está deshabilitado. Puede ser intencional."
              : "Consulta las propiedades del dispositivo antes de intervenir.",
        ),
      )
      .join("");
    const events = a.events
      .map((e) =>
        line(
          e.id === 41
            ? "Apagado inesperado"
            : e.id === 1001
              ? "Windows registró un error de sistema"
              : "Reinicio o apagado solicitado",
          e.date,
          [e.code, "Evento " + e.id].filter(Boolean).join(" · "),
        ),
      )
      .join("");
    const monitors = a.screens
      .map((s) =>
        line(
          s.model || "Modelo sin identificar",
          s.maker || "Sin fabricante",
          "Pantalla activa según WMI",
        ),
      )
      .join("");
    const videos = a.graphics
      .map((g) =>
        line(
          g.Name,
          g.DriverVersion,
          [
            g.CurrentHorizontalResolution && g.CurrentVerticalResolution
              ? g.CurrentHorizontalResolution +
                " × " +
                g.CurrentVerticalResolution
              : "",
            g.CurrentRefreshRate > 1 ? g.CurrentRefreshRate + " Hz" : "",
          ]
            .filter(Boolean)
            .join(" · "),
        ),
      )
      .join("");
    const disks = a.disks
      .map((d) =>
        line(
          d.name,
          { Healthy: "Correcto", Warning: "Aviso", Unhealthy: "Problema" }[
            d.health
          ] ||
            d.health ||
            "Desconocido",
          d.type + " · " + fmt(d.size),
        ),
      )
      .join("");
    $("#audit").innerHTML =
      '<article class="play"><div class="readout"><div class="dial" style="--arc:' +
      Math.round((360 * passed.length) / Math.max(total, 1)) +
      'deg"><b>' +
      passed.length +
      "/" +
      total +
      "</b></div><div><small>COMPROBACIONES SIN AVISOS</small><h2>" +
      status +
      "</h2><p>" +
      esc(m.diagnostic.model || m.os) +
      " · " +
      new Date().toLocaleTimeString("es-MX") +
      "</p></div></div>" +
      missing +
      findings.map(([l, t]) => line(l, "Revisar", t)).join("") +
      "<p>" +
      esc(passed.map((x) => x[0]).join(" · ")) +
      '</p><div class="actions"><button id="redo">Repetir revisión</button><button id="toClean" class="primary">Revisar cachés →</button></div></article>' +
      "<article><h3>Pantallas y gráficos</h3>" +
      (monitors || noData) +
      videos +
      '<button data-settings="display">Configurar pantallas ↗</button></article><article><h3>Controladores</h3>' +
      (controls ||
        "<p>" +
          (a.skipped.includes("Dispositivos")
            ? "Sin acceso a los dispositivos."
            : "Sin códigos de problema en dispositivos presentes.") +
          "</p>") +
      '<p>La fecha de un driver no indica por sí sola que esté obsoleto. En Surface prioriza las actualizaciones de Microsoft.</p><button data-settings="updates">Windows Update ↗</button></article>' +
      "<article><h3>Discos y batería</h3>" +
      (disks || noData) +
      a.battery
        .map((b) => line("Batería", b.EstimatedChargeRemaining + " %"))
        .join("") +
      "</article>" +
      "<article><details><summary>Reinicios y apagados · " +
      a.events.length +
      " eventos</summary><p>Últimos 30 días, hasta 40 eventos. Un mismo episodio puede generar varios. Un apagado inesperado por sí solo no identifica la causa.</p>" +
      (events || noData) +
      "</details><details><summary>Historial de Windows Update · " +
      a.updates.length +
      " entradas</summary><p>Se muestran hasta 40 resultados históricos. Una actualización fallida puede haber sido reemplazada.</p>" +
      reportHistory(a.updates) +
      '<button data-settings="updateHistory">Historial completo ↗</button></details></article>';
    $("#redo").onclick = audit;
    $("#toClean").onclick = () => go(1);
    $("#reviewPC").textContent = "Ver diagnóstico →";
    $("#reviewPC").onclick = () => go(8);
  } catch (e) {
    auditIdle();
    $("#audit").insertAdjacentHTML(
      "beforeend",
      '<article class="warning">' + esc(e) + "</article>",
    );
    $("#reviewPC").onclick = audit;
    $("#reviewPC").textContent = "Revisar mi PC";
  } finally {
    reviewing = false;
  }
}
auditIdle();
$("#reviewPC").onclick = audit;
