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

## Model penjadwalan

Inti penjadwalan ditulis dalam Go (`src/`) dan dikompilasi ke WebAssembly;
JavaScript hanya mengelola masukan dan menggambar hasil.

- **Skor kandidat.** Setiap bot dinilai dari waktu selesai tugas, biaya
  kuota, kecocokan tier terhadap jenis tugas, dan beban saat ini. Bobot
  keempatnya berubah mengikuti strategi yang dipilih.
- **Estimasi.** Durasi dan kuota tumbuh bersama kompleksitas tugas. Bot kuat
  lebih cocok untuk backend/refactor/debug tetapi membakar kuota lebih
  banyak; bot cepat unggul di docs/test dan lebih hemat.
- **Dependensi.** Tugas yang menunggu tugas lain baru mulai setelah
  pendahulunya selesai. Dependensi melingkar dilaporkan sebagai tugas tanpa
  bot, bukan membuat simulasi macet.
- **Kuota.** Bot yang sisa kuotanya tidak cukup untuk sebuah tugas dilewati,
  sehingga tugas mengalir ke bot lain yang masih punya kuota.
- **Failover.** Percobaan yang gagal membakar separuh durasi dan kuota, lalu
  tugas dialihkan ke bot lain (maksimal tiga percobaan). Kegagalan ditentukan
  secara deterministik dari seed, id tugas, dan nomor percobaan.
- **Metrik.** Makespan, total biaya, kuota terpakai, utilisasi rata-rata,
  skor efisiensi 0–100, bot tersibuk, dan gain paralel dibanding satu bot
  seimbang yang mengerjakan semuanya sendirian.

## Arsitektur dan build

```
swarm-deck/
  index.html          halaman dan struktur antarmuka
  assets/styles.css   gaya, responsif untuk ponsel
  assets/app.js       state, kontrol, dan penggambaran hasil (glue)
  assets/wasm_exec.js runtime Go untuk WebAssembly
  swarm.wasm          inti Go hasil kompilasi
  src/                sumber Go: model, skor, penjadwal, metrik, jembatan wasm
  tests/README.md     panduan pengujian
  build.sh            kompilasi ulang swarm.wasm
```

Membangun ulang inti (butuh Go 1.23+):

```bash
cd swarm-deck
./build.sh
cd src && go test ./...
```

Menjalankan secara lokal: sajikan folder repo dengan server statis, misalnya
`python3 -m http.server 8000`, lalu buka
`http://localhost:8000/swarm-deck/`. WebAssembly perlu disajikan lewat HTTP,
bukan dibuka sebagai `file://`.

## Batasan

- Ini simulator perencanaan, bukan pengendali agent sungguhan: tidak ada bot
  atau langganan nyata yang dihubungi, dan semua angka adalah model.
- Satu bot mengerjakan satu tugas pada satu waktu; tidak ada preemption.
- Estimasi durasi/kuota bersifat heuristik untuk membandingkan strategi,
  bukan ramalan biaya layanan tertentu.
