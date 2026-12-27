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
/*