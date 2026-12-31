# VICE AYAM 3D

Game open-world 3D bergaya kota yang berjalan langsung di browser.

**Main:** https://ayamzbalie.github.io/ayams-repository/vice-ayam-3d/?v=30

## Kontrol dasar

- `W`/`A`/`S`/`D` untuk bergerak.
- Mouse untuk mengarahkan kamera.
- Ikuti penanda misi dan petunjuk di HUD untuk melanjutkan permainan.

## Struktur proyek

- `index.html` — titik masuk dan antarmuka.
- `css/style.css` — gaya tampilan.
- `js/` — modul dunia, entitas, kendaraan, misi, ekonomi, HUD, audio, shader, dan tekstur.

## Teknologi

Three.js 0.160.0 (MIT, tersimpan lokal di `vendor/` agar game tidak bergantung CDN) untuk rendering 3D, dengan modul JavaScript tanpa proses build. Kualitas render adaptif: resolusi dan shadow menyesuaikan FPS perangkat.

## Menjalankan secara lokal

Dari root repo, jalankan `python3 -m http.server 8000`, lalu buka `http://localhost:8000/vice-ayam-3d/`.
