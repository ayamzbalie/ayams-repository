# Catatan algoritma

## Normalisasi dan pembobotan istilah

Judul, ringkasan, dan tag dilipat ke huruf kecil tanpa diakritik, lalu
dipecah menjadi token. Kata umum bahasa Indonesia dan Inggris dibuang.
Istilah dari judul dihitung tiga kali, tag dua kali, dan ringkasan sekali,
karena judul biasanya memuat inti peristiwa.

## SimHash untuk duplikat dekat

Setiap istilah di-hash menjadi 64 bit. Vektor penanda diakumulasi dengan
bobot istilah: bit yang menyala menambah, bit yang padam mengurangi. Tanda
akhir tiap posisi menjadi sidik jari item.

Dua liputan yang nyaris sama akan berbagi sebagian besar istilah berbobot,
sehingga sidik jarinya hanya berbeda pada sedikit bit. Jarak Hamming
(banyaknya bit berbeda) di bawah ambang yang dipilih pengguna menandai item
sebagai duplikat dekat dari item berskor lebih tinggi. Nilai bawaan 8 bit
menangkap sindikasi dan penulisan ulang ringan tanpa menyapu liputan yang
memang berbeda sudut pandang.

## TF-IDF dan pengelompokan cosine

Item yang tersisa diubah menjadi vektor TF-IDF ternormalisasi. Istilah yang
muncul di banyak item (misalnya nama bidang yang sama) mendapat bobot idf
kecil, sedangkan istilah khas mendapat bobot besar.

Pengelompokan berjalan greedy: item masuk ke klaster pertama yang centroid-nya
cukup mirip menurut kemiripan cosine, lalu centroid diperbarui sebagai
rata-rata anggota. Jumlah klaster tidak perlu ditentukan di awal; ambang
kemiripan mengendalikan seberapa ketat topik dipisah.

## Skor relevansi

Skor item menggabungkan tiga sinyal:

- **Kebaruan** meluruh secara eksponensial dengan waktu paruh 36 jam.
- **Kecocokan minat** menghitung kata kunci pengguna yang muncul pada item.
- **Keterlibatan** diskalakan logaritmik agar item viral tidak menenggelamkan
  sinyal lain.

Skor klaster mengangkat wakil terbaiknya, ditambah bonus keragaman sumber dan
volume liputan. Klaster yang diliput banyak sumber berbeda biasanya menandai
peristiwa yang memang penting, bukan sekadar satu tulisan yang ramai.

## Briefing ekstraktif

Briefing tidak memakai model bahasa. Wakil klaster adalah item berskor
tertinggi; istilah kunci diambil dari gabungan hitungan istilah anggota;
alasan kepentingan dipilih menurut kategori klaster. Hasilnya deterministik:
umpan dan pengaturan yang sama selalu menghasilkan briefing yang sama.
