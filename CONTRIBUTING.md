# Panduan kontribusi

Terima kasih sudah tertarik berkontribusi.

## Alur kerja

1. Buat issue yang menjelaskan masalah atau usulan perubahan.
2. Buat branch terpisah dari `main`, misalnya `feat/nama-fitur`, `fix/nama-bug`, atau `docs/nama-dokumen`.
3. Buat perubahan kecil yang terfokus dan mudah ditinjau.
4. Uji proyek yang diubah, termasuk tampilannya di lebar ponsel sekitar 360-430 piksel.
5. Buka pull request yang menautkan issue terkait dengan `Closes #nomor`.
6. Tunggu peninjauan sebelum penggabungan ke `main`.

## Pedoman

- Setiap proyek tinggal di subfoldernya sendiri dan harus bisa dibuka langsung di browser.
- Jangan commit token, kata sandi, atau berkas rahasia.
- Tulis dokumentasi dengan bahasa yang jelas dan netral.
- Sertakan tautan atau tangkapan layar hasil pengujian bila perubahan menyangkut tampilan.

## Memverifikasi proyek WebAssembly

- Sajikan repo lewat server HTTP lokal (misalnya `python3 -m http.server
  8000` dari folder repo), bukan membuka berkas sebagai `file://`.
- Pastikan status mesin di halaman menunjukkan siap dan interaksi utama
  benar-benar menghasilkan keluaran, bukan hanya halaman yang termuat.
- Bila proyek menyediakan uji inti (misalnya `node tests/test_core.mjs`),
  jalankan sebelum membuka pull request.
