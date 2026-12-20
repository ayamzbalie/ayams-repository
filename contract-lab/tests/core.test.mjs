import { createRequire } from "node:module";
import assert from "node:assert";
const require = createRequire(import.meta.url);
const core = require("../js/core.js");

// RNG deterministic
const a = core.mulberry32(42), b = core.mulberry32(42);
assert.equal(a(), b());

// correct sort contract holds
let r = core.runContract({ fnBody: "return [...input].sort((x,y)=>x-y);", requires: "true",
  ensures: "output.every((v,i)=>i===0||output[i-1]<=v)", generator: "intArray", runs: 300, seed: 7 });
assert.equal(r.ok, true); assert.equal(r.tested, 300);

// buggy dedupe found + shrunk small
r = core.runContract({ fnBody: "return [...new Set(input)].filter(v=>v!==0);", requires: "true",
  ensures: "[...new Set(input)].every(v=>output.includes(v))", generator: "intArray", runs: 500, seed: 42 });
assert.equal(r.ok, false);
assert.ok(r.counterexample.includes(0));
assert.ok(r.counterexample.length <= 2, "shrunk: " + JSON.stringify(r.counterexample));

// requires skips empty arrays
r = core.runContract({ fnBody: "return Math.max(...input);", requires: "input.length>0",
  ensures: "input.includes(output)", generator: "intArray", runs: 200, seed: 3 });
assert.equal(r.ok, true); assert.ok(r.skipped > 0);

// shrink candidates shrink numbers toward zero
assert.ok(core.shrinkCandidates([8]).some(c => c[0] === 4));
console.log("all core tests passed");
