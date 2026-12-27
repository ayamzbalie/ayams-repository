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
/*