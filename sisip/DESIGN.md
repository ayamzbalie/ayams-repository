# Sisip — catatan desain

Subjek: CPU out-of-order. Instruksi boleh dieksekusi menyela urutan program,
tetapi harus pensiun (retire) sesuai urutan. Bahasa visualnya diambil dari
foto die silikon: permukaan gelap kebiruan, jalur tembaga, blok fungsi yang
terukir, dan pin kemasan chip di tepi.

## Arah

- Bentuk halaman: satu die besar memenuhi lebar di bagian atas. Di dalamnya
  blok fungsi (fetch, rename/ROB, reservation station, unit eksekusi, retire)
  tersusun mengikuti aliran instruksi, bukan panel kontrol dan hasil.
  Di bawah die: editor assembly, diagram Gantt per instruksi, lalu catatan
  kejadian per siklus.
- Warna dari bahan: silikon `#0d141b`, blok `#16202a`, garis ukir `#2a3947`,
  tembaga `#d08345`, jalur sinyal `#35c4b5`, kuning tunggu `#e8b13c`,
  merah flush `#e05d4d`, teks `#e8eef2`.
- Tipografi: sans sistem rapat untuk judul, monospace untuk instruksi,
  register, dan semua angka siklus. Label blok huruf besar berjarak seperti
  ukiran pada die.
- Gerak: token instruksi berpindah blok tiap siklus; blok yang aktif menyala
  tembaga. Tidak ada animasi dekoratif. `prefers-reduced-motion` mematikan
  transisi dan putar otomatis tetap bisa dilangkahi manual.

## Aturan komponen

- Warna status konsisten: tembaga = sedang dieksekusi, sinyal = siap/operand
  tersedia, kuning = menunggu operand, merah = terbuang karena salah prediksi
  cabang, abu = belum masuk atau sudah pensiun.
- Setiap angka metrik disertai pembandingnya (IPC terhadap lebar retire,
  siklus terhadap baseline in-order).
- Ponsel 360–430px: blok die menumpuk vertikal mengikuti aliran, Gantt bisa
  digulir di dalam kotaknya sendiri, halaman tidak bergulir mendatar.
- Ikon SVG garis tipis satu warna; tanpa emoji, tanpa gradien ungu/neon.
