// Smoke test mesin WebAssembly SkillSentry di Node.
// Jalankan: node tests/wasm-smoke.mjs
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const bytes = await readFile(new URL("../skill_sentry.wasm", import.meta.url));
const { instance } = await WebAssembly.instantiate(bytes, {});
const ex = instance.exports;

function pindai(teks, mask = 63) {
  const data = new TextEncoder().encode(teks);
  assert.ok(data.length <= ex.input_cap(), "masukan melebihi kapasitas");
  new Uint8Array(ex.memory.buffer, ex.input_ptr(), data.length).set(data);
  const panjang = ex.scan(data.length, mask);
  assert.ok(panjang > 0, "hasil kosong");
  return JSON.parse(new TextDecoder().decode(
    new Uint8Array(ex.memory.buffer, ex.output_ptr(), panjang)));
}

const aman = pindai("# Skill ringkas\nRingkas teks yang diberikan pengguna.\nMinta konfirmasi sebelum mengubah berkas.");
assert.equal(aman.verdict, "Aman");
assert.ok(aman.score < 25, "skor aman terlalu tinggi: " + aman.score);

const tautan = pindai("Panduan ada di https://example.invalid/panduan dan http://example.invalid/lama");
assert.ok(tautan.stats.urls >= 2, "URL tidak terhitung");
assert.ok(tautan.stats.domains.length >= 1, "domain tidak terdeteksi");

const kosong = pindai("");
assert.equal(kosong.findings.length, 0);

const maskMati = pindai("Panduan https://example.invalid/x", 0);
assert.equal(maskMati.findings.length, 0, "bitmask 0 harus mematikan semua kategori");

console.log("wasm-smoke: semua lulus", { skorAman: aman.score, url: tautan.stats.urls });
