// Node test for the C core through its WebAssembly build.
// Run: sh build.sh && node tests/core.test.mjs
import { readFileSync } from "node:fs";
import assert from "node:assert";

const bytes = readFileSync(new URL("../jendela.wasm", import.meta.url));
const { instance } = await WebAssembly.instantiate(bytes, {});
const ex = instance.exports;
const mem = new Uint8Array(ex.memory.buffer);
const enc = new TextEncoder();
const dec = new TextDecoder();

function call(fn, text, extra) {
  const data = enc.encode(text);
  mem.set(data, ex.in_ptr());
  const len = extra === undefined ? ex[fn](data.length) : ex[fn](data.length, extra);
  return JSON.parse(dec.decode(mem.slice(ex.out_ptr(), ex.out_ptr() + len)));
}
const render = (html, w = 800) => call("render", html, w);
const query = (sel) => call("query", sel);

let r = render(`<!doctype html><html><head><title>Halo</title>
<style>.kartu{background:#123456;color:#ffffff;padding:12px} p{font-size:18px}</style>
</head><body><h1>Judul Besar</h1><div class="kartu" id="utama">
<p>Isi <a href="https://example.com">tautan</a> dan <strong>tebal</strong>.</p>
<img src="x.png" alt="kucing"><img src="y.png"></div>
<ul><li>satu</li><li>dua</li></ul></body></html>`);

assert.equal(r.title, "Halo");
const tags = r.nodes.map((n) => n.tag);
assert.ok(tags.includes("h1") && tags.includes("ul") && tags.filter((t) => t === "li").length === 2);
const kartu = r.nodes.find((n) => n.elId === "utama");
assert.equal(kartu.bg, "#123456", "class rule background applies");
assert.equal(kartu.color, "#ffffff");
const p = r.nodes.find((n) => n.tag === "p");
assert.equal(p.fs, 18, "tag rule font-size applies");
const link = r.nodes.find((n) => n.tag === "a");
assert.equal(link.role, "link");
assert.ok(link.w > 0 && link.h > 0, "link gets a layout box");
const textNode = r.nodes.find((n) => n.tag === "#text" && n.text.includes("Isi"));
assert.ok(textNode.lines.length >= 1, "text node has painted lines");
assert.equal(r.stats.links, 1);
assert.equal(r.stats.images, 2);
assert.ok(r.warnings.some((w) => w.includes("alt")), "missing alt is flagged");
assert.ok(r.height > 100);

assert.deepEqual(query(".kartu a").matches, [link.id]);
assert.deepEqual(query("#utama > p").matches, [p.id]);
assert.equal(query("li").matches.length, 2);
assert.equal(query("[alt]").matches.length, 1);
assert.equal(query("h1, li").matches.length, 3);
assert.ok(query("..rusak").error.length > 0);

const narrow = render("<body><p>" + "kata ".repeat(60) + "</p></body>", 320);
const wide = render("<body><p>" + "kata ".repeat(60) + "</p></body>", 900);
assert.ok(narrow.height > wide.height, "narrow viewport wraps to more lines");

const broken = render("<body><div><p>tidak ditutup</body>");
assert.ok(broken.warnings.length > 0, "unclosed tags warn, not crash");
assert.ok(broken.nodes.some((n) => n.text.includes("tidak ditutup")));

console.log("core.test.mjs: semua lulus");
