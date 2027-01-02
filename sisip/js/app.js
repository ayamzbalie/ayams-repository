// Kontrol Sisip: preset, konfigurasi, transport siklus, tantangan, ekspor.
(() => {
  const $ = (id) => document.getElementById(id);
  const presets = window.SISIP_PRESETS;
  let result = null;
  let cycle = 0;
  let timer = null;
  let activePreset = presets[0];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function config() {
    return {
      fetch_width: Number($("cfgFetch").value),
      retire_width: Number($("cfgRetire").value),
      rob_size: Number($("cfgRob").value),
      rs_size: Number($("cfgRs").value),
      predictor: $("cfgPred").value,
      cache_miss: $("cfgCacheMiss").checked,
    };
  }

  function save() {
    try {
      localStorage.setItem("sisip-state", JSON.stringify({
        code: $("code").value, config: config(), preset: activePreset.id,
      }));
    } catch (e) { /* penyimpanan lokal tidak wajib */ }
  }

  function restore() {
    try {
      const raw = localStorage.getItem("sisip-state");
      if (!raw) return false;
      const state = JSON.parse(raw);
      if (state.code) $("code").value = state.code;
      const found = presets.find((p) => p.id === state.preset);
      if (found) activePreset = found;
      const c = state.config || {};
      if (c.fetch_width) $("cfgFetch").value = c.fetch_width;
      if (c.retire_width) $("cfgRetire").value = c.retire_width;
      if (c.rob_size) $("cfgRob").value = c.rob_size;
      if (c.rs_size) $("cfgRs").value = c.rs_size;
      if (c.predictor) $("cfgPred").value = c.predictor;
      $("cfgCacheMiss").checked = Boolean(c.cache_miss);
      return Boolean(state.code);
    } catch (e) {
      return false;
    }
  }

  function setCycle(next) {
    if (!result) return;
    cycle = Math.max(0, Math.min(result.snapshots.length - 1, next));
    $("scrub").value = cycle;
    window.SISIP_RENDER.snapshot(result.snapshots[cycle]);
    $("status").textContent =
      `Siklus ${cycle} dari ${result.metrics.cycles}` +
      (cycle >= result.metrics.cycles ? " · selesai" : "");
    if (cycle >= result.metrics.cycles) stop();
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
    $("btnPlay").querySelector("span").textContent = "Jalankan";
  }

  function play() {
    if (timer) { stop(); return; }
    if (!result) return;
    if (cycle >= result.metrics.cycles) setCycle(0);
    $("btnPlay").querySelector("span").textContent = "Jeda";
    timer = setInterval(() => setCycle(cycle + 1), Number($("speed").value));
  }

  function challengeState() {
    const goal = activePreset.goal;
    $("challengeText").textContent = activePreset.challenge;
    const el = $("challengeState");
    if (!result) { el.textContent = ""; return; }
    const value = result.metrics[goal.metric];
    const ok = goal.op === ">=" ? value >= goal.target : value <= goal.target;
    const shown = goal.metric === "ipc" ? window.SISIP_RENDER.fmt(value) : value;
    const target = goal.metric === "ipc" ? window.SISIP_RENDER.fmt(goal.target) : goal.target;
    el.textContent = ok
      ? `Tercapai: ${goal.label} ${shown} (target ${goal.op} ${target}).`
      : `Belum: ${goal.label} sekarang ${shown}, target ${goal.op} ${target}.`;
    el.classList.toggle("ok", ok);
  }

  function compare() {
    const base = config();
    const variants = [
      ["Sekarang", {}],
      ["Prediktor selalu lompat", { predictor: "taken" }],
      ["Prediktor tidak pernah", { predictor: "nottaken" }],
      ["Cache miss " + (base.cache_miss ? "mati" : "nyala"), { cache_miss: !base.cache_miss }],
      ["ROB 24 · RS 12", { rob_size: 24, rs_size: 12 }],
      ["Fetch/retire 4", { fetch_width: 4, retire_width: 4 }],
      ["Fetch/retire 1", { fetch_width: 1, retire_width: 1 }],
    ];
    const rows = variants.map(([name, patch]) => {
      const out = window.SISIP_BRIDGE.simulate($("code").value, { ...base, ...patch });
      return { name, metrics: out.metrics };
    }).filter((r) => r.metrics);
    const best = Math.min(...rows.map((r) => r.metrics.cycles));
    const tbody = $("compareTable").querySelector("tbody");
    tbody.replaceChildren();
    rows.forEach(({ name, metrics }) => {
      const tr = document.createElement("tr");
      if (metrics.cycles === best) tr.className = "best";
      [name, metrics.cycles, window.SISIP_RENDER.fmt(metrics.ipc), metrics.mispredicts]
        .forEach((value) => {
          const td = document.createElement("td");
          td.textContent = value;
          tr.appendChild(td);
        });
      tbody.appendChild(tr);
    });
  }

  function run() {
    stop();
    const out = window.SISIP_BRIDGE.simulate($("code").value, config());
    const err = $("codeError");
    if (out.error) {
      err.textContent = out.error;
      err.hidden = false;
      $("status").textContent = "Program belum bisa dihitung.";
      return;
    }
    err.hidden = true;
    result = out;
    $("scrub").max = result.snapshots.length - 1;
    window.SISIP_RENDER.metrics(result);
    window.SISIP_RENDER.finalState(result);
    window.SISIP_RENDER.gantt(result, (t) => {
      const part = (name, v) => (v === null || v === undefined ? null : `${name} ${v}`);
      const journey = [part("fetch", t.fetch), part("dispatch", t.dispatch),
        part("issue", t.issue), part("selesai", t.finish), part("retire", t.retire)]
        .filter(Boolean).join(" → ");
      $("ganttDetail").textContent =
        `#${t.seq} ${t.text}: ${journey}` +
        (t.flushed ? " · dibuang karena salah prediksi" : "") +
        (t.result !== null && t.result !== undefined ? ` · hasil ${t.result}` : "");
      if (t.retire !== null && t.retire !== undefined) { stop(); setCycle(t.retire); }
    });
    challengeState();
    compare();
    setCycle(0);
    save();
  }

  function buildPresets() {
    const box = $("presets");
    box.replaceChildren();
    presets.forEach((preset) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = preset.name;
      btn.setAttribute("aria-pressed", String(preset.id === activePreset.id));
      btn.addEventListener("click", () => {
        activePreset = preset;
        $("code").value = preset.code;
        if (preset.id === "load" || preset.id === "rob") $("cfgCacheMiss").checked = true;
        buildPresets();
        run();
      });
      box.appendChild(btn);
    });
  }

  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  function summary() {
    const m = result.metrics;
    return `Sisip: ${m.retired} instruksi, ${m.cycles} siklus, IPC ${window.SISIP_RENDER.fmt(m.ipc)}, ` +
      `${window.SISIP_RENDER.fmt(m.speedup)}x vs in-order (${m.baseline_cycles} siklus), ` +
      `${m.mispredicts} salah prediksi, ${m.flushed} instruksi dibuang.`;
  }

  function bind() {
    $("btnRun").addEventListener("click", run);
    $("btnRandom").addEventListener("click", () => {
      const seed = Math.floor(Math.random() * 100000);
      $("code").value = window.SISIP_BRIDGE.generate(seed);
      run();
    });
    $("btnStep").addEventListener("click", () => { stop(); setCycle(cycle + 1); });
    $("btnStepBack").addEventListener("click", () => { stop(); setCycle(cycle - 1); });
    $("btnReset").addEventListener("click", () => { stop(); setCycle(0); });
    $("btnPlay").addEventListener("click", play);
    $("scrub").addEventListener("input", (e) => { stop(); setCycle(Number(e.target.value)); });
    $("speed").addEventListener("change", () => { if (timer) { stop(); play(); } });
    ["cfgFetch", "cfgRetire", "cfgRob", "cfgRs", "cfgPred", "cfgCacheMiss"].forEach((id) => {
      $(id).addEventListener("change", run);
    });
    let debounce = null;
    $("code").addEventListener("input", () => {
      clearTimeout(debounce);
      debounce = setTimeout(run, 700);
    });
    document.addEventListener("keydown", (e) => {
      if (e.target.matches("textarea, input, select")) return;
      if (e.key === "ArrowRight") { stop(); setCycle(cycle + 1); }
      if (e.key === "ArrowLeft") { stop(); setCycle(cycle - 1); }
      if (e.key === " ") { e.preventDefault(); play(); }
    });
    $("btnJson").addEventListener("click", () => {
      if (result) download("sisip-jejak.json", JSON.stringify(result, null, 2), "application/json");
    });
    $("btnCsv").addEventListener("click", () => {
      if (!result) return;
      const rows = [["seq", "instruksi", "fetch", "dispatch", "issue", "selesai", "retire", "dibuang", "hasil"]];
      result.trace.forEach((t) => rows.push(
        [t.seq, `"${t.text}"`, t.fetch, t.dispatch ?? "", t.issue ?? "",
         t.finish ?? "", t.retire ?? "", t.flushed ? 1 : 0, t.result ?? ""]));
      download("sisip-jejak.csv", rows.map((r) => r.join(",")).join("\n"), "text/csv");
    });
    $("btnCopy").addEventListener("click", async () => {
      if (!result) return;
      try {
        await navigator.clipboard.writeText(summary());
        $("status").textContent = "Ringkasan tersalin.";
      } catch (e) {
        $("status").textContent = summary();
      }
    });
  }

  async function init() {
    const hadSaved = restore();
    if (!hadSaved) $("code").value = activePreset.code;
    buildPresets();
    bind();
    try {
      await window.SISIP_BRIDGE.init((text) => { $("status").textContent = text; });
      run();
      if (!reducedMotion) play();
    } catch (e) {
      $("status").textContent = "Inti Python gagal dimuat. Periksa koneksi lalu muat ulang.";
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
