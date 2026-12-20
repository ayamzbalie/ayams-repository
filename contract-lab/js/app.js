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
