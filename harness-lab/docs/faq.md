# Pertanyaan umum

## Apakah simulasi mengirim data ke server?

Tidak. Python berjalan di browser melalui Pyodide. Jaringan hanya dipakai untuk memuat aplikasi dan runtime Pyodide dari CDN.

## Mengapa hasil tidak berubah saat tombol ditekan lagi?

Seed yang sama menghasilkan undian yang sama. Ubah seed untuk melihat variasi, atau ubah konfigurasi untuk membandingkan kebijakan.

## Preset mana yang sebaiknya dipilih?

Mulai dari Seimbang. Naikkan ke Ketat untuk kode sensitif, turunkan ke Cepat untuk prototipe, dan gunakan Minimal hanya untuk pekerjaan sekali pakai yang risikonya rendah.

## Mengapa konfigurasi paling ketat tidak selalu menang?

Hooks dan review menaikkan kualitas dan keamanan, tetapi menambah latensi dan biaya. Hook yang ekstrem juga dapat memblokir perubahan yang sebenarnya benar. Skor gabungan menghukum ketimpangan itu.

## Bagaimana memvalidasi hasil simulasi?

Ambil dua atau tiga konfigurasi terbaik, jalankan pada 10-20 tugas historis tim dengan harness sungguhan, lalu bandingkan pass rate, biaya, dan insiden aktualnya dengan prediksi.
