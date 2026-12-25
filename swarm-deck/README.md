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

## Cara memakai

1. Pilih preset, atau susun armada dan antrean tugas sendiri.
2. Pilih strategi penjadwalan dan atur tingkat kegagalan acak serta seed.
3. Tekan **Jalankan simulasi**. Hasilnya langsung digambar sebagai Gantt.
4. Coba matikan satu bot atau kecilkan kuotanya, lalu jalankan lagi untuk
   melihat failover dan tugas yang tidak terassign.
5. Gunakan **Putar timeline** untuk menonton urutan pengerjaan, **Ekspor**
   untuk mengunduh JSON, atau **Salin ringkasan** untuk membagikan hasilnya.

Seed yang sama selalu menghasilkan kejadian kegagalan yang sama, jadi hasil
simulasi mudah dibandingkan antar-strategi.
