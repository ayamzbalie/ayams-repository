// Smoke test halaman: node tests/page_smoke.mjs
// Memastikan tidak ada sisa penanda yang menutup section sebagai komentar,
// dan semua id yang dipakai app.js benar-benar ada di index.html.
import { readFileSync } from "node:fs";
import assert from "node:assert";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const js = readFileSync(new URL("../assets/app.js", import.meta.url), "utf8");

assert.ok(!html.includes("<!--"), "tidak ada komentar HTML sisa di halaman");
for (const section of ["kontrol-judul", "replay-judul", "shrink-judul", "cara-judul"]) {
  assert.ok(html.includes(`aria-labelledby="${section}"`), `section ${section} tampil`);
}
const ids = new Set([...js.matchAll(/\$\("([a-z-]+)"\)/g)].map((m) => m[1]));
for (const id of ids) {
  assert.ok(html.includes(`id="${id}"`), `id #${id} yang dipakai app.js ada di HTML`);
}
console.log(`smoke test halaman lulus: ${ids.size} id terhubung, 4 section tampil`);
