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
  document.querySelectorAll(".tabs button").forEach((b) =>
    b.setAttribute("aria-selected", String(b.dataset.problem === name)));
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
/*