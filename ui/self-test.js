(async () => {
  if (!(await invoke("self_test"))) return;
  const checks = [];
  try {
    for (let i = 0; i < 10; i++) {
      go(i);
      await new Promise((r) => setTimeout(r, 60));
      checks.push(
        all("section:not([hidden])").length === 1 &&
          $("h1").textContent === names[i] &&
          document.documentElement.scrollWidth <= innerWidth + 1,
      );
    }
    checks.push((await invoke("machine")).memory > 0);
    checks.push((await invoke("pulse")).rows.length > 0);
    checks.push(Array.isArray((await invoke("inventory")).apps));
    checks.push(
      Object.keys(await invoke("preferences", { op: "list", id: "" }))
        .length === 5,
    );
    const options = await invoke("desk", { op: "support", arg: null });
    const methods = window.rlSupport.methods(options);
    checks.push(!$("#supportQuick").hidden && methods.length > 0);
    $("#supportQuick").click();
    const support = $("#rl-support");
    checks.push(!!support?.open && support.querySelectorAll(".rl-method").length === methods.length);
    checks.push(!options.kofi || (methods[0][0] === "kofi" && support.textContent.includes("Visa o Mastercard")));
    support?.close();
    await audit();
    checks.push(!!$("#redo"));
    const plan = await invoke("scan", { days: 90 });
    checks.push(plan.groups.length === 8);
    const data = await invoke("preview", {
      epoch: plan.epoch,
      ids: plan.groups.map((_, i) => i),
      offset: 0,
      query: "",
    });
    checks.push(data.rows.length === Math.min(data.count, 40));
  } finally {
    sessionStorage.rlChecks = JSON.stringify(checks);
    location.replace("suite/index.html");
  }
})();
