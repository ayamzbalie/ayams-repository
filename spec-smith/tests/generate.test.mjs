import assert from "node:assert/strict";
import test from "node:test";
import { exampleText } from "../dist/examples.js";
import { buildRequestUrl, generateCurl, generateFetch } from "../dist/generate-curl.js";
import { generatePython } from "../dist/generate-py.js";
import { generateTypeScript } from "../dist/generate-ts.js";
import { exampleFromSchema, mockResponse } from "../dist/mock.js";
import { parseSpec } from "../dist/parse.js";

const { spec } = parseSpec(exampleText("toko"));

test("SDK TypeScript punya interface dan method bertipe", () => {
  const code = generateTypeScript(spec);
  assert.match(code, /export interface Produk \{/);
  assert.match(code, /harga: number;/);
  assert.match(code, /rating\?: number \| null;/);
  assert.match(code, /class TokoNusantaraClient/);
  assert.match(code, /async listProduk\(params: ListProdukParams = \{\}\): Promise<HalamanProduk>/);
  assert.match(code, /async buatPesanan\(params: BuatPesananParams, body: PesananBaru\): Promise<Pesanan>/);
  assert.match(code, /class ApiError extends Error/);
});

test("SDK Python hanya pustaka standar", () => {
  const code = generatePython(spec);
  assert.match(code, /class Produk\(TypedDict, total=False\):/);
  assert.match(code, /id: Required\[str\]/);
  assert.match(code, /def list_produk\(self/);
  assert.match(code, /urllib\.request/);
  assert.doesNotMatch(code, /import requests/);
});

test("cURL dan fetch memakai URL contoh", () => {
  const op = spec.operations.find((o) => o.id === "buatPesanan");
  const curl = generateCurl(spec, op);
  assert.match(curl, /curl -X POST 'https:\/\/api\.toko-nusantara\.id\/v2\/pesanan'/);
  assert.match(curl, /Authorization: Bearer \$API_TOKEN/);
  assert.match(curl, /Idempotency-Key/);
  const fetchCode = generateFetch(spec, op);
  assert.match(fetchCode, /await fetch/);
  assert.equal(
    buildRequestUrl(spec, spec.operations.find((o) => o.id === "ambilProduk")),
    "https://api.toko-nusantara.id/v2/produk/9b2f4c1a-7d3e-4a5b-8c6d-1e2f3a4b5c6d",
  );
});

test("mock response mengikuti schema dan deterministik", () => {
  const a = mockResponse(spec, { $ref: "#/components/schemas/Produk" });
  const b = mockResponse(spec, { $ref: "#/components/schemas/Produk" });
  assert.equal(a, b);
  const data = JSON.parse(a);
  assert.equal(data.nama, "Kopi Gayo 200g");
  assert.equal(data.kategori, "kopi");
  assert.ok(Array.isArray(data.foto));
  const pesanan = exampleFromSchema(spec, { $ref: "#/components/schemas/PesananBaru" });
  assert.equal(pesanan.alamat.kota, "Semarang");
  assert.equal(pesanan.alamat.kodePos, "50275");
});
