"use strict";
window.SB = window.SB || {};

SB.bindImport = function (onLoaded) {
  var fileInput = document.getElementById("fileInput");
  fileInput.addEventListener("change", function () {
    var file = fileInput.files && fileInput.files[0];
    if (!file) return;
    file.text().then(function (text) {
      document.getElementById("feedInput").value = text;
      SB.markPreset(null);
      onLoaded("Berkas " + file.name + " dimuat. Tekan pindai untuk menyusun briefing.");
    }).catch(function () {
      onLoaded("Berkas tidak bisa dibaca di browser ini.");
    });
    fileInput.value = "";
  });
  document.getElementById("sampleLinesBtn").addEventListener("click", function () {
    document.getElementById("feedInput").value = SB.sampleLines;
    SB.markPreset(null);
    onLoaded("Contoh format baris dimuat: Judul | Sumber | URL | Ringkasan.");
  });
};


SB.bindExport = function (getBriefing, notify) {
  document.getElementById("copyBtn").addEventListener("click", function () {
    var text = getBriefing();
    if (!text) { notify("Belum ada briefing untuk disalin."); return; }
    function done() { notify("Briefing tersalin ke papan klip."); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {
        SB.fallbackCopy(text); done();
      });
    } else {
      SB.fallbackCopy(text); done();
    }
  });
  document.getElementById("downloadBtn").addEventListener("click", function () {
    var text = getBriefing();
    if (!text) { notify("Belum ada briefing untuk diunduh."); return; }
    var blob = new Blob([text], {type: "text/markdown;charset=utf-8"});
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "briefing-signalbrief.md";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    notify("Briefing diunduh sebagai briefing-signalbrief.md.");
  });
};

SB.fallbackCopy = function (text) {
  var area = document.createElement("textarea");
  area.value = text;
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  try { document.execCommand("copy"); } catch (e) { /* papan klip tidak tersedia */ }
  area.remove();
};
