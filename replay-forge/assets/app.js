/*
"use strict";
/* Antarmuka ReplayForge. Seluruh simulasi, pencarian seed, invariant,
   dan shrinking dihitung inti C (replay.wasm); berkas ini hanya
   meneruskan masukan dan menggambar hasilnya. */
const $ = (id) => document.getElementById(id);
const ACTOR_COLORS = ["#2dd4bf", "#ffc93c", "#fb7185", "#93c5fd", "#c4b5fd", "#86efac"];
const SCENARIOS = [
  {
    name: "Transfer saldo",
    ops: ["baca saldo A", "baca saldo B", "tulis A = bacaan − 30", "tulis B = bacaan + 30"],
    fields: [
      { label: "Saldo A", max: 160, unit: "" },
      { label: "Saldo B", max: 220, unit: "" },
      { label: "Total wajib", max: 220, unit: "" },
    ],
    verdict: (x, y, z) => x + y === z
      ? `Invariant utuh: total saldo ${x + y}.`
      : `Invariant dilanggar: total saldo ${x + y}, seharusnya ${z}. Selisih ${Math.abs(x + y - z)} hilang atau tercipta dari race.`,
  },
  {
    name: "Stok inventori",
    ops: ["baca stok", "cek stok > 0", "tulis stok = bacaan − 1", "catat terjual +1"],
    fields: [
      { label: "Stok tersisa", max: 6, unit: "" },
      { label: "Terjual", max: 7, unit: "" },
      { label: "Stok awal", max: 6, unit: "" },
    ],
    verdict: (x, y, z) => y <= z && x + y === z
      ? `Invariant utuh: terjual ${y} dari stok ${z}.`
      : `Invariant dilanggar: terjual ${y} padahal stok awal ${z}, sisa tercatat ${x}.`,
  },
  {
    name: "Counter bersama",
    ops: ["baca counter", "tambah 1 di register", "tulis counter", "tandai selesai"],
    fields: [
      { label: "Nilai counter", max: 7, unit: "" },
      { label: "Aktor selesai", max: 7, unit: "" },
      { label: "Target akhir", max: 7, unit: "" },
    ],
    verdict: (x, y, z) => x === z
      ? `Invariant utuh: counter mencapai ${z}.`
      : `Invariant dilanggar: ${z} aktor menaikkan counter, hasil akhir hanya ${x}. Kenaikan hilang tertimpa.`,
  },
];

let core = null;          // ekspor WebAssembly
let scenario = 0;
let actors = 3;
let trace = [];           // [{actor, op, value, x, y, z}]
let keySteps = 0;         // langkah pilihan eksplisit (sisanya penuntasan)
let cursor = 0;           // posisi scrubber: 0 = sebelum langkah pertama
let playTimer = null;
let currentSeed = null;
let shrunk = false;

