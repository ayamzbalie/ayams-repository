// Antarmuka Rambat: menyunting modul, mengirimnya ke mesin Go (WASM),
// lalu menampilkan laporan gelombang pemeriksaan.
(function () {
  var presets = window.RAMBAT_PRESETS;
  var current = presets[0];
  var modules = [];
  var lastReport = null;

  var presetBar = document.getElementById("presetBar");
  var quickBar = document.getElementById("quickBar");
  var modulesEl = document.getElementById("modules");
  var graphEl = document.getElementById("graph");
  var diagEl = document.getElementById("diagnostics");
  var waveLine = document.getElementById("waveLine");
  var engineState = document.getElementById("engineState");

  function cloneModules(preset) {
    return preset.modules.map(function (m) { return { name: m.name, source: m.source }; });
  }

  function renderPresetBar() {
    presetBar.innerHTML = "";
    presets.forEach(function (p) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "btn";
      b.textContent = p.label;
      b.setAttribute("aria-pressed", p === current ? "true" : "false");
      b.addEventListener("click", function () { loadPreset(p); });
      presetBar.appendChild(b);
    });
  }

  function renderQuickBar() {
    quickBar.innerHTML = "";
    current.quickEdits.forEach(function (edit) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "btn";
      b.textContent = edit.label;
      b.addEventListener("click", function () { applyQuickEdit(edit); });
      quickBar.appendChild(b);
    });
  }

  function renderModules() {
    modulesEl.innerHTML = "";
    modules.forEach(function (m, i) {
      var card = document.createElement("article");
      card.className = "module";
      card.id = "module-" + m.name;

      var head = document.createElement("div");
      head.className = "module-head";
      var lamp = document.createElement("span");
      lamp.className = "lamp lamp-green";
      lamp.setAttribute("aria-hidden", "true");
      var title = document.createElement("h3");
      title.textContent = m.name;
      var fp = document.createElement("span");
      fp.className = "fp";
      fp.textContent = "sidik jari —";
      head.appendChild(lamp);
      head.appendChild(title);
      head.appendChild(fp);

      var area = document.createElement("textarea");
      area.value = m.source;
      area.spellcheck = false;
      area.setAttribute("aria-label", "Kode modul " + m.name);
      area.rows = Math.max(3, m.source.split("\n").length + 1);
      area.addEventListener("input", function () {
        modules[i].source = area.value;
        card.classList.add("dirty");
        waveLine.innerHTML = "Modul <strong>" + m.name + "</strong> berubah. Tekan <strong>Cek ulang</strong> untuk melihat gelombangnya.";
      });

      var foot = document.createElement("div");
      foot.className = "module-foot";
      foot.textContent = "Menunggu pemeriksaan pertama.";

      card.appendChild(head);
      card.appendChild(area);
      card.appendChild(foot);
      modulesEl.appendChild(card);
    });
  }

  function applyQuickEdit(edit) {
    var target = modules.filter(function (m) { return m.name === edit.module; })[0];
    if (!target) return;
    if (target.source.indexOf(edit.find) === -1) {
      waveLine.innerHTML = "Edit cepat itu sudah diterapkan. Pilih codebase lagi untuk mengulang dari awal, atau sunting modulnya manual.";
      return;
    }
    target.source = target.source.replace(edit.find, edit.replace);
    var card = document.getElementById("module-" + edit.module);
    if (card) {
      card.querySelector("textarea").value = target.source;
      card.classList.add("dirty");
    }
    runCheck();
  }

  function loadPreset(preset) {
    current = preset;
    modules = cloneModules(preset);
    if (window.rambatReset) window.rambatReset();
    renderPresetBar();
    renderQuickBar();
    renderModules();
    runCheck();
  }

  function runCheck() {
    if (!window.rambatCheck) return;
    var report = JSON.parse(window.rambatCheck(JSON.stringify(modules)));
    if (report.error) {
      waveLine.textContent = "Mesin menolak laporan: " + report.error;
      return;
    }
    lastReport = report;
    showReport(report);
  }

  function showReport(report) {
    window.RambatGraph.draw(graphEl, report);
    document.getElementById("odoRechecked").textContent = report.rechecked;
    document.getElementById("odoCached").textContent = report.cached;
    document.getElementById("odoSaved").textContent = report.savedPct + "%";
    document.getElementById("odoErrors").textContent = report.errors;

    if (report.rechecked === 0) {
      waveLine.innerHTML = "Tidak ada yang berubah: <strong>semua " + report.total +
        " modul</strong> memakai hasil cache. Inilah putaran termurah.";
    } else if (report.cached === 0) {
      waveLine.innerHTML = "Gelombang memeriksa <strong>semua " + report.total +
        " modul</strong> (" + report.wave.join(" → ") + "). Putaran berikutnya baru terasa hematnya.";
    } else {
      waveLine.innerHTML = "Gelombang menyusuri <strong>" + report.wave.join(" → ") +
        "</strong>. " + report.cached + " modul lain tidak tersentuh dan memakai cache.";
    }

    report.modules.forEach(function (m) {
      var card = document.getElementById("module-" + m.name);
      if (!card) return;
      card.classList.remove("dirty");
      var lamp = card.querySelector(".lamp");
      lamp.className = "lamp " + (m.diagnostics.length ? "lamp-red" : m.rechecked ? "lamp-amber" : "lamp-green");
      card.querySelector(".fp").textContent = "sidik jari " + m.fingerprint;
      var foot = card.querySelector(".module-foot");
      foot.innerHTML = "";
      var b = document.createElement("b");
      b.textContent = m.rechecked ? "Dicek ulang" : "Dari cache";
      foot.appendChild(b);
      foot.appendChild(document.createTextNode(" — " + m.reason +
        (m.dependsOn && m.dependsOn.length ? ". Bergantung pada " + m.dependsOn.join(", ") + "." : ". Tidak bergantung pada modul lain.")));
    });

    var all = [];
    report.modules.forEach(function (m) {
      (m.diagnostics || []).forEach(function (d) { all.push(d); });
    });
    diagEl.innerHTML = "";
    if (!all.length) {
      var ok = document.createElement("p");
      ok.className = "ok";
      ok.textContent = "Bersih. Tidak ada diagnostik pada " + report.total + " modul.";
      diagEl.appendChild(ok);
    } else {
      var ul = document.createElement("ul");
      all.forEach(function (d) {
        var li = document.createElement("li");
        var where = document.createElement("span");
        where.className = "where";
        where.textContent = d.module + ":" + d.line + " ";
        li.appendChild(where);
        li.appendChild(document.createTextNode(d.message));
        ul.appendChild(li);
      });
      diagEl.appendChild(ul);
    }
  }

  document.getElementById("checkBtn").addEventListener("click", runCheck);
  document.getElementById("resetBtn").addEventListener("click", function () {
    if (window.rambatReset) window.rambatReset();
    runCheck();
  });

  renderPresetBar();
  renderQuickBar();
  modules = cloneModules(current);
  renderModules();

  var go = new Go();
  WebAssembly.instantiateStreaming(fetch("assets/rambat.wasm"), go.importObject)
    .catch(function () {
      return fetch("assets/rambat.wasm")
        .then(function (r) { return r.arrayBuffer(); })
        .then(function (buf) { return WebAssembly.instantiate(buf, go.importObject); });
    })
    .then(function (result) {
      go.run(result.instance);
      engineState.textContent = "Mesin Go siap";
      runCheck();
    })
    .catch(function (err) {
      engineState.textContent = "Mesin Go gagal dimuat";
      waveLine.textContent = "WebAssembly tidak bisa dimuat di browser ini: " + err.message;
    });
})();
