# SpecSmith — Generator SDK dari OpenAPI

Tempel dokumen OpenAPI 3.x (JSON), lalu SpecSmith akan:

- mem-parse paths, operasi, parameter, request body, respons, dan schema komponen;
- menampilkan explorer endpoint yang bisa dicari dan disaring per method;
- menyusun mock respons dari schema, menghormati contoh, enum, dan format;
- memberi skor kualitas spec beserta temuan yang bisa diklik menuju endpoint terkait;
- menghasilkan SDK **TypeScript** (fetch bawaan) dan **Python** (pustaka standar saja)
  lengkap dengan interface/TypedDict, method bertipe per operasi, dan `ApiError`;
- menyusun contoh panggilan cURL dan fetch per endpoint, plus laporan Markdown.

Semua berjalan lokal di browser. Dokumen yang ditempel tidak dikirim ke server mana pun;
token uji kirim tidak disimpan.

## Menjalankan

Buka `index.html` lewat server statis apa pun, misalnya:

```bash
npx serve .
```

atau kunjungi versi live di katalog proyek.

## Pengembangan

Sumber ditulis dalam TypeScript strict di `src/`, hasil compile di `dist/`
(ikut ter-commit supaya halaman statis bisa langsung dibuka).

```bash
npm install
npm run build      # tsc -> dist/
npm run typecheck
npm test           # node --test, 21 pengujian
```

Struktur modul:

| Modul | Tugas |
|---|---|
| `src/parse.ts` | Parser OpenAPI, resolusi `$ref`, statistik |
| `src/schema.ts` | Pemetaan schema ke tipe TS/Python, flatten field |
| `src/mock.ts` | Contoh nilai deterministik dari schema |
| `src/generate-ts.ts` | Generator SDK TypeScript |
| `src/generate-py.ts` | Generator SDK Python |
| `src/generate-curl.ts` | Contoh cURL dan fetch, pembangunan URL |
| `src/lint.ts` | Skor kualitas dan temuan |
| `src/report.ts` | Laporan Markdown |
| `src/examples.ts` | Tiga dokumen contoh |
| `src/main.ts` | Antarmuka explorer |

## Batasan yang diketahui

- Masukan harus JSON; dokumen YAML perlu diubah ke JSON terlebih dahulu.
- `$ref` eksternal (berkas/URL lain) tidak diikuti; `$ref` internal didukung penuh.
- Uji kirim memakai `fetch` browser, jadi tunduk pada aturan CORS server tujuan.

Lisensi MIT.
