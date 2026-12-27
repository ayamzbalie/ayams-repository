/*
// Uji inti C++ lewat WebAssembly di Node: node tests/test_core.mjs
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const bytes = readFileSync(new URL("../opti.wasm", import.meta.url));
const { instance } = await WebAssembly.instantiate(bytes, {});
const e = instance.exports;
const read = (ptr, n) =>
  Array.from(new Int32Array(e.memory.buffer).slice(ptr / 4, ptr / 4 + n));
const stats = () => read(e.opti_stats(), 8);
let passed = 0;
const ok = (name) => { passed++; console.log("ok -", name); };
/*for (let seed = 1; seed <= 60; seed++) {
  e.solve_knapsack(seed, 16, 90);
  const s = stats();
  const w = read(e.opti_weights(), 16), v = read(e.opti_values(), 16);
  const ce = read(e.opti_chosen_exact(), 16), cg = read(e.opti_chosen_greedy(), 16);
  assert.ok(s[0] >= s[1], `seed ${seed}: eksak ${s[0]} < greedy ${s[1]}`);
  const sum = (sel, arr) => sel.reduce((a, c, i) => a + (c ? arr[i] : 0), 0);
  assert.equal(sum(ce, v), s[0]);
  assert.equal(sum(cg, v), s[1]);
  assert.ok(sum(ce, w) <= 90 && sum(cg, w) <= 90, "kapasitas terlampaui");
  assert.equal(s[2], sum(ce, w));
}
ok("knapsack: eksak >= greedy, pilihan konsisten, kapasitas aman (60 seed)");

e.solve_knapsack(42, 16, 90);
const first = stats();
e.solve_knapsack(42, 16, 90);
assert.deepEqual(stats(), first);
ok("knapsack: seed sama menghasilkan hasil sama (deterministik)");
/*for (let seed = 1; seed <= 30; seed++) {
  const n = 5 + (seed % 8); // 5..12 kota
  e.solve_tsp(seed, n);
  const s = stats();
  assert.ok(s[0] <= s[1], `seed ${seed}: rute eksak lebih panjang dari heuristik`);
  for (const tour of [read(e.opti_tour_exact(), n), read(e.opti_tour_heur(), n)]) {
    assert.deepEqual([...tour].sort((a, b) => a - b),
      Array.from({ length: n }, (_, i) => i), "rute harus permutasi kota");
    assert.equal(tour[0], 0, "rute mulai di depot");
  }
}
ok("tsp: eksak <= heuristik, rute permutasi valid (30 seed)");

for (let seed = 1; seed <= 40; seed++) {
  const n = 3 + (seed % 6); // 3..8
  e.solve_assign(seed, n);
  const s = stats();
  const cost = read(e.opti_cost(), n * n);
  const total = (a) => a.reduce((sum, j, i) => sum + cost[i * n + j], 0);
  assert.ok(s[0] <= s[1], `seed ${seed}: assignment eksak lebih mahal`);
  assert.equal(total(read(e.opti_assign_exact(), n)), s[0]);
  assert.equal(total(read(e.opti_assign_greedy(), n)), s[1]);
  assert.deepEqual([...read(e.opti_assign_exact(), n)].sort((a, b) => a - b),
    Array.from({ length: n }, (_, i) => i), "tiap tugas tepat satu pekerja");
}
ok("assignment: eksak <= greedy, pasangan valid (40 seed)");
/*e.sweep_knapsack(7, 500, 16, 90);
{
  const s = stats();
  const bins = read(e.opti_bins(), 10);
  assert.equal(bins.reduce((a, b) => a + b, 0), 500, "histogram harus menjumlah ke trials");
  assert.equal(s[0], 500);
  assert.ok(s[1] >= 0 && s[1] <= s[2], "rata-rata gap di antara 0 dan maksimum");
  assert.ok(s[3] <= bins[0], "instance gap-nol masuk bin pertama");
}
ok("sweep: histogram konsisten dengan statistik ringkasan");

console.log(`\n${passed} kelompok uji lulus.`);
