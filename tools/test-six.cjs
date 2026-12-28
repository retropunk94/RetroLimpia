const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm");
const { JSDOM } = require("../dist/qa/node_modules/jsdom");
const dom = new JSDOM(
  '<body><header class="titlebar"><button id="quickHome"></button></header><div id="modal" class="hidden"></div><div id="tour" class="hidden"></div><main id="main"></main></body>',
  { runScripts: "outside-only", url: "https://tauri.localhost" },
);
const w = dom.window,
  $ = (s) => w.document.querySelector(s);
w.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
w.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
const ids = [
  "inicio",
  "programas",
  "limpieza",
  "arranque",
  "privacidad",
  "juego",
  "formateo",
  "hardware",
  "drivers",
  "actualizaciones",
  "procesos",
  "deshacer",
  "ajustes",
];
const fixture = {
  files: 2,
  root: "C:\\<script>",
  bytes: 30,
  skipped: 0,
  rows: [["<img src=x>", 30]],
  groups: [{ size: 15, count: 2, paths: ["<script>", "b"] }],
};
const calls = [];
Object.assign(w, {
  NAV: ids.map((i) => [i, i, i]),
  $,
  $$: null,
  ICONS: {},
  S: { settings: {}, info: { version: "6.0.0" }, view: "inicio", scan: {} },
  L: (a, b) => a,
  esc: (t) => String(t).replaceAll("<", "&lt;"),
  modoMascota: () => "activa",
  animoActual: () => "normal",
  modoLigero: () => false,
  render: () => w.six.paint(),
  rl: {
    setSettings: async (s) => ({ ...w.S.settings, ...s }),
    autostart: async (on, d) => ({
      ok: true,
      settings: { inicioWindows: on, frecuenciaDias: d },
    }),
  },
  fmtBytes: String,
  __TAURI__: {
    core: {
      invoke: async (op) => {
        calls.push(op);
        return op === "explore" ? fixture : { cpu: 35, used: 40, total: 100 };
      },
    },
  },
});
vm.runInContext(
  fs.readFileSync("suite/six.js", "utf8"),
  dom.getInternalVMContext(),
);
const s = w.six;
const flush = () => new Promise((r) => setTimeout(r, 5));
const click = (k) => $('[data-six="' + k + '"]').click();
(async () => {
  assert.equal(
    s.validate({ accent: "url(x)", order: ["inicio", "inicio", "invalid"] })
      .order.length,
    13,
  );
  assert.equal(s.validate({ accent: "url(x)" }).accent, "#ff4fa3");
  // Diseño 2: quien tenía Nova con su violeta pasa a Grafito; quien eligió otro tema o color lo conserva
  assert.equal(s.validate({ theme: "nova", accent: "#9e8aff" }).theme, "grafito");
  assert.equal(s.validate({ theme: "oled", accent: "#123456" }).accent, "#123456");
  assert.equal(s.validate({ theme: "nova", accent: "#9e8aff", design: 2 }).theme, "nova");
  assert.ok(s.needsTour());
  // Nuevo usuario: bienvenida. Viene de la 4 (ya vio el tour, sin versión 6): "se reconstruyó desde cero"
  assert.match(s.tour([],true)[0][2], /Bienvenido/);
  w.S.settings.tourVisto = true;
  assert.match(s.tour([],true)[0][2], /desde cero/);
  assert.match(s.tour([],true)[0][4], /mucho más potente/);
  w.S.settings.tourVisto = false;
  w.S.settings.tourVersion = "6.0.0";
  assert.ok(!s.needsTour());
  w.S.settings.tourVisto = true;
  w.S.info.version = "6.0.1";
  assert.ok(!s.needsTour(), "una actualización sin novedades no enseña tour");
  w.S.info.version = "6.0.5";
  assert.ok(s.needsTour());
  assert.match(s.tour([], true)[0][2], /Novedades/);
  w.S.info.version = "6.0.1";
  s.paint();
  s.show("studio");
  for (const [key, value] of [
    ["profile", "stream"],
    ["level", "expert"],
    ["skin", "rose"],
    ["tone", "tech"],
    ...["light", "oled", "cyber", "minimal", "classic", "nova"].map((k) => [
      "theme",
      k,
    ]),
  ]) {
    const el = $('[data-pref="' + key + '"]');
    el.value = value;
    el.dispatchEvent(new w.Event("change", { bubbles: true }));
    await flush();
    assert.equal(w.S.settings.studio[key], value);
  }
  assert.equal(w.S.settings.modoExperto, true);
  assert.equal(w.S.settings.studio.favorites[0], "procesos");
  click("down-inicio");
  await flush();
  assert.equal(s.navigation()[1][0], "inicio");
  $('[data-pref="card-tools"]').click();
  await flush();
  assert.ok(!s.dashboard().includes("s-grid"));
  s.show("schedule");
  click("enable");
  await flush();
  assert.equal(w.S.settings.inicioWindows, true);
  s.show("search");
  $("#s-query").value = "disco";
  $("#s-query").oninput();
  assert.ok($('#s-results [data-six="map"]'));
  await s.show("map");
  assert.equal($(".s-bar span").textContent, "<img src=x>");
  assert.equal($("img"), null);
  await s.show("dupes");
  assert.equal(w.document.querySelectorAll(".s-path").length, 2);
  s.show("compare");
  click("measure");
  await new Promise((r) => setTimeout(r, 3400));
  click("measure");
  await new Promise((r) => setTimeout(r, 3400));
  const log = JSON.parse(w.localStorage.history6);
  assert.equal(log[0].a.cpu, 35);
  assert.equal(log[0].b.ram, 40);
  console.log(
    "PASS six themes, presets, sorting, cards, scheduled review, version tour, search, folders, escaping, measurements",
  );
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => w.close());
