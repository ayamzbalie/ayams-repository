import assert from "node:assert/strict";
import test from "node:test";
import { exampleText } from "../dist/examples.js";
import { lintSpec } from "../dist/lint.js";
import { parseSpec } from "../dist/parse.js";
import { generateReport } from "../dist/report.js";

test("lint memberi skor dan temuan yang masuk akal", () => {
  const { spec } = parseSpec(exampleText("toko"));
  const report = lintSpec(spec);
  assert.ok(report.score >= 60 && report.score <= 100);
  assert.ok(report.issues.some((i) => i.rule === "operation-id"));
  assert.equal(report.checks.length, 9);
});

test("spec kurus skornya lebih rendah", () => {
  const toko = lintSpec(parseSpec(exampleText("toko")).spec);
  const cuaca = lintSpec(parseSpec(exampleText("cuaca")).spec);
  assert.ok(cuaca.score < toko.score);
  assert.ok(cuaca.issues.some((i) => i.rule === "error-response"));
});

test("laporan markdown memuat operasi dan skor", () => {
  const { spec } = parseSpec(exampleText("toko"));
  const md = generateReport(spec);
  assert.match(md, /# Laporan SpecSmith — API Toko Nusantara/);
  assert.match(md, /\| GET \| `\/produk` \|/);
  assert.match(md, /Skor kualitas:/);
});
