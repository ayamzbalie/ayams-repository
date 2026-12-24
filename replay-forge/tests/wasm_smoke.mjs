//
// Smoke test: node tests/wasm_smoke.mjs
import { readFileSync } from "node:fs";
import assert from "node:assert";

const bytes = readFileSync(new URL("../replay.wasm", import.meta.url));
const { instance } = await WebAssembly.instantiate(bytes, {});
const e = instance.exports;

for (const name of ["rf_version", "rf_run_search", "rf_load_seed", "rf_run_shrink",
                    "rf_get_trace_len", "rf_get_trace_field", "rf_run_choices"]) {
  assert.equal(typeof e[name], "function", `ekspor ${name} ada`);
}
assert.equal(e.rf_version(), 100);
//
const fails = e.rf_run_search(0, 3, 1, 2000);
assert.ok(fails > 0, "pencarian menemukan kegagalan");
const seed = e.rf_search_first_fail_seed();
assert.equal(e.rf_load_seed(0, 3, seed), 1, "seed gagal melanggar invariant");
const before = e.rf_get_choices_len();
const after = e.rf_run_shrink(0, 3);
assert.ok(after <= before, "shrink tidak memanjangkan trace");
assert.notEqual(e.rf_final_x() + e.rf_final_y(), e.rf_final_z(),
  "state akhir hasil shrink tetap melanggar");

// Token: pilihan hasil shrink diimpor ulang harus mereproduksi kegagalan.
const choices = Array.from({ length: after }, (_, i) => e.rf_get_choice(i));
choices.forEach((c, i) => e.rf_set_choice(i, c));
assert.equal(e.rf_run_choices(0, 3, choices.length), 1,
  "impor pilihan mereproduksi kegagalan yang sama");
console.log(`smoke test lulus: ${fails} kegagalan, seed ${seed}, shrink ${before} -> ${after}`);
