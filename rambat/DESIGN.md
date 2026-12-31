# Rambat — catatan desain

Subjek: pemeriksaan tipe inkremental. Satu edit kecil tidak perlu memeriksa ulang
seluruh codebase; gelombang invalidasi hanya merambat lewat modul yang benar-benar
bergantung pada tanda tangan yang berubah.

## Arah visual

Papan sinyal rumah wesel kereta: papan enamel krem, jalur rel tinta, lampu sinyal
merah/kuning/hijau, pelat nama stasiun hitam. Graf dependensi digambar sebagai
diagram jalur — modul adalah stasiun, panggilan fungsi adalah rel, dan gelombang
cek ulang menyala menyusuri rel dari modul yang berubah.

- Warna: kertas `#f2e9d5`, papan `#faf4e3`, tinta `#1d2a30`, merah sinyal
  `#b3372a`, kuning sinyal `#c98a12`, hijau sinyal `#3e7a4e`, kuningan `#8a6d2f`.
- Tipografi: Georgia untuk nama papan, ui-monospace untuk kode dan angka odometer,
  system-ui untuk teks antarmuka.
- Bentuk: sudut hampir siku (radius 3–6px), garis ganda seperti pelat enamel,
  tidak ada kartu kaca dan tidak ada gradien.
- Gerak: hanya gelombang lampu sinyal menyusuri rel saat cek ulang berjalan;
  `prefers-reduced-motion` mematikan gelombang dan langsung menampilkan hasil.

## Tata letak

Papan diagram selebar halaman di atas, deretan modul yang bisa disunting di bawah
sebagai kartu tuas wesel, lalu slip telegram berisi diagnostik dan angka hemat.
Di ponsel semuanya menumpuk satu kolom; diagram tetap terbaca karena label
stasiun memakai teks SVG yang ikut mengecil bersama papan.

## Aturan

- Warna sinyal hanya untuk status: hijau aman/dari cache, kuning dicek ulang,
  merah ada diagnostik. Jangan pakai warna sinyal untuk dekorasi.
- Angka hemat selalu ditampilkan bersama pembandingnya (dicek ulang vs total).
- Setiap modul menampilkan sidik jari tanda tangannya supaya pengguna melihat
  apa yang sebenarnya memicu invalidasi.
