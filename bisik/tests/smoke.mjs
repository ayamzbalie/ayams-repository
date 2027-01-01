// Uji asap mesin WebAssembly dari Node: sintesis, analisis, contoh, cocok.
// Jalankan dari folder bisik/: node tests/smoke.mjs
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const bytes = await readFile(new URL("../assets/bisik.wasm", import.meta.url));
const { instance } = await WebAssembly.instantiate(bytes, {});
const ex = instance.exports;

function readJson(length) {
  const ptr = ex.bisik_output_ptr();
  const view = new Uint8Array(ex.memory.buffer, ptr, length);
  return JSON.parse(new TextDecoder().decode(view.slice()));
}

for (let kind = 0; kind < 3; kind++) {
  const len = ex.bisik_synth(kind, 5);
  assert.ok(len > 8000, `kata ${kind} terlalu pendek`);
  const report = readJson(ex.bisik_analyze(len, 4));
  assert.ok(report.segments.length >= 1, `kata ${kind} tanpa segmen`);
  assert.equal(report.mel[0].length, 24);
  assert.ok(Math.abs(report.quant.sizeMiB - 33.4) < 0.2);
  assert.ok(ex.bisik_enroll(kind) > 0);
}

// Varian "buka" dengan seed lain harus tetap dikenali sebagai buka.
const probeLen = ex.bisik_synth(1, 12);
readJson(ex.bisik_analyze(probeLen, 4));
const match = readJson(ex.bisik_match());
assert.equal(match.best, 1, `jarak ${match.distances}`);
console.log("smoke ok: 3 kata, segmen, mel 24 pita, INT4 33,4 MiB, DTW tepat");
