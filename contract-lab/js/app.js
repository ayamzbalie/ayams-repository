(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const presets = window.ContractPresets;
  const history = [];
  let lastResult = null, sessionRuns = 0, activePreset = null;

  function loadPreset(p) {
    activePreset = p.id;
    $("fnBody").value = p.fnBody;
    $("requires").value = p.requires;
    $("ensures").value = p.ensures;
    $("generator").value = p.generator;
    $("presetNote").textContent = p.note;
    document.querySelectorAll(".chip").forEach((c) =>
      c.classList.toggle("active", c.dataset.id === p.id));
  }

  presets.forEach((p) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.dataset.id = p.id;
    b.textContent = p.name; b.setAttribute("role", "option");
    b.addEventListener("click", () => loadPreset(p));
    $("presetList").appendChild(b);
  });

  function spec() {
    return {
      fnBody: $("fnBody").value, requires: $("requires").value,
      ensures: $("ensures").value, generator: $("generator").value,
      runs: Number($("runs").value) || 500, seed: Number($("seed").value) || 42,
    };
  }

  function fmt(v) { return JSON.stringify(v); }

  function drawChart() {
    const c = $("chart"), ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    if (!history.length) {
      ctx.fillStyle = "#9aa1ad"; ctx.font = "13px system-ui";
      ctx.fillText("Riwayat pengujian akan muncul di sini.", 8, 24); return;
    }
    const max = Math.max(...history.map((h) => h.tested), 1);
    const bw = Math.min(38, (c.width - 16) / history.length - 6);
    history.forEach((h, i) => {
      const bh = Math.max(4, (h.tested / max) * (c.height - 30));
      ctx.fillStyle = h.ok ? "#12805c" : "#c0392b";
      const x = 8 + i * (bw + 6);
      ctx.beginPath(); ctx.roundRect(x, c.height - 14 - bh, bw, bh, 4); ctx.fill();
    });
    ctx.fillStyle = "#6b7280"; ctx.font = "11px system-ui";
    ctx.fillText("hijau = kontrak bertahan, merah = dilanggar", 8, 12);
  }

  function run() {
    const box = $("resultBox");
    try {
      const r = window.ContractCore.runContract(spec());
      lastResult = r; sessionRuns++;
      history.push({ ok: r.ok, tested: r.tested });
      if (history.length > 24) history.shift();
      box.className = "result-box " + (r.ok ? "ok" : "bad");
      box.querySelector(".result-title").textContent = r.ok
        ? "Kontrak bertahan" : "Kontrak dilanggar";
      box.querySelector(".result-desc").textContent = r.ok
        ? r.tested + " input lolos requires dan semuanya memenuhi ensures. Belum bukti formal, tapi tanda yang kuat."
        : "Ditemukan input yang melanggar ensures" + (r.error ? " (error: " + r.error + ")" : "") + ". Counterexample sudah diperkecil otomatis.";
      $("counterBox").hidden = r.ok;
      if (!r.ok) {
        $("counterPre").textContent =
          "input  = " + fmt(r.counterexample) + "\noutput = " + fmt(r.output) +
          (r.error ? "\nerror  = " + r.error : "") +
          "\n\n(input awal sebelum shrinking: " + fmt(r.originalInput) + ")";
      }
      $("statTested").textContent = r.tested;
      $("statSkipped").textContent = r.skipped;
      $("statMs").textContent = r.ms + " ms";
      $("statRuns").textContent = sessionRuns;
    } catch (e) {
      box.className = "result-box bad";
      box.querySelector(".result-title").textContent = "Kode belum valid";
      box.querySelector(".result-desc").textContent = String(e && e.message || e);
      $("counterBox").hidden = true;
    }
    drawChart();
  }

  $("runBtn").addEventListener("click", run);
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") run();
  });
  ["fnBody", "requires", "ensures"].forEach((id) =>
    $(id).addEventListener("input", () => {
      document.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
      $("presetNote").textContent = "Kontrak kustom.";
    }));

  $("copyBtn").addEventListener("click", async () => {
    if (!lastResult || lastResult.ok) return;
    await navigator.clipboard.writeText(fmt(lastResult.counterexample));
    $("copyBtn").textContent = "Tersalin";
    setTimeout(() => ($("copyBtn").textContent = "Salin counterexample"), 1600);
  });

  $("exportBtn").addEventListener("click", () => {
    const s = spec();
    const lines = ["# Laporan ContractLab", "",
      "## Fungsi", "```js", s.fnBody, "```",
      "## requires", "```js", s.requires, "```",
      "## ensures", "```js", s.ensures, "```",
      "Generator: " + s.generator + " · runs: " + s.runs + " · seed: " + s.seed, ""];
    if (lastResult) {
      lines.push("## Hasil", lastResult.ok
        ? "Kontrak bertahan pada " + lastResult.tested + " input."
        : "Kontrak dilanggar. Counterexample: `" + fmt(lastResult.counterexample) +
          "` -> output `" + fmt(lastResult.output) + "`");
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/markdown" }));
    a.download = "contractlab-laporan.md"; a.click();
    URL.revokeObjectURL(a.href);
  });

  $("shareBtn").addEventListener("click", async () => {
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(spec()))));
    const url = location.origin + location.pathname + "#s=" + encoded;
    await navigator.clipboard.writeText(url);
    $("shareBtn").textContent = "Tautan tersalin";
    setTimeout(() => ($("shareBtn").textContent = "Salin tautan berbagi"), 1600);
  });

  function restoreFromHash() {
    const m = location.hash.match(/#s=([A-Za-z0-9+/=]+)/);
    if (!m) return false;
    try {
      const s = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
      $("fnBody").value = s.fnBody || ""; $("requires").value = s.requires || "true";
      $("ensures").value = s.ensures || ""; $("generator").value = s.generator || "intArray";
      $("runs").value = s.runs || 500; $("seed").value = s.seed || 42;
      $("presetNote").textContent = "Kontrak dari tautan berbagi.";
      return true;
    } catch { return false; }
  }

  if (!restoreFromHash()) loadPreset(presets[2]); // buggy dedupe first: find it
  drawChart();
})();
