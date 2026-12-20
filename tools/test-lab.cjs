// npm install --prefix dist/qa jsdom@26
const { JSDOM } = require("../dist/qa/node_modules/jsdom");
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  vm = require("node:vm");
const read = (f) => fs.readFileSync(f, "utf8");
const dom = new JSDOM(read("ui/index.html"), {
  url: "https://tauri.localhost/",
  runScripts: "outside-only",
  pretendToBeVisual: true,
});
const w = dom.window,
  doc = w.document,
  $ = (s) => doc.querySelector(s),
  events = [],
  errors = [];
w.scrollTo = () => {};
w.setInterval = () => {};
w.addEventListener("error", (e) => errors.push(String(e.error)));
w.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
w.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
const group = {
  name: "Steam",
  candidates: 2,
  eligible: 1024,
  files: 8,
  skipped: 0,
};
const mock = {
  machine: {
    diagnostic: {
      video: [["<GPU>", "v1", "demo"]],
      model: "Test",
      reboot: [],
      unknown: false,
    },
    cpu: "Test",
    threads: 8,
    memory: 16e9,
    disks: [["C:", 4e9, 8e9]],
    os: "Windows",
  },
  pulse: {
    count: 2,
    used: 3e9,
    total: 8e9,
    cpu: 24,
    rows: [
      ["<x>", 44, 13, 88],
      ["demo", 22, 23, 99],
    ],
  },
  preferences: {
    ads: { state: 1, saved: false },
    sync: { state: 0, saved: true },
  },
  inspect: {
    issues: [{ code: 28, device: "<driver>" }],
    screens: [{ maker: "ABC", model: "panel" }],
    graphics: [],
    events: [],
    updates: [{ code: 3, operation: 1, revision: 2, title: "Update X" }],
    battery: [],
    disks: [{ name: "SSD", health: "Healthy", size: 9e10 }],
    skipped: [],
  },
  undo_clean: { restored: 1, conflicts: 0, unverified: 0 },
  scan: { groups: [group], ms: 20, epoch: 9 },
  preview: {
    count: 2,
    rows: [
      [13, 0, "<test>", 512, 15],
      [17, 0, "demo", 512, 20],
    ],
  },
  recycle: { batch: "123-4", ok: 1, bytes: 512, skipped: 0, cancelled: 0 },
  updates: { version: "v4.0.15", signed: false, available: false },
  inventory: { apps: [["<app>", "1", "name", "PC", 100]], startup: [] },
  power: { supported: true, pending: false, high: false },
};
w.__TAURI__ = {
  core: {
    invoke: async (k, a) => {
      events.push([k, a]);
      if (k === "self_test") return false;
      if (k === "update_result") return null;
      if (k === "desk" && a.op === "saved") return {};
      if (!(k in mock)) throw Error(k);
      return mock[k];
    },
  },
};
for (const tag of doc.scripts) {
  vm.runInContext(
    // build.rs copies renderer into ui/suite during the native build.
    read(("ui/" + tag.getAttribute("src")).replace("ui/suite/js/", "renderer/js/")),
    dom.getInternalVMContext(),
  );
}
const wait = () => new Promise((resolve) => setImmediate(resolve));
(async () => {
  await wait();
  assert.match($("#hardware").innerHTML, /&lt;GPU&gt;/);
  assert.match($("#coach").textContent, /lecturas/);
  for (let i = 0; i < 10; i++) {
    $('nav button[data-go="' + i + '"]').click();
    await wait();
    assert.equal(
      [...doc.querySelectorAll("section")].filter((t) => !t.hidden).length,
      1,
    );
    assert(!doc.querySelectorAll("section")[i].hidden);
  }
  await w.audit();
  assert.match($("#audit").innerHTML, /&lt;driver&gt;/);
  assert.match($("#audit").textContent, /Con errores/);
  assert.match($("#audit").textContent, /2 puntos/);
  assert.match($("#preferences").textContent, /Restaurar/);
  const updateAttempt = {
    title: "Prueba de revisión",
    id: "wu-test",
    operation: 1,
    code: 4,
    revision: 5,
  };
  const succeeded = { ...updateAttempt, code: 2 };
  assert.match(
    w.reportHistory([succeeded, updateAttempt]),
    /intento posterior/,
  );
  assert.doesNotMatch(
    w.reportHistory([succeeded, { ...updateAttempt, revision: 4 }]),
    /intento posterior/,
  );
  const health = (updates) =>
    w.deriveHealth({ ...mock.inspect, issues: [], updates }, mock.machine);
  assert.equal(health([succeeded, updateAttempt]).findings.length, 0);
  assert.equal(health([updateAttempt, succeeded]).findings.length, 1);
  assert.equal(
    w.deriveHealth(
      { ...mock.inspect, disks: [], skipped: ["Dispositivos"], updates: [] },
      { disks: [], diagnostic: { unknown: true, reboot: [] } },
    ).total,
    0,
  );
  assert(!events.some(([k]) => k === "settings" || k === "recycle"));
  assert.match($("#audit").textContent, /panel/);
  assert.doesNotMatch($("#audit").textContent, /BenQ/);
  assert.equal(
    JSON.parse(read("src-tauri/tauri.conf.json")).app.windows[0].transparent,
    false,
  );
  assert.match(
    read("src-tauri/src/inspect.ps1"),
    /WmiMonitorID -Filter 'Active = TRUE'/,
  );
  assert.match(read("src-tauri/src/inspect.ps1"), /Present = TRUE/);
  assert(
    !/Install-WindowsUpdate|pnputil|UpdateDriverForPlugAndPlayDevices/i.test(
      read("src-tauri/src/inspect.ps1"),
    ),
  );
  $("#ask").click();
  assert($("#assistant").open);
  $("#tipNext").click();
  $("#tipAction").click();
  assert(!$("#frames").hidden);
  await w.scan();
  assert.equal($("#review").disabled, true);
  assert(!events.some((e) => e[0] === "recycle"));
  $("#clean input").click();
  $("#review").click();
  await wait();
  assert($("dialog").open);
  assert.match($("#matches").innerHTML, /&lt;test&gt;/);
  $("#matches input").click();
  assert.match($("#selectedCount").textContent, /1 excluidos/);
  await $("#confirm").onclick();
  assert.equal(
    JSON.stringify(events.find((e) => e[0] === "recycle")),
    '["recycle",{"ids":[0],"epoch":9,"excluded":[13]}]',
  );
  await $("[data-restore]").onclick();
  assert.match($("[data-restore]").textContent, /1 restaurados/);
  await w.update();
  assert($("#install").hidden);
  await w.loadCatalog();
  assert.match($("#catalog").innerHTML, /&lt;app&gt;/);
  w.go(2);
  assert.match($("#rows").innerHTML, /&lt;x&gt;/);
  w.go(3);
  $("#target").value = "99";
  $("#record").click();
  await w.tick();
  $("#record").click();
  assert.match($("#game").innerHTML, /23 %/);
  assert(!events.some(([k, a]) => k === "power" && a.op !== "status"));
  const capture = w.parseCapture(
    "Application,ProcessID,MsBetweenPresents\n" +
      '"game,foo",22,10\n'.repeat(100) +
      "test,44,20\n".repeat(110),
  );
  assert.equal(capture.length, 2);
  assert.equal(w.frameStats(capture[0][1]).fps, 50);
  assert.equal(w.frameStats(capture[1][1]).fps, 100);
  assert.equal(w.frameStats([...Array(99).fill(10), 100]).low, 10);
  assert.equal(
    w.parseCapture(
      "FrameTime (ms);Other\n" + "16,7;test\n".repeat(110),
    )[0][1][0],
    16.7,
  );
  assert.throws(() => w.parseCapture("Invalid\n12"));
  const newer = vm.runInNewContext(
    "(" + read("src/main.js").match(/function newer\([\s\S]*?\n\}/)[0] + ")",
  );
  assert(!newer("4.0.15", "4.0.15"));
  assert(newer("4.0.16", "4.0.15"));
  assert(!newer("5.0.0-alpha.1", "4.0.15"));
  await wait();
  assert.deepEqual(errors, []);
  console.log(
    "PASS · 10 tabs, controller, activity, cleanup exclusions, process sessions, CSV and update checks",
  );
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => w.close());
