// ==SECTION state-presets==
"use strict";
/* SwarmDeck — antarmuka. Seluruh penjadwalan dihitung inti Go (WebAssembly);
   berkas ini hanya mengelola masukan, memanggil inti, dan menggambar hasil. */

const TIERS = [["cepat", "Cepat"], ["seimbang", "Seimbang"], ["kuat", "Kuat"]];
const TYPES = [["frontend", "Frontend"], ["backend", "Backend"], ["test", "Test"],
  ["docs", "Docs"], ["refactor", "Refactor"], ["debug", "Debug"]];
let seq = 100;
const uid = (p) => p + (++seq);

const PRESETS = {
  sprint: {
    strategy: "seimbang", failureRate: 15, seed: 7,
    bots: [
      { id: "b-alpha", name: "Alpha", tier: "kuat", speed: 1, quota: 420, cost: 2.4, online: true },
      { id: "b-beta", name: "Beta", tier: "cepat", speed: 1.5, quota: 380, cost: 1, online: true },
      { id: "b-gamma", name: "Gamma", tier: "seimbang", speed: 1.15, quota: 350, cost: 1.6, online: true },
    ],
    tasks: [
      { id: "t-api", title: "API pembayaran", type: "backend", complexity: 8, priority: 5, dependsOn: "" },
      { id: "t-ui", title: "Halaman checkout", type: "frontend", complexity: 6, priority: 5, dependsOn: "t-api" },
      { id: "t-test", title: "Test integrasi", type: "test", complexity: 5, priority: 4, dependsOn: "t-api" },
      { id: "t-ref", title: "Rapikan modul auth", type: "refactor", complexity: 7, priority: 3, dependsOn: "" },
      { id: "t-doc", title: "Dokumentasi rilis", type: "docs", complexity: 3, priority: 2, dependsOn: "t-ui" },
      { id: "t-bug", title: "Perbaiki race di antrean", type: "debug", complexity: 6, priority: 4, dependsOn: "" },
    ],
  },
  migrasi: {
    strategy: "kualitas", failureRate: 10, seed: 21,
    bots: [
      { id: "b-alpha", name: "Alpha", tier: "kuat", speed: 1, quota: 700, cost: 2.4, online: true },
      { id: "b-beta", name: "Beta", tier: "kuat", speed: 0.95, quota: 500, cost: 2.2, online: true },
      { id: "b-gamma", name: "Gamma", tier: "seimbang", speed: 1.2, quota: 450, cost: 1.6, online: true },
      { id: "b-delta", name: "Delta", tier: "cepat", speed: 1.6, quota: 300, cost: 1, online: true },
    ],
    tasks: [
      { id: "t-skema", title: "Skema basis data baru", type: "backend", complexity: 9, priority: 5, dependsOn: "" },
      { id: "t-etl", title: "Pipeline migrasi data", type: "backend", complexity: 9, priority: 5, dependsOn: "t-skema" },
      { id: "t-api2", title: "Sesuaikan endpoint", type: "backend", complexity: 7, priority: 4, dependsOn: "t-skema" },
      { id: "t-ui2", title: "Perbarui dashboard", type: "frontend", complexity: 5, priority: 3, dependsOn: "t-api2" },
      { id: "t-load", title: "Load test migrasi", type: "test", complexity: 6, priority: 4, dependsOn: "t-etl" },
      { id: "t-rollback", title: "Rencana rollback", type: "docs", complexity: 4, priority: 3, dependsOn: "" },
      { id: "t-clean", title: "Hapus kode lama", type: "refactor", complexity: 6, priority: 2, dependsOn: "t-load" },
    ],
  },
  bugfix: {
    strategy: "tercepat", failureRate: 30, seed: 3,
    bots: [
      { id: "b-alpha", name: "Alpha", tier: "kuat", speed: 1.05, quota: 260, cost: 2.4, online: true },
      { id: "b-beta", name: "Beta", tier: "cepat", speed: 1.7, quota: 180, cost: 1, online: true },
      { id: "b-gamma", name: "Gamma", tier: "seimbang", speed: 1.2, quota: 150, cost: 1.6, online: false },
    ],
    tasks: [
      { id: "t-crash", title: "Crash saat login", type: "debug", complexity: 7, priority: 5, dependsOn: "" },
      { id: "t-500", title: "Error 500 di laporan", type: "debug", complexity: 5, priority: 5, dependsOn: "" },
      { id: "t-css", title: "Layout pecah di ponsel", type: "frontend", complexity: 3, priority: 4, dependsOn: "" },
      { id: "t-reg", title: "Test regresi", type: "test", complexity: 4, priority: 3, dependsOn: "t-crash" },
      { id: "t-note", title: "Catatan rilis patch", type: "docs", complexity: 2, priority: 2, dependsOn: "t-reg" },
    ],
  },
};

