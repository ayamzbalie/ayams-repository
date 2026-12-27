/*
"use strict";
/* OptiForge UI glue. All instances, solvers and statistics run in the
   C++ core (opti.wasm); this file only reads buffers and renders. */
const $ = (id) => document.getElementById(id);
const state = { problem: "knapsack", wasm: null, last: null };

const PROBLEMS = {
  knapsack: { nLabel: "Jumlah item", nMin: 6, nMax: 24, nDef: 16, cap: true,
    title: "Item dan isi ransel",
    explain: "Solver eksak memakai dynamic programming atas kapasitas: untuk tiap item dan tiap sisa ruang, ia menyimpan nilai terbaik yang mungkin, jadi jawabannya terbukti optimal. Greedy mengurutkan item dari rasio nilai per berat tertinggi lalu mengambil yang muat. Perhatikan item yang hanya dipilih salah satu pihak — di situlah greedy biasanya kalah." },
  tsp: { nLabel: "Jumlah kota", nMin: 5, nMax: 12, nDef: 10, cap: false,
    title: "Peta rute",
    explain: "Solver eksak memakai algoritma Held-Karp: dynamic programming atas semua subset kota, biayanya tumbuh seperti n kuadrat kali 2 pangkat n — naikkan jumlah kota dan lihat jumlah state yang diperiksa meledak. Heuristiknya nearest-neighbor lalu perbaikan 2-opt yang membalik segmen rute selama masih bisa memperpendek." },
  assign: { nLabel: "Pekerja / pekerjaan", nMin: 3, nMax: 8, nDef: 6, cap: false,
    title: "Matriks biaya",
    explain: "Solver eksak memakai branch-and-bound: cabang yang batas bawah biayanya sudah melewati solusi terbaik langsung dipangkas, jadi tidak semua permutasi perlu dicoba. Greedy membiarkan tiap pekerja mengambil pekerjaan termurah yang masih bebas secara bergiliran — pekerja awal bisa merebut pekerjaan yang jauh lebih penting bagi pekerja berikutnya." },
  sweep: { nLabel: "Jumlah item", nMin: 6, nMax: 24, nDef: 16, cap: true, trials: true,
    title: "Distribusi gap greedy",
    explain: "Satu instance bisa menipu. Sapuan ini menjalankan ratusan instance knapsack ber-seed berurutan dan mengukur gap greedy terhadap optimum di masing-masing. Batang paling kiri adalah instance di mana greedy persis optimal; ekor di kanan menunjukkan seberapa buruk kasus terburuknya." },
};

