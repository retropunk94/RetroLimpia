$("#advanced").onclick = () => {
  if (busy || session) return note("Termina primero la operación o la sesión.");
  location.assign("suite/index.html");
};
$("#goSegunda").onclick = () => {
  if (busy || session) return note("Termina primero la operación o la sesión.");
  location.assign("suite/index.html#segunda");
};
go(0);
historyView();
cards();
refresh();
tick();
document.addEventListener("keydown", (e) => {
  if ($("dialog[open]") || e.repeat || !e.altKey || e.ctrlKey) return;
  if (/^[0-9]$/.test(e.key)) {
    e.preventDefault();
    go((Number(e.key) + 9) % 10);
  }
});
all("nav button").forEach((b, i) => (b.title = "Alt + " + ((i + 1) % 10)));
const tips = [
  [
    "Antes de jugar",
    "Los shaders ahorran trabajo a la GPU. Si el juego funciona bien, conserva sus cachés.",
    "Medir una partida",
    3,
  ],
  [
    "¿Hay tirones?",
    "Revisa el 1% low junto con los FPS medios. Un promedio alto puede esconder pausas largas.",
    "Comparar capturas",
    7,
  ],
  [
    "¿Qué consume memoria?",
    "Ordena los procesos por RAM, pausa la lista y busca un nombre o su PID.",
    "Examinar procesos",
    2,
  ],
  [
    "Un arranque más ligero",
    "Comprueba qué programas arrancan con Windows. Conserva herramientas de audio y periféricos que uses.",
    "Ver programas",
    6,
  ],
  [
    "Limpieza a tu medida",
    "Empieza con el filtro de 30 días. Puedes desmarcar archivos individuales antes de enviarlos a la Papelera.",
    "Revisar cachés",
    1,
  ],
];
let tipIndex = 0;
function showTip() {
  const [title, detail, action] = tips[tipIndex];
  $("#tipTitle").textContent = title;
  $("#tipBody").textContent = detail;
  $("#tipAction").textContent = action + " →";
  $("#tipNumber").textContent = tipIndex + 1 + " / " + tips.length;
}
$("#ask").onclick = () => {
  showTip();
  $("#assistant").showModal();
};
$("#tipNext").onclick = () => {
  tipIndex = (tipIndex + 1) % tips.length;
  showTip();
};
$("#tipClose").onclick = () => $("#assistant").close();
$("#tipAction").onclick = () => {
  $("#assistant").close();
  go(tips[tipIndex][3]);
};