let state = structuredClone(PRESETS.sprint);
let lastResult = null;
let wasmReady = false;

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n, d = 0) => Number(n).toLocaleString("id-ID",
  { minimumFractionDigits: d, maximumFractionDigits: d });

// ==SECTION render-controls==
function options(list, value) {
  return list.map(([v, label]) =>
    `<option value="${v}"${v === value ? " selected" : ""}>${label}</option>`).join("");
}

function renderBots() {
  $("botList").innerHTML = state.bots.map((b, i) => `
    <div class="row" data-bot="${i}">
      <div class="row-top">
        <input type="text" value="${esc(b.name)}" data-f="name" aria-label="Nama bot" maxlength="24">
        <label class="switch"><input type="checkbox" data-f="online"${b.online ? " checked" : ""}> online</label>
        <button type="button" class="icon-btn" data-del-bot="${i}" aria-label="Hapus bot ${esc(b.name)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg>
        </button>
      </div>
      <div class="row-grid">
        <label class="mini-field">Tier<select data-f="tier">${options(TIERS, b.tier)}</select></label>
        <label class="mini-field">Kecepatan<input type="number" data-f="speed" value="${b.speed}" min="0.4" max="3" step="0.05"></label>
        <label class="mini-field">Kuota<input type="number" data-f="quota" value="${b.quota}" min="0" max="5000" step="10"></label>
        <label class="mini-field">Biaya/unit<input type="number" data-f="cost" value="${b.cost}" min="0" max="20" step="0.1"></label>
      </div>
    </div>`).join("");
}

function renderTasks() {
  $("taskList").innerHTML = state.tasks.map((t, i) => {
    const deps = [["", "— tidak ada —"]].concat(
      state.tasks.filter((o) => o.id !== t.id).map((o) => [o.id, o.title]));
    return `
    <div class="row" data-task="${i}">
      <div class="row-top">
        <input type="text" value="${esc(t.title)}" data-f="title" aria-label="Judul tugas" maxlength="48">
        <button type="button" class="icon-btn" data-del-task="${i}" aria-label="Hapus tugas ${esc(t.title)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg>
        </button>
      </div>
      <div class="row-grid task-grid">
        <label class="mini-field">Jenis<select data-f="type">${options(TYPES, t.type)}</select></label>
        <label class="mini-field">Kompleksitas<input type="number" data-f="complexity" value="${t.complexity}" min="1" max="10" step="1"></label>
        <label class="mini-field">Prioritas<input type="number" data-f="priority" value="${t.priority}" min="1" max="5" step="1"></label>
        <label class="mini-field">Menunggu<select data-f="dependsOn">${options(deps, t.dependsOn)}</select></label>
      </div>
    </div>`;
  }).join("");
}

function renderControls() {
  $("strategy").value = state.strategy;
  $("failureRate").value = state.failureRate;
  $("failOut").textContent = state.failureRate + "%";
  $("seed").value = state.seed;
  renderBots();
  renderTasks();
}

// ==SECTION events-persistence==
function save() {
  try { localStorage.setItem("swarmdeck", JSON.stringify(state)); } catch (e) { /* abaikan */ }
}
function load() {
  try {
    const raw = localStorage.getItem("swarmdeck");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.bots) && Array.isArray(parsed.tasks)) state = parsed;
    }
  } catch (e) { /* abaikan */ }
}

