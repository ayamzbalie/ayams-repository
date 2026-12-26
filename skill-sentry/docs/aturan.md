# Kategori aturan

SkillSentry mengelompokkan pola berisiko ke enam kategori. Setiap kategori bisa dimatikan dari antarmuka sebelum pemindaian; bitmask-nya dikirim ke mesin Rust.

| Kategori | Yang dicari |
| --- | --- |
| Eksekusi jarak jauh | Pola unduh-lalu-jalankan dan perintah shell yang mengambil kode dari jaringan |
| Eksfiltrasi kredensial | Akses berkas rahasia, token, dan kunci yang diarahkan keluar |
| Override instruksi | Perintah mengabaikan instruksi sebelumnya dan menyembunyikan aksi dari pengguna |
| Obfuskasi | Blok base64 panjang, eval, escape berlapis, karakter tak terlihat |
| Izin & cakupan luas | Permintaan sudo, akses semua berkas, dan mematikan pengaman |
| Jaringan & domain | URL, alamat IP mentah, webhook, pemendek tautan, domain tak dikenal |

Setiap temuan membawa tingkat keparahan (kritis, tinggi, sedang, rendah), nomor baris, cuplikan, penjelasan, dan saran tindak lanjut. Skor risiko 0–100 dihitung dari bobot temuan, dengan putusan Aman, Waspada, atau Berbahaya.
