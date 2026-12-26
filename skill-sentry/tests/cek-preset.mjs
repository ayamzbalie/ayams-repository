// Periksa preset contoh: lengkap, domain fiktif, tanpa pola kredensial nyata.
// Jalankan: node tests/cek-preset.mjs
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

globalThis.window = {};
const kode = await readFile(new URL("../assets/presets.js", import.meta.url), "utf8");
eval(kode);
const preset = globalThis.window.SKILL_SENTRY_PRESETS;

for (const kunci of ["aman", "waspada", "berbahaya"]) {
  assert.ok(preset[kunci], "preset hilang: " + kunci);
  assert.ok(preset[kunci].isi.length > 50, "preset terlalu pendek: " + kunci);
  const url = preset[kunci].isi.match(/https?:\/\/[^\s)]+/g) || [];
  for (const u of url) {
    assert.ok(
      u.includes("example.invalid") || u.includes("bit.ly/contoh"),
      "domain preset harus fiktif: " + u,
    );
  }
  assert.ok(!/(ghp_|sk-[A-Za-z0-9]{20}|AKIA[0-9A-Z]{16})/.test(preset[kunci].isi),
    "preset mengandung pola kredensial nyata: " + kunci);
}
console.log("cek-preset: semua lulus");
