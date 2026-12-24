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