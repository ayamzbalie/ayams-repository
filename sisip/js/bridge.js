// Jembatan ke inti Python lewat Pyodide. Inti yang sama diuji di CPython.
window.SISIP_BRIDGE = (() => {
  let pyodide = null;
  let simulateJson = null;

  async function init(onStatus) {
    onStatus("Memuat inti Python (Pyodide)…");
    pyodide = await loadPyodide({
      indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/",
    });
    const response = await fetch("core/sisip_core.py");
    if (!response.ok) throw new Error("core/sisip_core.py tidak terambil");
    const source = await response.text();
    pyodide.runPython(source);
    simulateJson = pyodide.globals.get("simulate_json");
    onStatus("Inti Python siap.");
  }

  function simulate(code, config) {
    if (!simulateJson) throw new Error("Inti Python belum siap");
    return JSON.parse(simulateJson(code, JSON.stringify(config)));
  }

  return { init, simulate };
})();
