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
/*