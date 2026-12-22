"use strict";
HL.PY_MODULES = ["model","tasks","presets","scoring","failures","recommend","simulate"];
HL.initEngine = async function () {
  const status = document.getElementById("engineStatus");
  try {
    HL.pyodide = await loadPyodide({
      indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/",
    });
    for (const name of HL.PY_MODULES) {
      const res = await fetch(`py/${name}.py`);
      if (!res.ok) throw new Error(`Modul ${name} gagal dimuat (${res.status})`);
      HL.pyodide.FS.writeFile(`${name}.py`, await res.text());
    }
    HL.pyodide.runPython("import simulate");
    HL.state.engineReady = true;
    status.textContent = "Mesin Python siap";
    status.classList.add("ready");
    document.getElementById("runBtn").disabled = false;
    return true;
  } catch (err) {
    status.textContent = "Mesin Python gagal dimuat. Periksa koneksi lalu muat ulang.";
    status.classList.add("error");
    console.error(err);
    return false;
  }
};
HL.runSimulation = function () {
  if (!HL.state.engineReady) return null;
  const payload = JSON.stringify({config: HL.sanitizeConfig(HL.state.config)});
  const out = HL.pyodide.runPython(
    `import simulate, json\nsimulate.simulate_json(${JSON.stringify(payload)})`);
  HL.state.result = JSON.parse(out);
  return HL.state.result;
};
