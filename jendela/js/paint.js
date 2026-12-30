/* Menggambar kotak layout dari inti C ke kanvas, seperti tahap paint
   pada peramban sungguhan. */
window.JendelaPaint = (() => {
  const NAMED = {
    white:"#ffffff", black:"#1a1a18", red:"#c0392b", blue:"#1d4ed8",
    green:"#2e7d32", gray:"#6b6860", grey:"#6b6860", orange:"#d97706",
    purple:"#6e4e7a", brown:"#7a4a2b", pink:"#d46a92", yellow:"#e3b505",
    teal:"#177e70", navy:"#1e3a5f", cream:"#faf3e7", transparent:""
  };
  const DEPTH_COLORS = ["#b4532a", "#a97b12", "#5c7a4e", "#4e6a7a", "#6e4e7a"];

  function colorOf(v, fallback) {
    if (!v) return fallback || "";
    const s = String(v).trim().toLowerCase();
    if (s.startsWith("#") || s.startsWith("rgb")) return s;
    return NAMED[s] !== undefined ? NAMED[s] : (fallback || "");
  }

  function draw(canvas, report, opts) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = report.viewport;
    const H = Math.max(report.height, 120);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    const nodes = report.nodes;
    /* latar dan bingkai, dari induk ke anak */
    for (const n of nodes) {
      if (n.display === 2 || n.w <= 0 || n.h <= 0) continue;
      const bg = colorOf(n.bg);
      if (bg && n.tag !== "#text") {
        ctx.fillStyle = bg;
        ctx.fillRect(n.x, n.y, n.w, n.h);
      }
      const border = colorOf(n.border);
      if (border && n.tag !== "#text") {
        ctx.strokeStyle = border;
        ctx.lineWidth = 1;
        ctx.strokeRect(n.x + 0.5, n.y + 0.5, n.w - 1, n.h - 1);
      }
      if (n.tag === "img") {
        ctx.strokeStyle = "#9a968c";
        ctx.beginPath();
        ctx.moveTo(n.x, n.y); ctx.lineTo(n.x + n.w, n.y + n.h);
        ctx.moveTo(n.x + n.w, n.y); ctx.lineTo(n.x, n.y + n.h);
        ctx.stroke();
        ctx.fillStyle = "#6b6860";
        ctx.font = "12px ui-monospace, monospace";
        const label = n.alt || n.src || "gambar";
        ctx.fillText(label.slice(0, 42), n.x + 8, n.y + 18, Math.max(n.w - 16, 10));
      }
      if (n.tag === "li") {
        ctx.fillStyle = colorOf(n.color, "#1a1a18");
        ctx.beginPath();
        ctx.arc(n.x + 7, n.y + Math.min(n.fs * 0.62, 14), 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    /* teks per baris hasil pemenggalan inti C */
    for (const n of nodes) {
      if (n.tag !== "#text" || n.display === 2) continue;
      const parent = nodes[n.parent] || n;
      ctx.fillStyle = colorOf(n.color, "#1a1a18");
      ctx.font = (n.italic ? "italic " : "") + (n.bold ? "700 " : "") +
        n.fs + "px " + (n.mono ? "ui-monospace, monospace" : "system-ui, sans-serif");
      ctx.textBaseline = "top";
      for (const line of n.lines) {
        ctx.fillText(line.t, line.x, line.y + 2);
        if (parent.underline || n.underline) {
          ctx.fillRect(line.x, line.y + n.fs + 4, line.w, 1);
        }
      }
    }
    /* label kontrol formulir */
    for (const n of nodes) {
      if (n.display === 2) continue;
      ctx.font = "13px ui-monospace, monospace";
      ctx.textBaseline = "top";
      if (n.tag === "input" && n.type !== "checkbox") {
        ctx.fillStyle = "#9a968c";
        ctx.fillText(n.type === "email" ? "nama@surel.id" : "ketik di sini…", n.x + 8, n.y + 8);
      }
      if (n.tag === "select") {
        ctx.fillStyle = "#9a968c";
        ctx.fillText("▾", n.x + n.w - 20, n.y + 8);
      }
      if (n.tag === "input" && n.type === "checkbox") {
        ctx.strokeStyle = "#6b6860";
        ctx.strokeRect(n.x + 2.5, n.y + 2.5, 13, 13);
      }
    }
    if (opts.overlay) {
      for (const n of nodes) {
        if (n.display === 2 || n.w <= 0 || n.h <= 0 || n.tag === "#root") continue;
        ctx.strokeStyle = DEPTH_COLORS[n.depth % DEPTH_COLORS.length];
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1;
        ctx.strokeRect(n.x + 0.5, n.y + 0.5, n.w - 1, n.h - 1);
        ctx.globalAlpha = 1;
      }
    }
    const highlight = (id, stroke, fill) => {
      const n = nodes[id];
      if (!n || n.w <= 0) return;
      if (fill) { ctx.fillStyle = fill; ctx.fillRect(n.x, n.y, n.w, n.h); }
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.strokeRect(n.x + 1, n.y + 1, n.w - 2, n.h - 2);
    };
    if (opts.matches) for (const id of opts.matches) highlight(id, "#a97b12", "rgba(227,181,5,.16)");
    if (opts.hover >= 0 && opts.hover !== opts.selected) highlight(opts.hover, "#1d4ed8", "rgba(29,78,216,.07)");
    if (opts.selected >= 0) highlight(opts.selected, "#1d4ed8", "rgba(29,78,216,.12)");
  }

  /* Elemen terdalam yang memuat titik (x, y). */
  function hitTest(report, x, y) {
    let best = -1, bestArea = Infinity;
    for (const n of report.nodes) {
      if (n.display === 2 || n.tag === "#root" || n.w <= 0 || n.h <= 0) continue;
      if (x < n.x || x > n.x + n.w || y < n.y || y > n.y + n.h) continue;
      const area = n.w * n.h;
      if (area <= bestArea) { best = n.id; bestArea = area; }
    }
    return best;
  }

  function rulers(topEl, leftEl, width, height) {
    let html = "";
    for (let x = 0; x <= width; x += 100) html += `<span style="left:${x}px">${x}</span>`;
    topEl.innerHTML = html;
    html = "";
    for (let y = 0; y <= height; y += 100) html += `<span style="top:${y}px">${y}</span>`;
    leftEl.innerHTML = html;
  }

  return { draw, hitTest, rulers, colorOf };
})();