async function loadWasm() {
  const res = await fetch("opti.wasm");
  if (!res.ok) throw new Error("opti.wasm tidak termuat (" + res.status + ")");
  const { instance } = await WebAssembly.instantiate(await res.arrayBuffer(), {});
  state.wasm = instance.exports;
  $("engine-status").textContent = "Mesin C++ siap";
}
function read(ptr, count) {
  const mem = new Int32Array(state.wasm.memory.buffer);
  return Array.from(mem.slice(ptr / 4, ptr / 4 + count));
}
function stats() { return read(state.wasm.opti_stats(), 8); }
const fmt = (x) => x.toLocaleString("id-ID");
const pct = (x100) => (x100 / 100).toFixed(2).replace(".", ",") + "%";
/*function setProblem(name) {
  state.problem = name;
  const cfg = PROBLEMS[name];
  document.querySelectorAll(".tabs button").forEach((b) => {
    b.setAttribute("aria-selected", String(b.dataset.problem === name));
    b.tabIndex = b.dataset.problem === name ? 0 : -1;
  });
  $("n-label").textContent = cfg.nLabel;
  const n = $("n");
  n.min = cfg.nMin; n.max = cfg.nMax;
  if (+n.value < cfg.nMin || +n.value > cfg.nMax) n.value = cfg.nDef;
  $("n-out").textContent = n.value;
  $("cap-wrap").hidden = !cfg.cap;
  $("trials-wrap").hidden = !cfg.trials;
  $("stage-title").textContent = cfg.title;
  $("explain-body").textContent = cfg.explain;
  solve();
}
function params() {
  return {
    seed: Math.max(1, Math.min(999999, +$("seed").value || 1)),
    n: +$("n").value,
    cap: +$("cap").value,
    trials: +$("trials").value,
  };
}
function statCards(cards) {
  $("stats").innerHTML = cards.map(([cls, value, label]) =>
    `<div class="stat ${cls}"><b>${value}</b><span>${label}</span></div>`).join("");
}
function legend(items) {
  $("legend").innerHTML = items.map(([color, label]) =>
    `<span><i style="background:${color}"></i>${label}</span>`).join("");
}
/*function renderKnapsack(p) {
  const e = state.wasm;
  e.solve_knapsack(p.seed, p.n, p.cap);
  const s = stats();
  const w = read(e.opti_weights(), p.n), v = read(e.opti_values(), p.n);
  const ce = read(e.opti_chosen_exact(), p.n), cg = read(e.opti_chosen_greedy(), p.n);
  statCards([
    ["exact", fmt(s[0]), "nilai optimal (DP eksak)"],
    ["heur", fmt(s[1]), "nilai greedy rasio"],
    ["gap", pct(s[7]), "gap greedy dari optimum"],
    ["", fmt(s[4]), "sel DP yang dihitung"],
  ]);
  legend([["#2dd4bf", "dipilih eksak"], ["#fbbf24", "dipilih greedy"]]);
  const maxRatio = Math.max(...w.map((wi, i) => v[i] / wi));
  $("stage").innerHTML = `<div class="items">` + w.map((wi, i) => {
    const cls = [ce[i] ? "in-exact" : "", cg[i] ? "in-greedy" : "",
                 ce[i] && cg[i] ? "both" : ""].join(" ");
    const ratio = Math.round((v[i] / wi) / maxRatio * 100);
    return `<div class="item ${cls}"><div class="id">ITEM ${i + 1}</div>
      <div class="val">${v[i]}</div>
      <div class="meta">berat ${wi} · rasio ${(v[i] / wi).toFixed(2).replace(".", ",")}</div>
      <div class="bar"><i style="width:${ratio}%"></i></div></div>`;
  }).join("") + `</div>
    <div class="capbar" role="img" aria-label="Berat isi ransel optimal ${s[2]} dari kapasitas ${p.cap}">
      <i class="fill-exact" style="width:${Math.round(s[2] / p.cap * 100)}%"></i></div>`;
  const onlyExact = ce.map((c, i) => c && !cg[i] ? i + 1 : 0).filter(Boolean);
  $("stage-note").textContent = s[7] === 0
    ? `Greedy mencapai optimum pada seed ini. Isi ransel optimal memakai berat ${s[2]} dari kapasitas ${p.cap}; coba seed lain atau kapasitas lebih sempit untuk melihat greedy terpeleset.`
    : `Greedy kehilangan ${fmt(s[0] - s[1])} nilai. Item yang hanya diambil solver eksak: ${onlyExact.join(", ") || "-"}. Berat optimal ${s[2]}/${p.cap}, berat greedy ${s[3]}/${p.cap}.`;
  return { problem: "knapsack", ...p, exact: s[0], greedy: s[1], gapPct: s[7] / 100,
           exactWeight: s[2], greedyWeight: s[3], dpCells: s[4],
           items: w.map((wi, i) => ({ id: i + 1, weight: wi, value: v[i],
             inExact: !!ce[i], inGreedy: !!cg[i] })) };
}
/*function renderTsp(p) {
  const e = state.wasm;
  e.solve_tsp(p.seed, p.n);
  const s = stats();
  const px = read(e.opti_px(), p.n), py = read(e.opti_py(), p.n);
  const te = read(e.opti_tour_exact(), p.n), th = read(e.opti_tour_heur(), p.n);
  statCards([
    ["exact", fmt(s[0]), "jarak rute optimal (Held-Karp)"],
    ["heur", fmt(s[1]), "jarak nearest-neighbor + 2-opt"],
    ["gap", pct(s[7]), "gap heuristik dari optimum"],
    ["", fmt(s[4]), "state subset yang diperiksa"],
  ]);
  legend([["#2dd4bf", "rute optimal"], ["#fbbf24", "rute heuristik"]]);
  const X = (i) => 40 + px[i] * 6.4, Y = (i) => 30 + py[i] * 4.4;
  const path = (tour) => tour.map((c, k) => `${k ? "L" : "M"}${X(c).toFixed(1)} ${Y(c).toFixed(1)}`).join(" ") + " Z";
  $("stage").innerHTML = `<svg class="map" viewBox="0 0 720 500" role="img"
      aria-label="Peta ${p.n} kota dengan rute optimal dan rute heuristik">
    <path d="${path(th)}" fill="none" stroke="#fbbf24" stroke-width="3"
      stroke-dasharray="7 6" stroke-linejoin="round" opacity="0.85"/>
    <path d="${path(te)}" fill="none" stroke="#2dd4bf" stroke-width="3.4" stroke-linejoin="round"/>
    ${px.map((_, i) => `<circle cx="${X(i)}" cy="${Y(i)}" r="${i === 0 ? 11 : 8}"
        fill="${i === 0 ? "#fbbf24" : "#e7eef8"}" stroke="#0a1424" stroke-width="2.5"/>
      <text x="${X(i)}" y="${Y(i) - 15}" text-anchor="middle" fill="#93a7c2"
        font-size="14" font-weight="700">${i === 0 ? "depot" : i}</text>`).join("")}
  </svg>`;
  $("stage-note").textContent =
    `Rute optimal: ${te.join(" → ")} → 0. Rute heuristik: ${th.join(" → ")} → 0. ` +
    (s[7] === 0 ? "Keduanya sama panjang pada seed ini — 2-opt menutup semua celah nearest-neighbor."
                : `Heuristik lebih panjang ${fmt(s[1] - s[0])} satuan dari optimum.`);
  return { problem: "tsp", ...p, exact: s[0], heuristic: s[1], gapPct: s[7] / 100,
           statesChecked: s[4], cities: px.map((x, i) => ({ id: i, x, y: py[i] })),
           tourExact: te, tourHeuristic: th };
}
/*function renderAssign(p) {
  const e = state.wasm;
  e.solve_assign(p.seed, p.n);
  const s = stats();
  const cost = read(e.opti_cost(), p.n * p.n);
  const ae = read(e.opti_assign_exact(), p.n), ag = read(e.opti_assign_greedy(), p.n);
  statCards([
    ["exact", fmt(s[0]), "biaya optimal (branch-and-bound)"],
    ["heur", fmt(s[1]), "biaya greedy bergiliran"],
    ["gap", pct(s[7]), "gap greedy dari optimum"],
    ["", fmt(s[4]), "simpul pencarian yang dibuka"],
  ]);
  legend([["#2dd4bf", "pasangan optimal"], ["#fbbf24", "pasangan greedy"]]);
  let html = `<div class="matrix-wrap"><table class="matrix"><thead><tr><th>Pekerja \\ Tugas</th>`;
  for (let j = 0; j < p.n; ++j) html += `<th>T${j + 1}</th>`;
  html += `</tr></thead><tbody>`;
  for (let i = 0; i < p.n; ++i) {
    html += `<tr><th>P${i + 1}</th>`;
    for (let j = 0; j < p.n; ++j) {
      const cls = [ae[i] === j ? "cell-exact" : "", ag[i] === j ? "cell-greedy" : ""].join(" ");
      html += `<td class="${cls}">${cost[i * p.n + j]}</td>`;
    }
    html += `</tr>`;
  }
  $("stage").innerHTML = html + `</tbody></table></div>`;
  const pairs = (a) => a.map((j, i) => `P${i + 1}→T${j + 1}`).join(", ");
  $("stage-note").textContent =
    `Pasangan optimal: ${pairs(ae)}. Pasangan greedy: ${pairs(ag)}. ` +
    (s[7] === 0 ? "Greedy kebetulan optimal pada seed ini."
                : `Greedy membayar ${fmt(s[1] - s[0])} lebih mahal karena pilihan awal mengunci pekerja berikutnya.`);
  return { problem: "assignment", ...p, exact: s[0], greedy: s[1], gapPct: s[7] / 100,
           nodesOpened: s[4], costMatrix: cost, assignExact: ae, assignGreedy: ag };
}
/*function renderSweep(p) {
  const e = state.wasm;
  e.sweep_knapsack(p.seed, p.trials, p.n, p.cap);
  const s = stats();
  const bins = read(e.opti_bins(), 10);
  statCards([
    ["exact", pct(s[1]), "gap greedy rata-rata"],
    ["gap", pct(s[2]), "gap terburuk yang terlihat"],
    ["heur", fmt(s[3]) + " / " + fmt(s[0]), "instance greedy persis optimal"],
    ["", fmt(s[4]), "sel DP total yang dihitung"],
  ]);
  legend([["#2dd4bf", "gap kecil"], ["#fbbf24", "gap 10% ke atas"]]);
  const max = Math.max(...bins, 1);
  $("stage").innerHTML = `<div class="hist">` + bins.map((count, b) => `
    <div class="col ${b >= 5 ? "hot" : ""}">
      <b>${count}</b>
      <i style="height:${Math.max(2, Math.round(count / max * 118))}px"></i>
      <span>${b === 9 ? "18%+" : (b * 2) + "–" + (b * 2 + 2) + "%"}</span>
    </div>`).join("") + `</div>`;
  $("stage-note").textContent =
    `Dari ${fmt(s[0])} instance (${p.n} item, kapasitas ${p.cap}), greedy persis optimal ` +
    `di ${fmt(s[3])} instance (${pct(Math.round(s[3] * 10000 / s[0]))}). ` +
    `Sisanya menyebar sampai gap ${pct(s[2])} — cukup untuk terasa di sistem nyata, ` +
    `dan tidak terlihat dari satu contoh saja.`;
  return { problem: "sweep-knapsack", ...p, avgGapPct: s[1] / 100, maxGapPct: s[2] / 100,
           greedyOptimalCount: s[3], bins };
}
/*const RENDER = { knapsack: renderKnapsack, tsp: renderTsp,
                 assign: renderAssign, sweep: renderSweep };
function solve() {
  if (!state.wasm) return;
  state.last = RENDER[state.problem](params());
}
function summaryText() {
  const r = state.last;
  if (!r) return "";
  const head = `OptiForge · ${r.problem} · seed ${r.seed}`;
  if (r.problem === "sweep-knapsack")
    return `${head} · ${r.trials} instance · gap rata-rata ${r.avgGapPct}% · terburuk ${r.maxGapPct}% · greedy optimal ${r.greedyOptimalCount}/${r.trials}`;
  return `${head} · eksak ${r.exact} · heuristik ${r.greedy ?? r.heuristic} · gap ${r.gapPct}%`;
}
async function copySummary() {
  try {
    await navigator.clipboard.writeText(summaryText());
    $("action-status").textContent = "Ringkasan tersalin.";
  } catch { $("action-status").textContent = summaryText(); }
}
function downloadJson() {
  const blob = new Blob([JSON.stringify(state.last, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `optiforge-${state.problem}-seed${params().seed}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  $("action-status").textContent = "JSON diunduh.";
}
/*function bind() {
  document.querySelectorAll(".tabs button").forEach((b) =>
    b.addEventListener("click", () => setProblem(b.dataset.problem)));
  for (const id of ["n", "cap", "trials"]) {
    $(id).addEventListener("input", () => { $(id + "-out").textContent = $(id).value; solve(); });
  }
  $("seed").addEventListener("change", solve);
  $("solve").addEventListener("click", solve);
  $("random-seed").addEventListener("click", () => {
    $("seed").value = 1 + Math.floor(Math.random() * 999999);
    solve();
  });
  $("copy-summary").addEventListener("click", copySummary);
  $("download-json").addEventListener("click", downloadJson);
}
bind();
loadWasm()
  .then(() => setProblem("knapsack"))
  .catch((err) => {
    const el = $("engine-status");
    el.textContent = "Mesin C++ gagal dimuat";
    el.classList.add("bad");
    $("stage-note").textContent = String(err && err.message || err) +
      " — sajikan folder ini lewat HTTP agar WebAssembly bisa dimuat.";
  });
