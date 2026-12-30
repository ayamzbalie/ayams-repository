# Jendela

Mesin browser mini yang berjalan di perambanmu. Tulis atau seret berkas
HTML, lalu lihat bagaimana halaman itu dibaca tahap demi tahap: tokenisasi,
pohon DOM, cascade CSS, kotak layout tiap elemen, sampai gambar akhirnya
di kanvas. Semua perhitungan dilakukan inti C yang dikompilasi ke
WebAssembly; JavaScript hanya mengurus antarmuka dan menggambar kotak
yang dihitung inti.

**Buka:** https://ayamzbalie.github.io/ayams-repository/jendela/

## Yang bisa dilakukan

- Tiga contoh halaman siap bedah: kedai kopi, artikel, formulir dan tabel.
- Sunting HTML langsung, atau seret berkas `.html` ke panggung.
- Atur lebar viewport 320–1024 px; layout dihitung ulang tiap digeser,
  seperti mengecilkan jendela peramban sungguhan.
- Arahkan kursor untuk membaca koordinat dan ukuran elemen; klik simpul
  DOM untuk menyorot kotaknya, dan sebaliknya.
- Laci pemeriksaan berisi pohon DOM, tabel kotak layout, teks terbaca,
  daftar tautan dan gambar, query selector, serta temuan aksesibilitas
  dan pohon perannya.
- Ekspor hasil bedah sebagai JSON, laporan Markdown, atau tangkapan PNG.
- Tautan berbagi membawa HTML di fragmen URL; suntingan tersimpan di
  peramban dan kembali saat halaman dibuka lagi.
- Pintasan keyboard: `E` sunting, `Q` query, `O` garis kotak,
  `1`–`3` pindah contoh.

## Mesinnya

Inti ditulis dalam C tanpa libc (`src/`), dikompilasi dengan clang ke
`jendela.wasm` (sekitar 60 KB, tanpa impor). Tahapnya meniru peramban
sungguhan dalam skala kecil:

1. **Tokenisasi** — tag, atribut, teks, komentar, dan isi mentah
   `<style>`/`<script>` dibaca; tag yang tidak ditutup ditoleransi dan
   dilaporkan sebagai peringatan.
2. **DOM** — pohon simpul dengan atribut id, class, href, src, alt, type.
3. **Gaya** — aturan `tag`, `.kelas`, `#id` dari `<style>` plus atribut
   `style`, diurutkan menurut spesifisitas, di atas gaya bawaan elemen.
4. **Layout** — blok menumpuk vertikal, inline mengalir dan membungkus
   per kata, inline-block menjadi kotak atomik.
5. **Laporan** — JSON berisi kotak tiap elemen dan baris teks hasil
   pemenggalan; antarmuka menggambarnya ke kanvas.

Batasan yang dinyatakan terang: maksimal 640 simpul dan 64 KB HTML,
CSS yang didukung adalah subset (warna, latar, ukuran huruf, tebal,
miring, garis bawah, perataan, display, lebar, tinggi, padding, margin,
bingkai), dan skrip di dalam halaman contoh tidak dijalankan.

## Menjalankan dan menguji

Sajikan folder repo dengan server statis, lalu buka `/jendela/`:

```bash
python3 -m http.server 8000
```

Membangun ulang inti dan menjalankan uji:

```bash
cd jendela
sh build.sh
node tests/core.test.mjs
node tests/examples.test.mjs
```

Berkas di `examples/` adalah contoh halaman yang sama dengan tab di
antarmuka, dalam bentuk yang bisa dibuka terpisah.
