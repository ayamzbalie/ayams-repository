# TokenScope

Estimator token dan simulator budget konteks untuk coding agent, berjalan
sepenuhnya di browser.

**Live:** https://ayamzbalie.github.io/ayams-repository/token-scope/

## Kenapa

Pemakaian token oleh coding agent naik jauh lebih cepat daripada pemakaian
chat biasa: agent membaca banyak file, memanggil tool, dan mengulang konteks
di setiap langkah. TokenScope membantu melihat file mana yang paling boros,
apakah konteks muat di model tertentu, berapa estimasi biayanya, dan
bagaimana memecahnya jadi chunk yang aman — sebelum token benar-benar terbakar.

## Fitur

- Tempel teks/kode atau jatuhkan file (maks 2 MB per file, diproses lokal)
- Estimasi token heuristik per file dengan ranking chart
- Simulator budget untuk model populer + cadangan jawaban/tool
- Estimasi biaya input per kirim
- Rencana chunk dan saran penghematan
- Export laporan Markdown dan JSON
- Pintasan Ctrl+Enter untuk menambahkan tempelan

## Catatan

Angka token adalah estimasi heuristik, bukan tokenizer resmi provider.
Harga model adalah estimasi perencanaan dan dapat berubah.

## Test

```sh
node tests/tokenizer.test.mjs
```
