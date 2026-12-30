# Panduan query selector

Tab Query menjalankan selector CSS terhadap DOM hasil tokenisasi.
Semua contoh di bawah bisa dicoba pada contoh halaman Kedai Kopi.

| Selector | Artinya | Contoh hasil |
| --- | --- | --- |
| `h2` | Semua elemen `h2` | Menu andalan, Cerita kami |
| `.kartu` | Elemen ber-kelas `kartu` | Dua section kartu |
| `#menu` | Elemen ber-id `menu` | Section menu |
| `.kartu a` | Tautan di dalam `.kartu` (keturunan) | Tombol Pesan sekarang |
| `main > section` | Section anak langsung `main` | Kedua kartu |
| `[href]` | Elemen yang punya atribut href | Semua tautan |
| `[href="#menu"]` | href persis `#menu` | Tautan Menu di kepala |
| `h1, h2` | Grup: h1 atau h2 | Tiga heading |
| `li .harga` | Harga di dalam item daftar | Tiga harga menu |
| `*` | Semua elemen | Seluruh dokumen |

Catatan perilaku:

- Selector majemuk bisa digabung tanpa spasi, misalnya `section.kartu`
  atau `a.tombol`.
- Kombinator anak `>` hanya menerima induk langsung; spasi menerima
  leluhur di kedalaman mana pun.
- Maksimal delapan bagian dalam satu rantai selector.
- Atribut yang bisa ditanya: `id`, `class`, `href`, `src`, `alt`,
  `type`, dan `title`.
- Selector yang tidak dikenali menghasilkan pesan kesalahan yang
  menyebut bentuk yang didukung, bukan hasil kosong yang membingungkan.

Elemen yang cocok disorot kuning di panggung, dan namanya didaftarkan
di bawah kotak query.
