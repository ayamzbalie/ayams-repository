# Cara kerja mesin Jendela

Dokumen ini menjelaskan tahap demi tahap apa yang terjadi antara HTML
yang kamu tulis dan gambar yang muncul di panggung. Urutannya sama
dengan peramban sungguhan, hanya skalanya jauh lebih kecil.

## 1. Tokenisasi

Inti C membaca HTML sebagai aliran karakter. Setiap `<...>` menjadi tag
pembuka atau penutup, teks di antaranya menjadi simpul teks, komentar
dan deklarasi `<!doctype>` dilewati. Isi `<style>`, `<script>`, dan
`<textarea>` dibaca mentah sampai tag penutupnya, persis seperti
peramban memperlakukan elemen teks mentah.

Mesin ini pemaaf, juga seperti peramban: tag yang tidak ditutup akan
ditutup oleh induknya, tag penutup tanpa pasangan diabaikan. Bedanya,
Jendela melaporkan keduanya sebagai peringatan supaya kamu bisa
memperbaikinya.

Entitas umum (`&amp;`, `&lt;`, `&quot;`, `&nbsp;`, dan kawan-kawannya)
diuraikan, dan rentetan spasi dilipat menjadi satu, karena layout teks
memang bekerja di atas kata.

## 2. Pohon DOM

Setiap elemen menjadi simpul dengan tag, induk, kedalaman, dan atribut
yang relevan untuk bedah: `id`, `class`, `href`, `src`, `alt`, `type`,
`title`, `style`, `width`, `height`. Batasnya 640 simpul; dokumen yang
lebih besar dipotong dengan peringatan, bukan diam-diam.

## 3. Cascade gaya

Tiga lapis gaya diterapkan berurutan:

1. Gaya bawaan elemen: `h1` besar dan tebal, tautan biru bergaris bawah,
   tombol berlatar gelap, dan seterusnya. Warna, ukuran huruf, dan
   perataan diwarisi dari induk.
2. Aturan dari `<style>` dengan selector `tag`, `.kelas`, atau `#id`,
   diterapkan menurut spesifisitas (id mengalahkan kelas mengalahkan
   tag), dan untuk bobot yang sama, aturan yang ditulis belakangan
   menang.
3. Atribut `style` pada elemen, yang selalu menang.

Properti yang dikenali: `color`, `background`, `font-size`,
`font-weight`, `font-style`, `font-family` (mendeteksi monospace),
`text-decoration`, `text-align`, `display` (`block`, `inline`,
`inline-block`, `none`, dan `flex`/`grid` diperlakukan sebagai
inline-block), `width` (px atau persen), `height`, `padding`, `margin`,
dan `border`.

## 4. Layout

Dua cara elemen disusun:

- **Blok** menumpuk vertikal selebar ruang yang tersedia, dikurangi
  margin dan padding-nya. Lebar eksplisit dihormati dan bisa diratakan
  tengah bila induknya `text-align: center`.
- **Inline** mengalir seperti kata dalam kalimat. Teks dipecah per kata,
  lebar kata diperkirakan dari ukuran huruf, lalu kata disusun menjadi
  baris yang membungkus saat ruang habis. Elemen inline-block (gambar,
  tombol, input, sel tabel) menjadi kotak atomik di dalam aliran ini;
  yang lebih lebar dari ruang tersedia diperkecil proporsional.

Hasilnya, setiap elemen punya kotak `x, y, lebar, tinggi`, dan setiap
simpul teks punya daftar baris hasil pemenggalan beserta posisinya.
Itulah yang digambar antarmuka ke kanvas — bukan DOM perambanmu.

## 5. Query dan audit

Selector yang didukung: `tag`, `.kelas`, `#id`, `[atribut]`,
`[atribut=nilai]`, keturunan (`div p`), anak (`div > p`), dan grup
koma. Pencocokan berjalan dari kanan ke kiri menaiki pohon, sama
seperti mesin selector peramban.

Audit aksesibilitas memeriksa hal dasar yang bisa diputuskan dari
struktur: gambar tanpa `alt`, tautan tanpa `href`, input tanpa id,
urutan heading yang melompat, id ganda, dokumen tanpa `<title>`, dan
jumlah `<h1>`. Pohon peran memetakan elemen semantik ke peran ARIA
yang setara (`nav` menjadi `navigation`, dan seterusnya).

## Yang sengaja tidak dilakukan

Skrip di dalam halaman tidak dijalankan, gambar tidak diunduh (kotaknya
digambar sebagai penanda berisi alt), dan tidak ada jaringan sama
sekali. Jendela adalah alat bedah struktur, bukan peramban pengganti.
