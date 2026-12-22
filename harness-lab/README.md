# HarnessLab

Simulator dan evaluator konfigurasi harness coding agent. Atur kualitas instruksi, hooks, sandbox, memori, perkakas, review manusia, budget token, dan retry, lalu jalankan simulasi Monte Carlo deterministik atas 18 tugas coding untuk memperkirakan pass rate, biaya, latensi, risiko keamanan, mode kegagalan, dan rekomendasi perbaikan.

## Menjalankan

Buka `index.html` melalui server statis apa pun, atau kunjungi versi live di GitHub Pages. Mesin simulasi adalah Python murni yang berjalan di browser melalui Pyodide; tidak ada data yang dikirim ke server.

Untuk pengembangan lokal:

```bash
python3 -m http.server 8000
# buka http://localhost:8000
```

## Fitur

- Empat preset: Minimal, Seimbang, Ketat, dan Cepat.
- Enam slider harness, budget token, retry, seed, jumlah trial, dan tiga toggle kebijakan.
- Hasil: skor dan grade, pass rate, biaya token, latensi, risiko keamanan.
- Breakdown per kategori tugas dan daftar tugas tersulit.
- Mode kegagalan dominan dengan grafik canvas.
- Rekomendasi perbaikan spesifik terurut prioritas.
- Perbandingan keempat preset dengan seed yang sama.
- Simpan konfigurasi di localStorage, export laporan Markdown/JSON, import konfigurasi JSON.

## Struktur

- `py/` — mesin simulasi Python (model, dataset tugas, preset, skoring, kegagalan, rekomendasi, simulator).
- `js/` — antarmuka modular dan jembatan Pyodide.
- `css/` — gaya modular responsif.
- `tests/` — test unit Python untuk logika inti.
- `docs/` — arsitektur, metodologi, dan referensi konfigurasi.
- `examples/` — contoh konfigurasi siap import.

## Test

```bash
python3 -m unittest discover -s tests -v
```

## Batasan

Angka hasil adalah estimasi model untuk membandingkan konfigurasi, bukan pengukuran agent sungguhan. Validasi konfigurasi pemenang pada tugas historis tim sebelum menerapkannya di repositori produksi.
