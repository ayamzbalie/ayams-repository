"use strict";
window.SB = window.SB || {};

SB.pyodide = null;
SB.ready = (async function () {
  var status = document.getElementById("engineStatus");
  try {
    SB.pyodide = await loadPyodide({
      indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/"
    });
    var modules = ["textnorm", "simhash", "cluster", "scoring", "parsefeed", "briefing", "radar"];
    for (var i = 0; i < modules.length; i++) {
      var res = await fetch("py/" + modules[i] + ".py");
      if (!res.ok) throw new Error("Gagal memuat py/" + modules[i] + ".py");
      SB.pyodide.FS.writeFile(modules[i] + ".py", await res.text());
    }
    SB.pyodide.runPython("import radar");
    status.textContent = "Mesin Python siap";
    status.classList.add("ready");
    return true;
  } catch (err) {
    status.textContent = "Mesin Python gagal dimuat";
    status.classList.add("error");
    throw err;
  }
})();

SB.analyze = function (payload) {
  if (!SB.pyodide) throw new Error("Mesin Python belum siap");
  SB.pyodide.globals.set("payload_json", JSON.stringify(payload));
  var out = SB.pyodide.runPython("radar.analyze_json(payload_json)");
  return JSON.parse(out);
};
