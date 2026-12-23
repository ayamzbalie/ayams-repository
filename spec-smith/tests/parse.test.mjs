import assert from "node:assert/strict";
import test from "node:test";
import { exampleText } from "../dist/examples.js";
import { fallbackOperationId, parseSpec, specStats, successSchema } from "../dist/parse.js";

test("contoh toko terparse lengkap", () => {
  const { spec, errors } = parseSpec(exampleText("toko"));
  assert.deepEqual(errors, []);
  assert.equal(spec.title, "API Toko Nusantara");
  assert.equal(spec.operations.length, 7);
  assert.equal(Object.keys(spec.schemas).length, 8);
  assert.deepEqual(spec.servers, ["https://api.toko-nusantara.id/v2"]);
});

test("parameter path bersama ikut ke semua operasi", () => {
  const { spec } = parseSpec(exampleText("toko"));
  const detail = spec.operations.filter((op) => op.path === "/produk/{produkId}");
  assert.equal(detail.length, 3);
  for (const op of detail) {
    assert.ok(op.parameters.some((p) => p.name === "produkId" && p.required));
  }
});

test("operationId kosong ditebak dari method dan path", () => {
  assert.equal(fallbackOperationId("get", "/pesanan"), "getPesanan");
  assert.equal(fallbackOperationId("get", "/produk/{produkId}"), "getProdukByProdukId");
  const { spec } = parseSpec(exampleText("toko"));
  const daftar = spec.operations.find((op) => op.method === "GET" && op.path === "/pesanan");
  assert.equal(daftar.hasOperationId, false);
  assert.equal(daftar.id, "getPesanan");
});

test("JSON rusak menghasilkan galat, bukan crash", () => {
  const { spec, errors } = parseSpec("{ bukan json");
  assert.equal(spec, undefined);
  assert.match(errors[0], /JSON tidak valid/);
});

test("dokumen tanpa paths ditolak", () => {
  const { errors } = parseSpec(JSON.stringify({ openapi: "3.1.0", info: { title: "X", version: "1" } }));
  assert.ok(errors.some((e) => e.includes("paths")));
});

test("statistik dan schema sukses", () => {
  const { spec } = parseSpec(exampleText("toko"));
  const stats = specStats(spec);
  assert.equal(stats.paths, 3);
  assert.equal(stats.methods.GET, 3);
  const buat = spec.operations.find((op) => op.id === "buatProduk");
  assert.equal(successSchema(buat).$ref, "#/components/schemas/Produk");
});
