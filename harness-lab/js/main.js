"use strict";
document.addEventListener("DOMContentLoaded", async () => {
  const saved = HL.storage.load();
  if (saved) HL.state.config = saved;
  HL.renderPresets();
  HL.renderControls();
  HL.syncControls();
  HL.renderPlaceholder();

  const run = () => {
    const btn = document.getElementById("runBtn");
    btn.disabled = true;
    try {
      const result = HL.runSimulation();
      if (result) {
        HL.renderResult(result);
        HL.renderComparison(result.comparison);
      }
    } finally { btn.disabled = !HL.state.engineReady; }
  };
  document.getElementById("runBtn").addEventListener("click", run);
  document.getElementById("resetBtn").addEventListener("click", () => {
    HL.state.config = {...HL.DEFAULT_CONFIG};
    HL.syncControls(); HL.renderPresets();
  });
  document.getElementById("saveBtn").addEventListener("click", () => {
    const ok = HL.storage.save(HL.sanitizeConfig(HL.state.config));
    document.getElementById("saveStatus").textContent = ok
      ? "Konfigurasi tersimpan di browser ini."
      : "Browser menolak penyimpanan lokal.";
  });
  document.getElementById("exportMdBtn").addEventListener("click", HL.exportMarkdown);
  document.getElementById("exportJsonBtn").addEventListener("click", HL.exportJson);
  document.getElementById("importFile").addEventListener("change", async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      await HL.importConfigFile(file);
      document.getElementById("saveStatus").textContent = `Config ${file.name} dimuat.`;
      if (HL.state.engineReady) run();
    } catch {
      document.getElementById("saveStatus").textContent = "Berkas config tidak valid.";
    }
    e.target.value = "";
  });
  window.addEventListener("resize", () => {
    if (HL.state.result) HL.renderResult(HL.state.result);
  });

  if (await HL.initEngine()) run();
});
