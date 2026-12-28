# SignalBrief — Radar Berita dan Briefing Otomatis

SignalBrief mengumpulkan item dari banyak sumber, menyisihkan liputan yang
nyaris sama, mengelompokkan topik yang berkaitan, menilai relevansinya, lalu
menyusun briefing markdown yang siap dibaca, disalin, atau diunduh.

Seluruh perhitungan berjalan lokal di browser. Inti analisis ditulis dalam
Python dan dijalankan melalui Pyodide; JavaScript hanya menangani antarmuka,
impor berkas, dan ekspor.

## Fitur

- Tiga contoh umpan siap pindai: teknologi, riset, dan rilis produk.
- Masukan fleksibel: JSON, RSS/Atom XML, atau baris
  `Judul | Sumber | URL | Ringkasan`, lewat tempel teks maupun unggah berkas.
- Deduplikasi liputan sindikasi dengan sidik jari SimHash 64-bit dan jarak
  Hamming yang bisa diatur.
- Pengelompokan topik dengan vektor TF-IDF dan kemiripan cosine, lengkap
  istilah kunci tiap klaster.
- Skor relevansi dari kebaruan (peluruhan eksponensial), kata kunci minat,
  keterlibatan, dan keragaman sumber dalam klaster.
- Saringan kategori dan pencarian topik, tabel kotak masuk dengan sidik jari
  tiap item, serta ekspor briefing markdown.
- Pengaturan tersimpan di perangkat; tidak ada data umpan yang dikirim ke
  server.

## Menjalankan secara lokal

Sajikan folder ini lewat server HTTP lokal, bukan `file://`, karena modul
Python dimuat dengan `fetch`:

```bash
python3 -m http.server 8000
# buka http://localhost:8000/
```

Halaman membutuhkan koneksi internet untuk memuat runtime Pyodide dari CDN.

## Menguji inti

```bash
python3 tests/test_radar.py
python3 tests/check_static.py
```

## Struktur

- `py/` — inti Python: normalisasi teks, SimHash, TF-IDF, skor, parser umpan,
  penyusun briefing, dan orkestrasi analisis.
- `js/` — contoh umpan, jembatan Pyodide, render, impor/ekspor, dan aplikasi.
- `css/` — gaya dasar, tata letak, komponen, dan aturan responsif.
- `examples/` — contoh berkas umpan JSON dan RSS.
- `docs/` — catatan algoritma dan panduan pemakaian.