function bindControls() {
  document.querySelectorAll(".preset").forEach((btn) => {
    btn.addEventListener("click", () => {
      state = structuredClone(PRESETS[btn.dataset.preset]);
      document.querySelectorAll(".preset").forEach((b) =>
        b.classList.toggle("active", b === btn));
      renderControls(); save(); run();
    });
  });
  $("strategy").addEventListener("change", (e) => { state.strategy = e.target.value; save(); });
  $("failureRate").addEventListener("input", (e) => {
    state.failureRate = Number(e.target.value);
    $("failOut").textContent = state.failureRate + "%"; save();
  });
  $("seed").addEventListener("change", (e) => { state.seed = Number(e.target.value) || 1; save(); });

  $("botList").addEventListener("input", (e) => {
    const row = e.target.closest("[data-bot]"); if (!row) return;
    const bot = state.bots[Number(row.dataset.bot)]; const f = e.target.dataset.f;
    if (!bot || !f) return;
    if (f === "online") bot.online = e.target.checked;
    else if (f === "name" || f === "tier") bot[f] = e.target.value;
    else bot[f] = Number(e.target.value) || 0;
    save();
  });
  $("taskList").addEventListener("input", (e) => {
    const row = e.target.closest("[data-task]"); if (!row) return;
    const task = state.tasks[Number(row.dataset.task)]; const f = e.target.dataset.f;
    if (!task || !f) return;
    if (f === "title" || f === "type" || f === "dependsOn") task[f] = e.target.value;
    else task[f] = Math.max(1, Number(e.target.value) || 1);
    save();
    if (f === "title") renderTasks();
  });
  document.addEventListener("click", (e) => {
    const db = e.target.closest("[data-del-bot]");
    const dt = e.target.closest("[data-del-task]");
    if (db && state.bots.length > 1) {
      state.bots.splice(Number(db.dataset.delBot), 1); renderBots(); save();
    }
    if (dt && state.tasks.length > 1) {
      const [gone] = state.tasks.splice(Number(dt.dataset.delTask), 1);
      state.tasks.forEach((t) => { if (t.dependsOn === gone.id) t.dependsOn = ""; });
      renderTasks(); save();
    }
  });
  $("addBot").addEventListener("click", () => {
    if (state.bots.length >= 8) return;
    state.bots.push({ id: uid("b-"), name: "Bot " + (state.bots.length + 1),
      tier: "seimbang", speed: 1.1, quota: 300, cost: 1.6, online: true });
    renderBots(); save();
  });
  $("addTask").addEventListener("click", () => {
    if (state.tasks.length >= 16) return;
    state.tasks.push({ id: uid("t-"), title: "Tugas baru", type: "backend",
      complexity: 5, priority: 3, dependsOn: "" });
    renderTasks(); save();
  });
  $("runBtn").addEventListener("click", run);
  $("playBtn").addEventListener("click", playTimeline);
  $("exportBtn").addEventListener("click", exportResult);
  $("copyBtn").addEventListener("click", copySummary);
}

// ==SECTION run-wasm==
async function initWasm() {
  try {
    const go = new Go();
    const res = await WebAssembly.instantiateStreaming(fetch("swarm.wasm"), go.importObject)
      .catch(async () => {
        const buf = await (await fetch("swarm.wasm")).arrayBuffer();
        return WebAssembly.instantiate(buf, go.importObject);
      });
    go.run(res.instance);
    wasmReady = typeof window.swarmSimulate === "function";
    $("status").textContent = wasmReady
      ? "Inti Go siap. Atur armada lalu jalankan simulasi."
      : "Inti Go gagal dimuat.";
    if (wasmReady) run();
  } catch (err) {
    $("status").textContent = "Gagal memuat WebAssembly: " + err.message;
  }
}

function run() {
  if (!wasmReady) { $("status").textContent = "Inti Go belum siap, tunggu sebentar…"; return; }
  const input = {
    bots: state.bots, tasks: state.tasks, strategy: state.strategy,
    seed: state.seed, failureRate: state.failureRate / 100,
  };
  const out = JSON.parse(window.swarmSimulate(JSON.stringify(input)));
  if (out.error) { $("status").textContent = "Simulasi gagal: " + out.error; return; }
  lastResult = out;
  renderResult(out);
  $("status").textContent =
    `${out.metrics.completed}/${state.tasks.length} tugas selesai · makespan ${fmt(out.metrics.makespan)} menit · ${out.metrics.retries} failover · tersibuk ${out.metrics.bottleneck}.`;
  ["playBtn", "exportBtn", "copyBtn"].forEach((id) => { $(id).disabled = false; });
}

