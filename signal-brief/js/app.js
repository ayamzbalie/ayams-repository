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


SB.payload = function () {
  return {
    rawText: SB.el("feedInput").value,
    interests: SB.el("interests").value.split(",")
      .map(function (s) { return s.trim(); }).filter(Boolean),
    threshold: parseFloat(SB.el("threshold").value),
    dupDistance: parseInt(SB.el("dupDistance").value, 10)
  };
};

SB.saveSettings = function () {
  try {
    localStorage.setItem(SB.STORAGE_KEY, JSON.stringify({
      interests: SB.el("interests").value,
      threshold: SB.el("threshold").value,
      dupDistance: SB.el("dupDistance").value,
      presetId: SB.state.presetId
    }));
  } catch (e) { /* penyimpanan lokal tidak tersedia */ }
};

SB.restoreSettings = function () {
  try {
    var saved = JSON.parse(localStorage.getItem(SB.STORAGE_KEY) || "null");
    if (!saved) return;
    if (saved.threshold) SB.el("threshold").value = saved.threshold;
    if (saved.dupDistance) SB.el("dupDistance").value = saved.dupDistance;
  } catch (e) { /* abaikan pengaturan rusak */ }
};

SB.run = function () {
  var btn = SB.el("runBtn");
  btn.disabled = true;
  SB.notify("Memindai umpan: sidik jari, klaster, dan skor…");
  // Beri kesempatan browser menggambar status sebelum Python bekerja.
  setTimeout(function () {
    try {
      var result = SB.analyze(SB.payload());
      SB.state.result = result;
      SB.renderSummary(result.stats);
      SB.renderCategories(result.clusters);
      SB.applyFilters();
      SB.renderInbox(result.items);
      SB.el("briefingOut").textContent =
        result.briefing || "Tidak ada item yang bisa diproses. Periksa format umpanmu.";
      SB.saveSettings();
      SB.notify(result.stats.items
        ? "Selesai: " + result.stats.items + " item menjadi " + result.stats.clusters +
          " topik, " + result.stats.duplicates + " duplikat dekat disisihkan."
        : "Umpan kosong. Tempel JSON, RSS, atau baris Judul | Sumber | URL | Ringkasan.");
    } catch (err) {
      SB.notify("Pindaian gagal: " + (err && err.message ? err.message : err));
    } finally {
      btn.disabled = false;
    }
  }, 30);
};


SB.applyFilters = function () {
  if (!SB.state.result) return;
  SB.renderClusters(SB.state.result.clusters,
    SB.el("search").value.trim(), SB.el("categoryFilter").value);
};

SB.syncOutputs = function () {
  SB.el("thresholdOut").textContent =
    parseFloat(SB.el("threshold").value).toFixed(2).replace(".", ",");
  SB.el("dupOut").textContent = SB.el("dupDistance").value + " bit";
};

SB.init = function () {
  SB.renderPresets();
  SB.restoreSettings();
  SB.loadPreset(SB.presets[0]);
  SB.syncOutputs();
  SB.el("runBtn").addEventListener("click", SB.run);
  SB.el("search").addEventListener("input", SB.applyFilters);
  SB.el("categoryFilter").addEventListener("change", SB.applyFilters);
  ["threshold", "dupDistance"].forEach(function (id) {
    SB.el(id).addEventListener("input", SB.syncOutputs);
    SB.el(id).addEventListener("change", function () {
      if (SB.state.result) SB.run();
    });
  });
  SB.el("feedInput").addEventListener("input", function () { SB.markPreset(null); });
  SB.el("resetBtn").addEventListener("click", function () {
    SB.el("threshold").value = "0.18";
    SB.el("dupDistance").value = "8";
    SB.el("search").value = "";
    SB.loadPreset(SB.presets[0]);
    SB.syncOutputs();
    SB.run();
  });
  SB.bindImport(SB.notify);
  SB.bindExport(function () {
    return SB.state.result ? SB.state.result.briefing : "";
  }, SB.notify);
  SB.ready.then(function () {
    SB.el("runBtn").disabled = false;
    SB.run();
  }).catch(function () {
    SB.notify("Mesin Python gagal dimuat. Periksa koneksi lalu muat ulang halaman.");
  });
};

document.addEventListener("DOMContentLoaded", SB.init);
