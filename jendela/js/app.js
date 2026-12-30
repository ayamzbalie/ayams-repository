/* Pengikat antarmuka: tab contoh, panggung, editor, query. */
(() => {
  const $ = (id) => document.getElementById(id);
  const state = {
    sample: window.JENDELA_SAMPLES[0],
    html: window.JENDELA_SAMPLES[0].html,
    custom: false,
    viewport: 880,
    report: null,
    selected: -1,
    hover: -1,
    overlay: false,
    matches: null
  };
  window.JendelaState = state;

  function inspectorFor(id) {
    const n = state.report && state.report.nodes[id];
    if (!n) return;
    const name = window.JendelaDrawer.labelOf(n);
    $("inspectorText").textContent =
      `${name} · x ${n.x}, y ${n.y} · ${n.w}×${n.h}px · peran ${n.role}` +
      (n.fs ? ` · huruf ${n.fs}px` : "");
  }

  function paint() {
    if (!state.report) return;
    window.JendelaPaint.draw($("paint"), state.report, state);
    window.JendelaPaint.rulers($("rulerTopTicks"), $("rulerLeftTicks"),
      state.report.viewport, state.report.height);
  }

  const STORE_KEY = "jendela:v1";
  function persist() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        sampleId: state.sample.id, html: state.html,
        custom: state.custom, viewport: state.viewport
      }));
    } catch { /* penyimpanan penuh atau diblokir: abaikan */ }
  }
  function restore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      const sample = window.JENDELA_SAMPLES.find((x) => x.id === saved.sampleId);
      if (sample) state.sample = sample;
      if (typeof saved.html === "string" && saved.html) state.html = saved.html;
      state.custom = Boolean(saved.custom);
      if (saved.viewport >= 320 && saved.viewport <= 1024) {
        state.viewport = saved.viewport;
        state.viewportRestored = true;
      }
    } catch { /* data lama rusak: mulai dari contoh */ }
  }

  function renderAll() {
    state.report = window.JendelaEngine.render(state.html, state.viewport);
    state.selected = -1; state.hover = -1; state.matches = null;
    const r = state.report, s = r.stats;
    $("pageStatus").textContent =
      `${r.title || "(tanpa judul)"} · ${s.nodes} simpul · ${s.words} kata · ` +
      `${s.links} tautan · ${s.rules} aturan CSS · tinggi ${r.height}px`;
    $("inspectorText").textContent =
      "Arahkan kursor atau ketuk elemen pada halaman untuk membaca kotaknya.";
    refreshDrawer();
    paint();
    persist();
  }

  function refreshDrawer() {
    const r = state.report;
    if (!r) return;
    window.JendelaDrawer.renderDom($("domTree"), r, state.selected, select);
    window.JendelaDrawer.renderBoxes($("boxRows"), r, state.selected, select);
    window.JendelaDrawer.renderText(r);
    window.JendelaDrawer.renderA11y(r, select);
  }

  function select(id, scrollStage) {
    state.selected = id;
    inspectorFor(id);
    paint();
    refreshDrawer();
    if (scrollStage && state.report) {
      const n = state.report.nodes[id];
      const stage = $("stage");
      if (n && (n.y < stage.scrollTop || n.y > stage.scrollTop + stage.clientHeight - 60)) {
        stage.scrollTop = Math.max(n.y - 40, 0);
      }
    }
  }

  /* --- tab contoh --- */
  function buildTabs() {
    const wrap = $("sampleTabs");
    wrap.innerHTML = "";
    for (const sample of window.JENDELA_SAMPLES) {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "tab");
      b.textContent = sample.tab;
      b.setAttribute("aria-selected", String(!state.custom && sample.id === state.sample.id));
      b.addEventListener("click", () => {
        state.sample = sample;
        state.html = sample.html;
        state.custom = false;
        buildTabs();
        renderAll();
      });
      wrap.appendChild(b);
    }
    if (state.custom) {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "tab");
      b.textContent = "Suntinganmu";
      b.setAttribute("aria-selected", "true");
      wrap.appendChild(b);
    }
  }

  /* --- panggung: kursor, ketuk, garis bantu --- */
  function stagePoint(ev) {
    const canvas = $("paint");
    const rect = canvas.getBoundingClientRect();
    const scaleX = state.report.viewport / rect.width;
    const scaleY = state.report.height / rect.height;
    return {
      x: (ev.clientX - rect.left) * scaleX,
      y: (ev.clientY - rect.top) * scaleY,
      rect
    };
  }
  function bindStage() {
    const stage = $("stage"), canvas = $("paint");
    canvas.addEventListener("pointermove", (ev) => {
      if (!state.report) return;
      const p = stagePoint(ev);
      const stageRect = stage.getBoundingClientRect();
      const cx = ev.clientX - stageRect.left + stage.scrollLeft;
      const cy = ev.clientY - stageRect.top + stage.scrollTop;
      const hx = $("crosshairX"), hy = $("crosshairY"), tag = $("coordTag");
      hx.style.display = hy.style.display = tag.style.display = "block";
      hx.style.left = cx + "px";
      hy.style.top = cy + "px";
      tag.style.left = (cx + 12) + "px";
      tag.style.top = (cy + 12) + "px";
      tag.textContent = `${Math.round(p.x)}, ${Math.round(p.y)}`;
      const id = window.JendelaPaint.hitTest(state.report, p.x, p.y);
      if (id !== state.hover) {
        state.hover = id;
        if (id >= 0) inspectorFor(id);
        paint();
      }
    });
    canvas.addEventListener("pointerleave", () => {
      $("crosshairX").style.display = "none";
      $("crosshairY").style.display = "none";
      $("coordTag").style.display = "none";
      state.hover = -1;
      paint();
    });
    canvas.addEventListener("click", (ev) => {
      if (!state.report) return;
      const p = stagePoint(ev);
      const id = window.JendelaPaint.hitTest(state.report, p.x, p.y);
      if (id >= 0) select(id, false);
    });
    $("overlayToggle").addEventListener("change", (ev) => {
      state.overlay = ev.target.checked;
      paint();
    });
  }

  /* --- viewport --- */
  function bindViewport() {
    const range = $("viewportRange"), out = $("viewportOut");
    const stageW = $("stage").clientWidth || 880;
    if (!state.viewportRestored) {
      state.viewport = Math.max(320, Math.min(1024, stageW));
    }
    range.value = state.viewport;
    out.textContent = state.viewport + " px";
    let raf = 0;
    range.addEventListener("input", () => {
      state.viewport = Number(range.value);
      out.textContent = state.viewport + " px";
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (!state.report) return;
        state.report = window.JendelaEngine.relayout(state.viewport);
        const s = state.report.stats;
        $("pageStatus").textContent =
          `${state.report.title || "(tanpa judul)"} · ${s.nodes} simpul · ${s.words} kata · ` +
          `${s.links} tautan · ${s.rules} aturan CSS · tinggi ${state.report.height}px`;
        refreshDrawer();
        paint();
      });
    });
  }

  /* --- laci --- */
  function bindDrawer() {
    const buttons = document.querySelectorAll(".drawer-tabs button");
    buttons.forEach((b) => b.addEventListener("click", () => {
      buttons.forEach((x) => x.setAttribute("aria-selected", String(x === b)));
      document.querySelectorAll(".drawer-panel").forEach((p) => {
        p.hidden = p.id !== "panel-" + b.dataset.panel;
      });
    }));
    $("copyTextBtn").addEventListener("click", async () => {
      const text = window.JendelaDrawer.readableText(state.report);
      try {
        await navigator.clipboard.writeText(text);
        $("copyTextBtn").textContent = "Tersalin";
      } catch {
        $("copyTextBtn").textContent = "Gagal menyalin";
      }
      setTimeout(() => { $("copyTextBtn").textContent = "Salin teks"; }, 1600);
    });
  }

  /* --- query --- */
  function runQuery(sel) {
    const res = window.JendelaEngine.query(sel);
    const out = $("queryResult");
    if (res.error) {
      state.matches = null;
      out.textContent = res.error;
    } else {
      state.matches = res.matches;
      const names = res.matches.map((id) => window.JendelaDrawer.labelOf(state.report.nodes[id]));
      out.textContent = res.matches.length === 0
        ? "Tidak ada elemen yang cocok."
        : `${res.matches.length} cocok: ${names.join(", ")}`;
      if (res.matches.length) inspectorFor(res.matches[0]);
    }
    paint();
  }
  function bindQuery() {
    $("queryForm").addEventListener("submit", (ev) => {
      ev.preventDefault();
      runQuery($("queryInput").value.trim());
    });
    const presets = [".kartu a", "h1, h2", "main > section", "[href]", "li", "form input"];
    const wrap = $("queryPresets");
    for (const p of presets) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = p;
      b.addEventListener("click", () => {
        $("queryInput").value = p;
        runQuery(p);
      });
      wrap.appendChild(b);
    }
  }

  /* --- editor --- */
  function openEditor() {
    $("editorText").value = state.html;
    updateCount();
    $("editorSheet").hidden = false;
    $("editorScrim").hidden = false;
    $("editorText").focus();
  }
  function closeEditor() {
    $("editorSheet").hidden = true;
    $("editorScrim").hidden = true;
    $("editBtn").focus();
  }
  function updateCount() {
    const n = $("editorText").value.length;
    $("editorCount").textContent = n.toLocaleString("id-ID") + " karakter";
  }
  function bindEditor() {
    $("editBtn").addEventListener("click", openEditor);
    $("editorClose").addEventListener("click", closeEditor);
    $("editorScrim").addEventListener("click", closeEditor);
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && !$("editorSheet").hidden) { closeEditor(); return; }
      const tag = (ev.target && ev.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const key = ev.key.toLowerCase();
      if (key === "e") openEditor();
      else if (key === "o") {
        const box = $("overlayToggle");
        box.checked = !box.checked;
        box.dispatchEvent(new Event("change"));
      } else if (key === "q") {
        document.querySelector('[data-panel="query"]').click();
        $("queryInput").focus();
        $("queryInput").select();
      } else if (["1", "2", "3"].includes(key)) {
        const sample = window.JENDELA_SAMPLES[Number(key) - 1];
        if (sample) {
          state.sample = sample; state.html = sample.html; state.custom = false;
          buildTabs(); renderAll();
        }
      }
    });
    $("editorText").addEventListener("input", updateCount);
    $("editorReset").addEventListener("click", () => {
      $("editorText").value = state.sample.html;
      updateCount();
    });
    $("editorApply").addEventListener("click", () => {
      state.html = $("editorText").value;
      state.custom = state.html !== state.sample.html;
      buildTabs();
      closeEditor();
      renderAll();
    });
  }

  function encodeShare(html) {
    const bytes = new TextEncoder().encode(html);
    let bin = "";
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function decodeShare(code) {
    const b64 = code.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }
  function bindDrop() {
    const wrap = document.querySelector(".stage-wrap");
    ["dragenter", "dragover"].forEach((ev) => wrap.addEventListener(ev, (e) => {
      e.preventDefault();
      wrap.classList.add("dropping");
    }));
    ["dragleave", "drop"].forEach((ev) => wrap.addEventListener(ev, (e) => {
      e.preventDefault();
      wrap.classList.remove("dropping");
    }));
    wrap.addEventListener("drop", async (e) => {
      const file = e.dataTransfer.files && e.dataTransfer.files[0];
      if (!file) return;
      const text = await file.text();
      if (!text.trim()) return;
      state.html = text.slice(0, 60000);
      state.custom = true;
      buildTabs();
      renderAll();
      $("inspectorText").textContent =
        "Berkas " + file.name + " dimuat (" + text.length.toLocaleString("id-ID") + " karakter).";
    });
  }

  function bindShare() {
    $("shareBtn").addEventListener("click", async () => {
      const url = location.origin + location.pathname + "#h=" + encodeShare(state.html);
      try {
        await navigator.clipboard.writeText(url);
        $("exportNote").textContent = "Tautan berbagi tersalin (" + url.length + " karakter).";
      } catch {
        $("exportNote").textContent = "Gagal menyalin; tautan ada di bilah alamat.";
        history.replaceState(null, "", url);
      }
    });
  }

  async function init() {
    restore();
    if (location.hash.startsWith("#h=")) {
      try {
        state.html = decodeShare(location.hash.slice(3));
        state.custom = true;
      } catch { /* tautan rusak: pakai tersimpan */ }
    }
    buildTabs();
    bindStage();
    bindDrawer();
    bindQuery();
    bindEditor();
    bindShare();
    bindDrop();
    try {
      await window.JendelaEngine.load();
    } catch (err) {
      $("pageStatus").textContent = "Mesin gagal dimuat: " + err.message;
      return;
    }
    bindViewport();
    renderAll();
    if (window.JendelaExport) window.JendelaExport.bind(state, () => state.report);
  }
  init();
})();
