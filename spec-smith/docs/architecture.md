# Arsitektur

SpecSmith adalah aplikasi statis satu halaman. Tidak ada backend dan tidak ada
dependensi runtime; seluruh logika ada di modul TypeScript murni yang juga
diuji di Node.

## Alur data

```
teks JSON ──parseSpec──▶ ParsedSpec ──┬─▶ explorer (daftar + detail)
                                      ├─▶ generateTypeScript / generatePython
                                      ├─▶ generateCurl / generateFetch
                                      ├─▶ exampleFromSchema (mock)
                                      ├─▶ lintSpec (skor + temuan)
                                      └─▶ generateReport (Markdown)
```

`parseSpec` tidak pernah melempar galat ke pemanggil: dokumen rusak menghasilkan
daftar `errors` dan `warnings` yang ditampilkan di editor, sementara UI tetap hidup.

## Keputusan penting

- **Resolusi `$ref` malas.** Schema komponen disimpan apa adanya; `deref`
  mengikuti pointer internal hanya saat dibutuhkan, dengan penjaga siklus.
  Ini membuat schema rekursif (mis. kategori beranak) tetap aman.
- **Nama method ditebak bila perlu.** Operasi tanpa `operationId` mendapat nama
  dari method + path (`GET /produk/{id}` → `getProdukById`) dan ditandai di UI
  serta lint, supaya pemilik API sadar untuk memperbaikinya.
- **Mock deterministik.** Contoh nilai memakai PRNG ber-seed dari nama field,
  jadi mock yang sama selalu menghasilkan keluaran yang sama — enak untuk
  snapshot dan dokumentasi.
- **SDK tanpa dependensi.** TypeScript memakai `fetch` bawaan; Python memakai
  `urllib`. Keduanya membawa `ApiError` dengan status dan badan respons.
- **Build output ter-commit.** `dist/` adalah hasil `tsc` dari `src/`; halaman
  bisa dibuka dari hosting statis tanpa langkah build di server.