async function loadCore() {
  const response = await fetch("replay.wasm");
  if (!response.ok) throw new Error("replay.wasm tidak termuat");
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer(), {});
  return instance.exports;
}
function fmt(n) { return n.toLocaleString("id-ID"); }
/*function readControls() {
  actors = Number($("actors").value);
  $("actors-out").textContent = String(actors);
  return {
    seed: Math.max(0, Math.floor(Number($("seed").value) || 0)),
    runs: Number($("runs").value),
  };
}
document.querySelectorAll(".scenario").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".scenario").forEach((b) => {
      b.classList.toggle("is-active", b === btn);
      b.setAttribute("aria-checked", b === btn ? "true" : "false");
    });
    scenario = Number(btn.dataset.scenario);
    runSearch();
  });
});
$("actors").addEventListener("input", readControls);
$("search").addEventListener("click", runSearch);
/*function runSearch() {
  if (!core) return;
  const { seed, runs } = readControls();
  const started = performance.now();
  const fails = core.rf_run_search(scenario, actors, seed, runs);
  const firstSeed = core.rf_search_first_fail_seed();
  const elapsed = Math.max(1, Math.round(performance.now() - started));
  $("stats").hidden = false;
  $("stat-runs").textContent = fmt(runs);
  $("stat-fails").textContent = fmt(fails);
  $("stat-rate").textContent = (100 * fails / runs).toFixed(1).replace(".", ",") + "%";
  $("stat-seed").textContent = firstSeed >= 0 ? fmt(firstSeed) : "—";
  shrunk = false;
  $("shrink-result").textContent = "Belum diperkecil.";
  if (firstSeed >= 0) {
    currentSeed = firstSeed;
    const violated = core.rf_load_seed(scenario, actors, firstSeed);
    keySteps = core.rf_get_choices_len();
    collectTrace();
    $("status").textContent =
      `${fmt(runs)} jadwal disapu dalam ${elapsed} ms oleh inti C. ` +
      `Seed ${fmt(firstSeed)} adalah kegagalan pertama` + (violated ? " dan dimuat di bawah." : ".");
    $("replay-hint").textContent =
      `Menampilkan seed ${fmt(firstSeed)} pada skenario ${SCENARIOS[scenario].name} dengan ${actors} aktor. ` +
      "Geser scrubber atau tekan putar untuk melihat state berubah langkah demi langkah.";
  } else {
    currentSeed = null;
    trace = []; keySteps = 0; cursor = 0;
    renderReplay();
    $("status").textContent =
      `Tidak ada kegagalan dalam ${fmt(runs)} jadwal. Coba tambah aktor atau geser seed awal.`;
  }
  updateToken();
}
function collectTrace() {
  trace = [];
  const len = core.rf_get_trace_len();
  for (let i = 0; i < len; i++) {
    trace.push({
      actor: core.rf_get_trace_field(i, 0),
      op: core.rf_get_trace_field(i, 1),
      value: core.rf_get_trace_field(i, 2),
      x: core.rf_get_trace_field(i, 3),
      y: core.rf_get_trace_field(i, 4),
      z: core.rf_get_trace_field(i, 5),
    });
  }
  cursor = trace.length;
  renderReplay();
}
/*function renderTrace() {
  const list = $("trace");
  list.innerHTML = "";
  const meta = SCENARIOS[scenario];
  trace.forEach((step, i) => {
    const li = document.createElement("li");
    li.className = "trace-step" + (i < cursor ? " is-done" : "") +
      (i === cursor - 1 ? " is-current" : "") + (i >= keySteps ? " is-completion" : "");
    const dot = document.createElement("span");
    dot.className = "actor-dot";
    dot.style.background = ACTOR_COLORS[step.actor % ACTOR_COLORS.length];
    const text = document.createElement("span");
    text.className = "trace-text";
    text.textContent = `Aktor ${step.actor + 1} · ${meta.ops[step.op]} → ${step.value}`;
    const badge = document.createElement("span");
    badge.className = "trace-badge";
    badge.textContent = i >= keySteps ? "penuntasan" : "kunci";
    li.append(dot, text, badge);
    li.addEventListener("click", () => { stopPlay(); cursor = i + 1; renderReplay(); });
    list.appendChild(li);
  });
  if (!trace.length) {
    const li = document.createElement("li");
    li.className = "trace-empty";
    li.textContent = "Belum ada trace. Sapu seed untuk menemukan kegagalan.";
    list.appendChild(li);
  }
}
/*function initialState() {
  if (scenario === 0) return { x: 100, y: 100, z: 200 };
  if (scenario === 1) return { x: 5, y: 0, z: 5 };
  return { x: 0, y: 0, z: actors };
}
function renderState() {
  const meta = SCENARIOS[scenario];
  const state = cursor === 0 ? initialState() : trace[cursor - 1];
  const box = $("state-bars");
  box.innerHTML = "";
  [state.x, state.y, state.z].forEach((value, i) => {
    const row = document.createElement("div");
    row.className = "bar-row";
    const label = document.createElement("span");
    label.className = "bar-label";
    label.textContent = meta.fields[i].label;
    const track = document.createElement("div");
    track.className = "bar-track";
    const fill = document.createElement("div");
    fill.className = "bar-fill" + (i === 2 ? " is-target" : "");
    fill.style.width = Math.max(0, Math.min(100, 100 * value / meta.fields[i].max)) + "%";
    track.appendChild(fill);
    const num = document.createElement("strong");
    num.className = "bar-num";
    num.textContent = String(value);
    row.append(label, track, num);
    box.appendChild(row);
  });
  const atEnd = cursor >= trace.length && trace.length > 0;
  const verdict = $("verdict");
  if (!trace.length) verdict.textContent = "–";
  else if (atEnd) verdict.textContent = meta.verdict(state.x, state.y, state.z);
  else verdict.textContent = `Langkah ${cursor} dari ${trace.length}. Invariant dinilai di akhir jadwal.`;
  verdict.classList.toggle("is-bad", atEnd && /dilangg/.test(verdict.textContent));
  verdict.classList.toggle("is-good", atEnd && /utuh/.test(verdict.textContent));
  $("step-count").textContent = `${cursor} / ${trace.length}`;
  const scrubber = $("scrubber");
  scrubber.max = String(trace.length);
  scrubber.value = String(cursor);
  scrubber.setAttribute("aria-valuetext", `Langkah ${cursor} dari ${trace.length}`);
}
function renderReplay() { renderTrace(); renderState(); }
function stopPlay() {
  if (playTimer) { clearInterval(playTimer); playTimer = null; }
  $("play").querySelector("span").textContent = "Putar";
}
$("scrubber").addEventListener("input", (e) => { stopPlay(); cursor = Number(e.target.value); renderReplay(); });
$("prev").addEventListener("click", () => { stopPlay(); cursor = Math.max(0, cursor - 1); renderReplay(); });
$("next").addEventListener("click", () => { stopPlay(); cursor = Math.min(trace.length, cursor + 1); renderReplay(); });
$("play").addEventListener("click", () => {
  if (playTimer) { stopPlay(); return; }
  if (cursor >= trace.length) cursor = 0;
  $("play").querySelector("span").textContent = "Jeda";
  playTimer = setInterval(() => {
    cursor += 1;
    renderReplay();
    if (cursor >= trace.length) stopPlay();
  }, 650);
});
/*$("shrink").addEventListener("click", () => {
  if (!core || !trace.length) return;
  stopPlay();
  const before = core.rf_get_choices_len();
  const after = core.rf_run_shrink(scenario, actors);
  const attempts = core.rf_shrink_attempt_count();
  keySteps = after;
  shrunk = true;
  collectTrace();
  $("shrink-result").textContent =
    `Interleaving kunci diperkecil dari ${before} menjadi ${after} langkah ` +
    `(${fmt(attempts)} kandidat diuji inti C). Langkah sisanya adalah penuntasan sekuensial ` +
    `yang tidak menciptakan race baru, jadi ${after} langkah kunci itulah penyebabnya.`;
  updateToken();
});
/*function currentChoices() {
  const choices = [];
  for (let i = 0; i < core.rf_get_choices_len(); i++) choices.push(core.rf_get_choice(i));
  return choices;
}
function updateToken() {
  if (!core || !trace.length) { $("token").value = ""; return; }
  $("token").value = `RF1.${scenario}.${actors}.${currentChoices().join("")}`;
}
$("copy-token").addEventListener("click", async () => {
  const token = $("token").value.trim();
  if (!token) return;
  try {
    await navigator.clipboard.writeText(token);
    $("token-status").textContent = "Token tersalin. Tempel di kolom yang sama untuk mengimpornya kembali.";
  } catch {
    $("token").select();
    $("token-status").textContent = "Salin manual token yang terpilih.";
  }
});
$("import-token").addEventListener("click", () => {
  const raw = $("token").value.trim();
  const match = /^RF1\.([0-2])\.([2-6])\.([0-5]+)$/.exec(raw);
  if (!match) {
    $("token-status").textContent = "Format token tidak dikenal. Contoh yang sah: RF1.0.3.210120…";
    return;
  }
  scenario = Number(match[1]);
  actors = Number(match[2]);
  $("actors").value = String(actors);
  document.querySelectorAll(".scenario").forEach((b) => {
    const active = Number(b.dataset.scenario) === scenario;
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-checked", active ? "true" : "false");
  });
  const choices = [...match[3]].map(Number).filter((c) => c < actors);
  choices.forEach((c, i) => core.rf_set_choice(i, c));
  const violated = core.rf_run_choices(scenario, actors, choices.length);
  keySteps = choices.length;
  currentSeed = null;
  shrunk = false;
  collectTrace();
  $("token-status").textContent = violated
    ? "Token diimpor dan kegagalan yang sama berhasil direproduksi."
    : "Token diimpor; jadwal ini ternyata tidak melanggar invariant.";
  $("replay-hint").textContent = `Menampilkan jadwal dari token pada skenario ${SCENARIOS[scenario].name} dengan ${actors} aktor.`;
});
/*document.addEventListener("keydown", (e) => {
  if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if (e.key === "ArrowLeft") { stopPlay(); cursor = Math.max(0, cursor - 1); renderReplay(); }
  if (e.key === "ArrowRight") { stopPlay(); cursor = Math.min(trace.length, cursor + 1); renderReplay(); }
  if (e.key === " ") { e.preventDefault(); $("play").click(); }
});
/*(async function init() {
  try {
    core = await loadCore();
    readControls();
    runSearch();
  } catch (err) {
    $("status").textContent = "Inti WebAssembly gagal dimuat. Muat ulang halaman untuk mencoba lagi.";
  }
})();
