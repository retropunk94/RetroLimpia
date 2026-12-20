(() => {
  const home = document.querySelector("#quickHome");
  home.onclick = () => {
    if (S.busy || S.scan?.state === "running" || (S.mon && !S.mon.done))
      return toast("Termina la operación antes de volver.");
    location.replace("../index.html");
  };
  window.addEventListener("unhandledrejection", (e) => {
    document.querySelector("#titlebarStatus").textContent = String(
      e.reason?.message || e.reason,
    ).slice(0, 135);
  });
  window.addEventListener("DOMContentLoaded", async () => {
    const api = window.__TAURI__.core;
    if (!(await api.invoke("self_test"))) {
      // Keep startup notifications on the landing page, once per window.
      if (sessionStorage.rlStartupChecked) return;
      sessionStorage.rlStartupChecked = "1";
      try {
        const message = await api.invoke("update_result");
        if (message) return toast(message);
        if (localStorage.autoRL !== "1") return;
        const result = await api.invoke("updates", { install: null });
        if (result.available && result.signed)
          toast(
            L(
              "Nueva versión disponible. Abre Ajustes para actualizar.",
              "New version available. Open Settings to update.",
            ),
          );
      } catch (e) {
        console.warn("RetroLimpia update", e);
      }
      return;
    }
    // Exercise the actual landing page and its back button before the quick tests.
    if (!sessionStorage.rlChecks) {
      for (
        let i = 0;
        i < 150 && !document.querySelector("#nav [data-nav]");
        i++
      )
        await new Promise((resolve) => setTimeout(resolve, 40));
      if (S.view !== "inicio" || !document.querySelector("#nav [data-nav]"))
        return api.invoke("finish_test", { checks: [] });
      home.click();
      return;
    }
    const checks = JSON.parse(sessionStorage.rlChecks || "[]");
    try {
      for (
        let at = 0;
        at < 100 && !document.querySelector("#nav [data-nav]");
        at++
      )
        await new Promise((r) => setTimeout(r, 40));
      checks.push(!!window.six, !!document.querySelector(".s-hero .s-bot"));
      six.show("studio");
      checks.push(
        document.querySelectorAll(".s-sort").length === 13,
        document.querySelectorAll('[data-pref="theme"] option').length === 6,
      );
      six.show("search");
      const query = document.querySelector("#s-query");
      query.value = "ram";
      query.oninput();
      checks.push(!!document.querySelector('#s-results [data-nav="procesos"]'));
      six.show("guide");
      checks.push(!!document.querySelector(".s-coach"));
      six.show("compare");
      checks.push(!!document.querySelector('[data-six="measure"]'));
      document.querySelector(".s-dialog").close();
      checks.push(six.tour(TOUR, true).length === 5);
      const buttons = [...document.querySelectorAll("#nav [data-nav]")];
      checks.push(
        buttons.length === 13,
        !!S.data.bloat && !!S.data.prot && !!S.data.inicio,
      );
      checks.push(
        (await rl.run("modojuego", { accion: "estado" })).activo !== undefined,
      );
      checks.push(
        Array.isArray((await rl.run("inicio", { accion: "listar" })).elementos),
      );
      checks.push(
        Array.isArray(
          (await rl.run("privacidad", { accion: "listar" })).ajustes,
        ),
      );
      checks.push(typeof window.html2canvas === "function");
      for (const lang of ["es", "en"]) {
        S.settings.idioma = lang;
        for (const btn of buttons) {
          S.view = btn.dataset.nav;
          render();
          checks.push(
            !!document.querySelector("#main").innerText.trim() &&
              !/Esta pantalla tuvo un problema|This screen had a problem/.test(
                document.querySelector("#main").innerText,
              ),
          );
        }
      }
    } finally {
      sessionStorage.removeItem("rlChecks");
      await api.invoke("finish_test", { checks });
    }
  });
})();
