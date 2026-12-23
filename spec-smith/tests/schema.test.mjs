import assert from "node:assert/strict";
import test from "node:test";
import { exampleText } from "../dist/examples.js";
import { parseSpec } from "../dist/parse.js";
import { flattenFields, pyType, referencedSchemas, schemaLabel, tsType } from "../dist/schema.js";

const { spec } = parseSpec(exampleText("toko"));

test("tipe TypeScript dari schema", () => {
  assert.equal(tsType(spec, { $ref: "#/components/schemas/Produk" }), "Produk");
  assert.equal(tsType(spec, { type: "array", items: { type: "string" } }), "string[]");
  assert.equal(tsType(spec, { type: ["number", "null"] }), "number | null");
  assert.equal(
    tsType(spec, { type: "string", enum: ["a", "b"] }),
    '"a" | "b"',
  );
  assert.equal(
    tsType(spec, { type: "object", additionalProperties: { type: "string" } }),
    "Record<string, string>",
  );
});

test("tipe Python dari schema", () => {
  assert.equal(pyType(spec, { type: "integer" }), "int");
  assert.equal(pyType(spec, { type: "array", items: { type: "string" } }), "list[str]");
  assert.equal(pyType(spec, { type: ["string", "null"] }), "Optional[str]");
  assert.equal(pyType(spec, { $ref: "#/components/schemas/Alamat" }), "Alamat");
});

test("label schema ringkas", () => {
  assert.equal(schemaLabel({ type: "string", format: "uuid" }), "string<uuid>");
  assert.equal(schemaLabel({ type: "array", items: { $ref: "#/components/schemas/Produk" } }), "Produk[]");
  assert.equal(schemaLabel(undefined), "—");
});

test("flatten field mengikuti ref bersarang", () => {
  const fields = flattenFields(spec, { $ref: "#/components/schemas/PesananBaru" });
  const names = fields.map((f) => f.name);
  assert.ok(names.includes("items"));
  assert.ok(names.includes("alamat"));
  assert.ok(names.includes("kota"));
  assert.ok(fields.find((f) => f.name === "items").required);
});

test("referencedSchemas mengumpulkan ref", () => {
  const refs = referencedSchemas(spec.schemas.HalamanProduk);
  assert.ok(refs.has("Produk"));
});
