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
  jalankan sebelum membuka pull request. Contohnya Bisik:
  `cargo test --manifest-path bisik/core/Cargo.toml --release` untuk
  mesin Rust-nya dan `node bisik/tests/smoke.mjs` untuk berkas WASM
  yang benar-benar disajikan ke browser.

## Memverifikasi proyek Pyodide

- Sajikan repo lewat server HTTP lokal, sama seperti proyek WebAssembly,
  karena modul Python dimuat dengan `fetch` dan runtime Pyodide dimuat dari
  CDN; membuka berkas sebagai `file://` akan gagal memuat modulnya.
- Tunggu status mesin di halaman menunjukkan siap, lalu jalankan interaksi
  utama dengan data contoh dan pastikan hasil terhitung benar-benar tampil,
  bukan hanya kerangka halamannya.
- Bila CDN tidak terjangkau dari lingkungan pengujian, sajikan salinan
  runtime Pyodide secara lokal hanya untuk pengujian dan jangan commit
  salinan itu; halaman terbit tetap memuat dari CDN.
- Jalankan uji inti Python proyek bila tersedia (misalnya
  `python3 tests/test_radar.py`) sebelum membuka pull request. Contohnya
  Sisip: `python3 sisip/tests/run_all.py` menjalankan uji parser, mesin,
  generator, dan properti acak melawan interpreter fungsional tanpa perlu
  pytest.

## Checklist kartu katalog

Saat menambah proyek baru ke katalog root `index.html`, perbarui semuanya
dalam pull request yang sama agar katalog tidak tertinggal dari isinya:

- Kartu proyek dengan nomor urut berikutnya, tanggal, kategori, dan tag
  bahasa inti yang benar.
- Statistik hero: jumlah proyek dan jumlah per kelompok.
- Hitungan pada tombol filter kategori.
- Petunjuk hover kartu bila proyek punya istilah khas yang layak ditonjolkan.
- Periksa katalog dan halaman proyek di lebar ponsel 360-430 piksel tanpa
  luapan horizontal sebelum merge.
