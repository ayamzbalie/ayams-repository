import assert from "node:assert/strict";
import test from "node:test";
import { camel, esc, ident, kebab, pascal, pyIdent, snake } from "../dist/format.js";

test("konversi nama antar gaya", () => {
  assert.equal(pascal("toko-nusantara"), "TokoNusantara");
  assert.equal(camel("list_produk"), "listProduk");
  assert.equal(snake("listProduk"), "list_produk");
  assert.equal(kebab("API Toko Nusantara"), "api-toko-nusantara");
});

test("identifier menghindari kata kunci", () => {
  assert.equal(ident("class"), "class_");
  assert.equal(ident("listProduk"), "listProduk");
  assert.equal(pyIdent("class"), "class_");
  assert.equal(pyIdent("id"), "id");
});

test("esc mengamankan HTML", () => {
  assert.equal(esc('<a href="x">&</a>'), "&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
});
