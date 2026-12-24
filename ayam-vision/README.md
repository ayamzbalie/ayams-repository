# Ayam Vision

Deteksi objek secara langsung dari kamera perangkat, berjalan sepenuhnya di browser.

**Buka:** https://ayamzbalie.github.io/ayams-repository/ayam-vision/

## Cara memakai

1. Buka tautan di atas lewat browser yang mendukung akses kamera.
2. Izinkan akses kamera saat diminta.
3. Arahkan kamera ke objek; kotak deteksi dan labelnya tampil di layar.

## Teknologi

TensorFlow.js dengan model COCO-SSD untuk mengenali 80 jenis objek umum. Inferensi berjalan di perangkat pengguna, sehingga frame kamera tidak perlu dikirim ke server.

## Catatan

Akses kamera memerlukan konteks aman (HTTPS atau localhost) dan izin pengguna. Performa bergantung pada perangkat dan browser.
