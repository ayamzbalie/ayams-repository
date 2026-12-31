# Rambat

Papan sinyal pemeriksaan tipe inkremental. Setiap modul adalah stasiun,
setiap panggilan fungsi adalah rel. Ubah satu modul, lalu lihat gelombang
pemeriksaan hanya merambat ke modul yang benar-benar bergantung padanya.

## Cara kerja

- Bahasa mini: `fn nama(a: int, b: text) -> bool { return panggilan(a) }`,
  dengan tipe `int`, `text`, dan `bool`.
- Mesin di `core/` (Go) mem-parse semua modul, membangun graf dependensi
  dari panggilan fungsi, dan memeriksa tipe: argumen, tipe kembali, fungsi
  tak dikenal, variabel tak dikenal, dan deklarasi ganda.
- Cache menyimpan sidik jari isi dan sidik jari tanda tangan tiap modul.
  Mengubah badan fungsi hanya memeriksa modul itu; mengubah tanda tangan
  menginvalidasi semua pemanggil secara berantai; modul lain memakai cache.
- Antarmuka menggambar graf sebagai diagram jalur rumah wesel dan menyalakan
  lampu sinyal mengikuti urutan gelombang.

