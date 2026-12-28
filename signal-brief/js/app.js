"use strict";
window.SB = window.SB || {};

SB.state = { result: null, presetId: "teknologi" };
SB.STORAGE_KEY = "signalbrief-v1";

SB.el = function (id) { return document.getElementById(id); };

SB.notify = function (message) {
  SB.el("runNote").textContent = message;
};

SB.markPreset = function (id) {
  SB.state.presetId = id;
  Array.prototype.forEach.call(document.querySelectorAll(".preset"), function (btn) {
    btn.setAttribute("aria-pressed", btn.dataset.preset === id ? "true" : "false");
  });
};

SB.loadPreset = function (preset) {
  SB.el("feedInput").value = JSON.stringify(preset.items, null, 2);
  SB.el("interests").value = preset.interests;
  SB.markPreset(preset.id);
};

SB.renderPresets = function () {
  SB.el("presets").innerHTML = SB.presets.map(function (p) {
    return '<button type="button" class="preset" data-preset="' + p.id +
      '" aria-pressed="false"><b>' + SB.esc(p.name) + "</b><span>" +
      SB.esc(p.note) + "</span></button>";
  }).join("");
  Array.prototype.forEach.call(document.querySelectorAll(".preset"), function (btn) {
    btn.addEventListener("click", function () {
      var preset = SB.presets.filter(function (p) { return p.id === btn.dataset.preset; })[0];
      if (!preset) return;
      SB.loadPreset(preset);
      SB.run();
    });
  });
};
