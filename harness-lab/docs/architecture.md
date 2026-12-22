# Arsitektur

HarnessLab adalah aplikasi statis dua lapis.

## Lapis Python

Modul di `py/` berisi seluruh logika domain dan tidak bergantung pada browser:

- `model.py` — konfigurasi harness beserta validasi dan penjepitan nilai.
- `tasks.py` — dataset 18 tugas coding dengan kesulitan, ambiguitas, risiko, kebutuhan konteks, dan kebutuhan perkakas.
- `presets.py` — empat preset konfigurasi.
- `scoring.py` — probabilitas lolos, biaya, latensi, risiko keamanan, dan grade.
- `failures.py` — klasifikasi mode kegagalan dari defisit konfigurasi.
- `recommend.py` — aturan rekomendasi perbaikan.
- `simulate.py` — mesin Monte Carlo dan antarmuka JSON untuk browser.

Modul yang sama diuji lokal dengan `unittest` dan dimuat ke Pyodide di browser, sehingga perilaku yang diuji adalah perilaku yang dijalankan pengguna.

## Lapis browser

JavaScript modular di `js/` menangani state, kontrol, grafik canvas, hasil, perbandingan, export/import, penyimpanan lokal, dan jembatan Pyodide. Jembatan mengambil berkas Python, menulisnya ke filesystem virtual Pyodide, lalu memanggil `simulate_json` dengan konfigurasi sebagai JSON.

## Aliran data

Konfigurasi pengguna menjadi JSON, Python mengembalikan ringkasan, breakdown kategori, tugas, kegagalan, rekomendasi, dan perbandingan preset sebagai JSON, lalu antarmuka merendernya. Tidak ada panggilan jaringan selain memuat Pyodide dari CDN dan berkas aplikasi itu sendiri.