// ==SECTION render-results==
function renderResult(out) {
  const m = out.metrics;
  $("metrics").innerHTML = `
    <div class="metric"><span>Makespan</span><strong>${fmt(m.makespan)}</strong><em>menit total</em></div>
    <div class="metric"><span>Biaya</span><strong>${fmt(m.totalCost)}</strong><em>${fmt(m.quotaUsed)} unit kuota</em></div>
    <div class="metric"><span>Efisiensi</span><strong>${fmt(m.efficiency)}</strong><em>skor 0–100</em></div>
    <div class="metric"><span>Gain paralel</span><strong>${fmt(m.parallelGain, 1)}×</strong><em>vs satu bot</em></div>`;

  const makespan = Math.max(m.makespan, 1);
  const lanes = state.bots.map((bot) => {
    const segs = out.segments.filter((s) => s.botId === bot.id);
    const bars = segs.map((s) => {
      const left = (s.start / makespan) * 100;
      const width = Math.max(((s.end - s.start) / makespan) * 100, 1.2);
      return `<div class="seg ${s.status === "gagal" ? "failed" : "done"} type-" + s.type
        data-start="${s.start}" data-end="${s.end}"
        style="left:${left}%;width:${width}%"
        title="${esc(s.title)} · ${esc(s.botName)} · menit ${fmt(s.start)}–${fmt(s.end)}${s.status === "gagal" ? " · gagal" : ""}">${esc(s.title)}</div>`;
    }).join("");
    const sum = out.bots.find((b) => b.botId === bot.id);
    return `<div class="lane">
      <div class="lane-head"><span>${esc(bot.name)} · ${esc(bot.tier)}${bot.online ? "" : " · offline"}</span>
      <em>${sum ? sum.tasksDone + " tugas · util " + fmt(sum.utilization * 100) + "%" : ""}</em></div>
      <div class="lane-track">${bars}<div class="cursor" hidden></div></div>
    </div>`;
  }).join("");
  const unassigned = out.segments.filter((s) => s.status === "tanpa-bot");
  $("gantt").innerHTML = lanes +
    (unassigned.length
      ? `<div class="lane"><div class="lane-head"><span>Tanpa bot</span><em>${unassigned.length} tugas</em></div>
         <div class="lane-track">${unassigned.map((s) =>
           `<div class="seg" style="left:0;width:100%;background:var(--faint)" title="${esc(s.title)}">${esc(s.title)} — tidak terassign</div>`).join("")}</div></div>`
      : "") +
    `<div class="axis"><span>0 mnt</span><span>${fmt(makespan / 2)} mnt</span><span>${fmt(makespan)} mnt</span></div>`;
  $("ganttEmpty").hidden = true;

  $("bottleneck").textContent = m.bottleneck ? "paling sibuk: " + m.bottleneck : "";
  $("botSummary").innerHTML = out.bots.map((b) => `
    <div class="sum-row">
      <div class="sum-top"><strong>${esc(b.name)} · ${esc(b.tier)}</strong>
      <span>${b.tasksDone} tugas · ${fmt(b.busyMinutes)} mnt · kuota sisa ${fmt(b.quotaLeft)}${b.quotaLeft < 40 ? " (menipis)" : ""} · biaya ${fmt(b.cost)}</span></div>
      <div class="meter"><i style="width:${Math.min(b.utilization * 100, 100)}%"></i></div>
    </div>`).join("");

  $("log").innerHTML = out.events.map((ev) =>
    `<li class="${/gagal|tidak/.test(ev) ? "warn" : ""}">${esc(ev)}</li>`).join("");
}

// ==SECTION play-export==
let playing = false;
function playTimeline() {
  if (!lastResult || playing) return;
  playing = true;
  $("playBtn").textContent = "Memutar…";
  const makespan = Math.max(lastResult.metrics.makespan, 1);
  const segs = document.querySelectorAll(".seg[data-start]");
  const cursors = document.querySelectorAll(".cursor");
  cursors.forEach((c) => { c.hidden = false; });
  const t0 = performance.now();
  const DURATION = 4200;
  function frame(now) {
    const p = Math.min((now - t0) / DURATION, 1);
    const t = p * makespan;
    cursors.forEach((c) => { c.style.left = (p * 100) + "%"; });
    segs.forEach((s) => {
      const start = Number(s.dataset.start), end = Number(s.dataset.end);
      s.classList.toggle("dim", t < start || t > end);
    });
    if (p < 1) requestAnimationFrame(frame);
    else {
      playing = false;
      $("playBtn").textContent = "Putar timeline";
      cursors.forEach((c) => { c.hidden = true; });
      segs.forEach((s) => s.classList.remove("dim"));
    }
  }
  requestAnimationFrame(frame);
}

function summaryText() {
  if (!lastResult) return "";
  const m = lastResult.metrics;
  const lines = [
    "SwarmDeck — ringkasan simulasi armada coding agent",
    `Strategi: ${state.strategy} · seed ${state.seed} · kegagalan ${state.failureRate}%`,
    `Selesai: ${m.completed}/${state.tasks.length} tugas · makespan ${fmt(m.makespan)} menit`,
    `Biaya: ${fmt(m.totalCost)} · kuota terpakai ${fmt(m.quotaUsed)} · failover ${m.retries}`,
    `Efisiensi: ${fmt(m.efficiency)}/100 · gain paralel ${fmt(m.parallelGain, 1)}x · bot tersibuk ${m.bottleneck}`,
    "",
    ...lastResult.bots.map((b) =>
      `- ${b.name} (${b.tier}): ${b.tasksDone} tugas, util ${fmt(b.utilization * 100)}%, kuota sisa ${fmt(b.quotaLeft)}${b.quotaLeft < 40 ? " (menipis)" : ""}`),
  ];
  return lines.join("\n");
}

function exportResult() {
  if (!lastResult) return;
  const payload = { konfigurasi: state, hasil: lastResult };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "swarmdeck-simulasi.json";
  a.click();
  URL.revokeObjectURL(a.href);
}

async function copySummary() {
  try {
    await navigator.clipboard.writeText(summaryText());
    $("copyBtn").textContent = "Tersalin";
    setTimeout(() => { $("copyBtn").textContent = "Salin ringkasan"; }, 1600);
  } catch (e) {
    $("status").textContent = "Gagal menyalin: " + e.message;
  }
}

// ==SECTION init==
load();
renderControls();
bindControls();
document.querySelector('[data-preset="sprint"]').classList.add("active");
initWasm();
