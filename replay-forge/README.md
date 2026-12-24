<!--
# ReplayForge

Buru bug konkurensi, putar ulang persis, perkecil buktinya.

Race condition biasanya muncul dan hilang mengikuti jadwal thread dari sistem
operasi, sehingga sulit direproduksi. ReplayForge membuat jadwalnya
deterministik: scheduler memilih aktor berikutnya dari RNG ber-seed, jadi satu
seed adalah satu jadwal lengkap yang selalu bisa diputar ulang dengan hasil
yang sama persis.

## Cara memakai

1. Pilih skenario: transfer saldo, stok inventori, atau counter bersama.
2. Atur seed awal, jumlah run, dan jumlah aktor, lalu sapu seed. Inti simulasi
   menguji ribuan jadwal dan melaporkan berapa yang melanggar invariant.
3. Seed gagal pertama dimuat sebagai replay. Geser scrubber, tekan putar,
   atau klik baris trace untuk melihat state berubah langkah demi langkah.
   Tombol panah kiri/kanan dan spasi juga bekerja.
<!--