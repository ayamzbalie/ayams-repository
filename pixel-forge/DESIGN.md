# PixelForge — catatan desain

## Subjek
Meja kerja pembuat aset game 2D: kertas grafik, baki peralatan, strip film
animasi, dan diorama kecil tempat karakter bisa langsung dimainkan. Bukan
dashboard dan bukan landing page.

## Warna
- Kertas: `#f6ecd9`, kertas dalam `#efe0c4`, garis grafik `#e3d2ae`
- Tinta: `#2b2118`, tinta redup `#6f5b45`
- Aksen tunggal: vermilion `#d9481f` untuk aksi utama dan penanda aktif
- Pendukung hemat: teal `#177e70` hanya untuk status berhasil dan bintang
- Bingkai panggung: kayu `#7a4a2b` dengan sisi gelap `#5d3720`
- Transparansi ditunjukkan pola papan catur `#e8e2d4` / `#cfc6b2`

## Tipografi
- Judul: Georgia, serif, bobot 700 — rasa cetakan bengkel lama
- Isi: system-ui
- Label alat, seed, dan angka: ui-monospace, huruf besar kecil-kecil

## Bentuk
- Panggung diorama selebar halaman di atas, seperti kotak mainan terbuka
- Di bawahnya strip film frame animasi di atas papan catur transparansi
- Baki peralatan berjajar di bawah: karakter, warna, acak, editor, variasi,
  ekspor. Baki dibedakan garis tinta dan judul serif, bukan kartu kaca
- Sudut hampir siku (2-4px), bayangan keras offset, tanpa gradien ungu/neon
- Ikon SVG garis tipis satu warna tinta; tanpa emoji

## Gerak
- Karakter berjalan, melompat, dan menyerang di panggung; bintang terkumpul
- Strip film memutar frame sesuai fps yang dipilih
- Selain itu halaman diam; hormati `prefers-reduced-motion`

## Mobile
- Panggung menyusut mengikuti lebar, tombol sentuh muncul di bawah 720px
- Baki menumpuk satu kolom; editor piksel tetap bisa disentuh per sel
- Tidak ada overflow horizontal pada 360-430px
