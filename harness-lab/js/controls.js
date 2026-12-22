"use strict";
HL.renderPresets = function () {
  const wrap = document.getElementById("presets");
  wrap.innerHTML = Object.keys(HL.PRESETS).map(name => `
    <button type="button" class="preset ${HL.state.config.preset === name ? "active" : ""}" data-preset="${name}">
      <b>${name}</b><span>${HL.PRESET_NOTES[name]}</span>
    </button>`).join("");
  wrap.querySelectorAll("[data-preset]").forEach(btn => btn.addEventListener("click", () => {
    const name = btn.dataset.preset;
    HL.state.config = HL.sanitizeConfig({...HL.state.config, ...HL.PRESETS[name], preset:name});
    HL.syncControls(); HL.renderPresets();
  }));
};
HL.renderControls = function () {
  document.getElementById("sliders").innerHTML = HL.SLIDERS.map(([key,label,hint]) => `
    <div class="slider-row">
      <label for="slider-${key}">${label}<output id="out-${key}"></output></label>
      <input id="slider-${key}" data-slider="${key}" type="range" min="0" max="100" step="1">
      <small>${hint}</small>
    </div>`).join("");
  document.getElementById("toggles").innerHTML = HL.TOGGLES.map(([key,label]) => `
    <label class="toggle"><input type="checkbox" data-toggle="${key}"> ${label}</label>`).join("");
  document.querySelectorAll("[data-slider]").forEach(el => el.addEventListener("input", () => {
    HL.state.config[el.dataset.slider] = Number(el.value);
    HL.state.config.preset = "Kustom";
    document.getElementById(`out-${el.dataset.slider}`).textContent = el.value;
    HL.renderPresets();
  }));
  document.querySelectorAll("[data-toggle]").forEach(el => el.addEventListener("change", () => {
    HL.state.config[el.dataset.toggle] = el.checked;
    HL.state.config.preset = "Kustom"; HL.renderPresets();
  }));
  const bind = (id, key) => document.getElementById(id).addEventListener("change", e => {
    HL.state.config[key] = Number(e.target.value);
    HL.state.config = HL.sanitizeConfig(HL.state.config); HL.syncControls();
  });
  bind("tokenBudget","token_budget_k"); bind("retry","retry");
  bind("seed","seed"); bind("trials","trials");
};
HL.syncControls = function () {
  const cfg = HL.state.config;
  for (const [key] of HL.SLIDERS) {
    document.getElementById(`slider-${key}`).value = cfg[key];
    document.getElementById(`out-${key}`).textContent = Math.round(cfg[key]);
  }
  for (const [key] of HL.TOGGLES)
    document.querySelector(`[data-toggle="${key}"]`).checked = cfg[key];
  document.getElementById("tokenBudget").value = cfg.token_budget_k;
  document.getElementById("retry").value = cfg.retry;
  document.getElementById("seed").value = cfg.seed;
  document.getElementById("trials").value = String(cfg.trials);
};
