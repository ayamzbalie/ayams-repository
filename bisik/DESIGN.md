# Bisik — catatan desain

Subjek: pengenalan suara mungil yang berjalan di perangkat. Bahasa visualnya
diambil dari meja lab akustik lama: kertas grafik, tinta osiloskop, coretan
pensil merah untuk anotasi, dan label kaset untuk kata contoh.

## Arah

- Bentuk halaman: lembar catatan lab yang memanjang ke bawah, bukan panel
  kontrol di kiri dan hasil di kanan. Gelombang suara adalah subjek utama dan
  membentang selebar halaman; spektrogram mel di bawahnya seperti strip film.
- Warna dari bahan: kertas `#f4ecd8`, tinta `#1e2a32`, biru osiloskop
  `#14507a`, pensil merah `#b3372a`, kunyit `#c98a12`, hijau sinyal `#3e7a4e`.
- Tipografi: Georgia untuk judul dan kata contoh, monospace untuk angka dan
  label ukur, sans sistem untuk penjelasan singkat.
- Gerak: hanya yang menjelaskan data — garis pindai saat audio diputar,
  kurung segmen suara yang digambar mengikuti hasil VAD, dan bilah jarak DTW
  yang memanjang saat pencocokan selesai. Hormati `prefers-reduced-motion`.

## Aturan komponen

- Kanvas gelombang dan spektrogram selalu selebar wadahnya; label sumbu di
  luar area gambar agar tidak menimpa data.
- Angka hasil ukur ditulis seperti catatan tangan: label kecil, nilai besar
  monospace, satuan jelas.
- Tombol kata contoh berbentuk label kaset: nama kata besar, status contoh di
  bawahnya. Tanpa ikon generik; ikon garis tipis hanya untuk rekam, unggah,
  dan putar.
- Ponsel 360–430px: semua menumpuk satu kolom, kanvas tetap penuh, tabel
  ukur dua kolom, tidak ada gulir mendatar.
