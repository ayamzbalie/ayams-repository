# SwarmDeck

Simulator orkestrasi armada coding agent. Susun armada bot dari beberapa
langganan, beri mereka antrean tugas, lalu lihat bagaimana penjadwal membagi
kerja, membakar kuota, dan mengalihkan tugas ketika satu bot gagal atau
kehabisan kuota.

**Buka:** https://ayamzbalie.github.io/ayams-repository/swarm-deck/

## Fitur

- Tiga preset skenario: Sprint Fitur, Migrasi Besar, Hari Bugfix.
- Editor armada: tier (cepat/seimbang/kuat), kecepatan, kuota, biaya per
  unit, dan status online/offline tiap bot.
- Editor antrean tugas: jenis, kompleksitas, prioritas, dan dependensi
  antar-tugas.
- Empat strategi penjadwalan: seimbang, tercepat, termurah, kualitas.
- Injeksi kegagalan acak ber-seed dengan failover otomatis ke bot lain.
- Diagram Gantt per bot, metrik makespan/biaya/efisiensi/gain paralel,
  ringkasan beban dan sisa kuota, log kejadian, putar timeline.
- Ekspor hasil sebagai JSON dan salin ringkasan teks.
- Konfigurasi tersimpan lokal di browser.
