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
