// Setiap berkas contoh harus bisa dibedah inti C tanpa error,
// dan menghasilkan struktur yang masuk akal pada dua lebar viewport.
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert";

const bytes = readFileSync(new URL("../jendela.wasm", import.meta.url));
const { instance } = await WebAssembly.instantiate(bytes, {});
const ex = instance.exports;
const enc = new TextEncoder();
const dec = new TextDecoder();

function render(html, w) {
  const data = enc.encode(html);
  new Uint8Array(ex.memory.buffer).set(data, ex.in_ptr());
  const len = ex.render(data.length, w);
  const mem = new Uint8Array(ex.memory.buffer);
  return JSON.parse(dec.decode(mem.slice(ex.out_ptr(), ex.out_ptr() + len)));
}

const files = readdirSync(new URL("../examples/", import.meta.url))
  .filter((f) => f.endsWith(".html"));
assert.ok(files.length >= 3, "minimal tiga contoh");

for (const file of files) {
  const html = readFileSync(new URL("../examples/" + file, import.meta.url), "utf8");
  for (const w of [360, 880]) {
    const r = render(html, w);
    assert.ok(r.title.length > 0, file + " punya judul");
    assert.ok(r.stats.nodes > 15, file + " punya struktur");
    assert.ok(r.stats.words > 20, file + " punya isi");
    assert.ok(r.height > 200, file + " ter-layout");
    const visible = r.nodes.filter((n) => n.display !== 2 && n.w > 0);
    for (const n of visible) {
      assert.ok(n.x >= -1 && n.x + n.w <= w + 1,
        `${file} @${w}: <${n.tag}> keluar viewport (${n.x}+${n.w} > ${w})`);
    }
  }
  console.log(file, "ok");
}
console.log("examples.test.mjs: semua lulus");
