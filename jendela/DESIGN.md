# Jendela — catatan desain

## Subjek
Browser tanpa jendela, dibedah di atas meja gambar arsitek. Halaman yang
dirender adalah gambar kerja: ada penggaris ukur di tepi atas dan kiri,
garis bantu mengikuti kursor, dan tiap elemen bisa ditunjuk untuk dibaca
koordinat serta ukurannya. Bukan dashboard, bukan landing page.

## Warna
- Meja: `#e8e6df` (abu hangat kertas gambar), garis meja `#d4d0c4`
- Lembar halaman: `#ffffff`, tinta `#1a1a18`, tinta redup `#6b6860`
- Aksen tunggal: biru tinta gambar `#1d4ed8` untuk tautan dan penanda aktif
- Lapisan kedalaman DOM (hanya pada overlay): bata `#b4532a`, oker
  `#a97b12`, sage `#5c7a4e`, slate `#4e6a7a`, plum `#6e4e7a`
- Peringatan: `#9a3412` di atas `#fdf0e7`

## Tipografi
- Judul dan label: system-ui, bobot 650, rapat
- Angka ukur, koordinat, kode: ui-monospace
- Isi halaman contoh memakai gaya bawaan mesin render, bukan gaya situs

## Bentuk
- Strip tab seperti tab peramban sungguhan di paling atas, berisi contoh
  halaman yang bisa dibuka; tombol sunting membuka lembar editor dari kanan
- Panggung render memenuhi lebar, dibingkai penggaris ukur dua sisi
- Laci bawah berisi tab pemeriksaan: DOM, Kotak, Teks & Tautan, Query,
  Aksesibilitas. Di ponsel laci menjadi daftar vertikal di bawah panggung
- Sudut siku sampai 6px, garis tinta 1px, bayangan keras tipis pada lembar
- Ikon SVG garis tipis satu warna; tanpa emoji, tanpa gradien

## Gerak
- Garis bantu dan label koordinat mengikuti kursor di atas panggung
- Menunjuk simpul DOM menyorot kotaknya di panggung, dan sebaliknya
- Lebar viewport bisa diseret; layout dihitung ulang oleh inti C tiap ubah
- Hormati prefers-reduced-motion: tanpa transisi geser lembar editor
