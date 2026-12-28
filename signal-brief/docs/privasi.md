# Privasi dan batas pemrosesan

SignalBrief memproses umpan sepenuhnya di perangkat pengguna:

- Inti Python berjalan di browser melalui Pyodide. Isi umpan, kata kunci
  minat, dan briefing tidak dikirim ke server mana pun.
- Satu-satunya permintaan jaringan adalah memuat halaman, asetnya, dan
  runtime Pyodide dari CDN. Tautan item hanya dibuka bila pengguna mengekliknya.
- Pengaturan penggeser dan kata kunci minat tersimpan di penyimpanan lokal
  browser. Menghapus data situs akan menghapusnya.
- Berkas yang diunggah dibaca di browser dan tidak diunggah ke mana pun.

Batas yang perlu diketahui:

- Pengelompokan dan deduplikasi bersifat leksikal. Dua liputan tentang
  peristiwa sama dengan kosakata yang sangat berbeda bisa terpisah, dan
  sebaliknya.
- Briefing bersifat ekstraktif dan deterministik, bukan ringkasan generatif.
  Alasan kepentingan dipilih menurut kategori, bukan ditulis khusus per item.
- Skor keterlibatan hanya bermakna bila kolomnya diisi konsisten antaritem.
