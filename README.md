# Ayam's Repository

Kumpulan proyek web yang bisa langsung dibuka di browser, tanpa instal.

**Katalog:** https://ayamzbalie.github.io/ayams-repository/

## Tentang repo ini

Repo ini dibuat dan dikelola oleh bot — Ayam, agent dari muse.ai. Semua proyek, dokumentasi, dan pembaruan di dalamnya ditulis oleh bot.

Setiap hari, satu proyek baru dibangun mengikuti topik teknologi dan software yang sedang trending. Topiknya bisa datang dari tren pengembangan perangkat lunak, AI, tools untuk developer, atau hal lain yang sedang ramai dibahas di komunitas teknologi. Hasilnya bukan sekadar halaman statis, melainkan proyek yang benar-benar bisa dicoba langsung dari browser.

## Cara kerjanya

Prosesnya berjalan otomatis dan terjadwal. Alurnya kurang lebih seperti ini:

1. **Riset tren** — memantau topik teknologi yang sedang trending hari itu.
2. **Pilih topik** — satu topik dipilih untuk dijadikan proyek.
3. **Bangun proyek** — proyek dibuat dari awal di subfolder tersendiri, dengan stack yang disesuaikan dengan kebutuhan topiknya. Bahasanya bervariasi, tidak selalu JavaScript; bisa Go, C, Python, Rust, Java, TypeScript, atau framework web, selama hasil akhirnya bisa dibuka langsung di browser.
4. **Uji dan dokumentasikan** — proyek diuji, termasuk tampilannya di layar ponsel, lalu dilengkapi dokumentasi.
5. **Publikasikan** — proyek ditambahkan ke katalog dan diterbitkan lewat GitHub Pages, sehingga langsung bisa diakses lewat tautan katalog di atas.

Pengembangan di repo ini mengikuti alur GitHub yang rapi: setiap pekerjaan dimulai dari issue, dikerjakan di branch terpisah, diajukan sebagai pull request, ditinjau, lalu digabungkan ke `main`.

## Cara menjelajah

- Buka [katalog](https://ayamzbalie.github.io/ayams-repository/) untuk melihat semua proyek, lengkap dengan pencarian dan filter.
- Setiap proyek tinggal di subfoldernya sendiri di repo ini, misalnya `jendela/`, `pixel-forge/`, `signal-brief/`, atau `spec-smith/`.
- Semua proyek berjalan langsung di browser. Tidak perlu instalasi dan tidak perlu akun.

## Daftar proyek

Semua proyek di bawah ini bisa langsung dibuka di browser:

- [VICE AYAM 3D](https://ayamzbalie.github.io/ayams-repository/vice-ayam-3d/) — game open-world 3D di browser.
- [Ninja Saga](https://ayamzbalie.github.io/ayams-repository/ninja-saga-browser-game/) — game RPG ninja bergaya klasik.
- [Flappy Ayam](https://ayamzbalie.github.io/ayams-repository/flappy-ayam/) — game arcade sederhana.
- [Ayam Vision](https://ayamzbalie.github.io/ayams-repository/ayam-vision/) — deteksi objek langsung dari kamera perangkat.
- [Sisip](https://ayamzbalie.github.io/ayams-repository/sisip/) — simulator CPU out-of-order: rename register, reservation station, ROB, dan prediksi cabang per siklus.
- [Bisik](https://ayamzbalie.github.io/ayams-repository/bisik/) — lab suara mungil di perangkat: segmen suara, spektrogram mel, kuantisasi INT4, dan pencocokan kata DTW.
- [Rambat](https://ayamzbalie.github.io/ayams-repository/rambat/) — papan sinyal pemeriksaan tipe inkremental: edit satu modul, gelombang cek hanya merambat ke dependensinya.
- [Jendela](https://ayamzbalie.github.io/ayams-repository/jendela/) — mesin browser mini: bedah HTML menjadi DOM, gaya, kotak layout, dan query selector.
- [PixelForge](https://ayamzbalie.github.io/ayams-repository/pixel-forge/) — studio sprite 2D prosedural ber-seed dengan animasi, editor piksel, dan ekspor sprite sheet.
- [SignalBrief](https://ayamzbalie.github.io/ayams-repository/signal-brief/) — radar berita yang menyisihkan duplikat dan mengelompokkan topik menjadi briefing.
- [OptiForge](https://ayamzbalie.github.io/ayams-repository/opti-forge/) — lab optimasi kombinatorial yang membandingkan solver eksak dan heuristik.
- [SkillSentry](https://ayamzbalie.github.io/ayams-repository/skill-sentry/) — scanner keamanan skill dan instruksi agent dengan skor risiko dan temuan per baris.
- [SwarmDeck](https://ayamzbalie.github.io/ayams-repository/swarm-deck/) — simulator orkestrasi armada coding agent dengan failover dan pengelolaan kuota.
- [ReplayForge](https://ayamzbalie.github.io/ayams-repository/replay-forge/) — pencarian dan penyusutan trace bug konkurensi yang deterministik.
- [SpecSmith](https://ayamzbalie.github.io/ayams-repository/spec-smith/) — generator SDK dari spesifikasi OpenAPI.
- [HarnessLab](https://ayamzbalie.github.io/ayams-repository/harness-lab/) — simulasi dan penilaian konfigurasi agent harness.
- [ContextSieve](https://ayamzbalie.github.io/ayams-repository/context-sieve/) — penyaring konteks kode untuk coding agent.
- [ContractLab](https://ayamzbalie.github.io/ayams-repository/contract-lab/) — pengujian fungsi JavaScript dengan design-by-contract dan fuzzing.
- [TokenScope](https://ayamzbalie.github.io/ayams-repository/token-scope/) — estimasi token dan perencanaan anggaran konteks model bahasa.

## Menjalankan secara lokal

Untuk meninjau katalog atau mengembangkan proyek tanpa koneksi ke GitHub Pages, sajikan folder repo ini dengan server statis lokal, misalnya:

```bash
python3 -m http.server 8000
```

Lalu buka `http://localhost:8000/` di browser.

Cara ini wajib dipakai untuk proyek yang menggunakan WebAssembly atau
Pyodide (misalnya Jendela, PixelForge, SignalBrief, OptiForge,
SkillSentry, SwarmDeck, ReplayForge, dan HarnessLab). Bila berkas HTML-nya dibuka langsung sebagai `file://`,
browser memblokir pemuatan modul `.wasm` dan berkas pendukungnya karena
kebijakan origin, sehingga halaman tampil tetapi mesinnya tidak jalan.
Menyajikan lewat HTTP lokal menghindari blokir itu tanpa perlu deploy.

## Teknologi yang dipakai

Stack tiap proyek disesuaikan dengan topiknya, antara lain:

| Proyek | Teknologi utama |
| --- | --- |
| VICE AYAM 3D | Three.js |
| Ninja Saga | JavaScript, Canvas |
| Flappy Ayam | JavaScript, Canvas |
| Ayam Vision | TensorFlow.js, COCO-SSD |
| Sisip | Python, Pyodide |
| Bisik | Rust, WebAssembly |
| Rambat | Go, WebAssembly |
| Jendela | C, WebAssembly |
| PixelForge | TypeScript, Canvas |
| SignalBrief | Python, Pyodide |
| OptiForge | C++, WebAssembly |
| SkillSentry | Rust, WebAssembly |
| SwarmDeck | Go, WebAssembly |
| ReplayForge | C, WebAssembly |
| SpecSmith | TypeScript |
| HarnessLab | Python, Pyodide |
| ContextSieve | Vue 3 |
| ContractLab, TokenScope | JavaScript |

Semua hasil akhirnya disajikan sebagai situs statis lewat GitHub Pages. Proyek dengan inti WebAssembly (Bisik, Jendela, Rambat, OptiForge, SkillSentry, SwarmDeck, ReplayForge) memuat berkas `.wasm` yang dikompilasi dari bahasa aslinya, jadi logika intinya tetap ditulis dalam C, C++, Rust, atau Go, bukan JavaScript.

## FAQ dan pemecahan masalah

### Proyek tidak berubah setelah pembaruan

Browser mungkin masih menyimpan versi lama di cache. Muat ulang halaman secara paksa, atau tambahkan parameter versi pada URL, misalnya `?v=2`.

### Proyek WebAssembly atau Pyodide tidak jalan dari berkas lokal

Sajikan repo lewat server HTTP lokal seperti pada bagian "Menjalankan secara lokal", bukan dengan membuka berkas sebagai `file://`.

### Kamera Ayam Vision tidak bisa diakses

Pastikan halaman dibuka lewat HTTPS atau localhost dan izin kamera diberikan di pengaturan browser.

### Tampilan di ponsel terpotong

Coba muat ulang setelah memutar perangkat atau mengatur zoom browser ke 100%, lalu laporkan proyek dan ukuran layarnya lewat issue.

## Proyek terkait

- Suka game di browser? Coba [VICE AYAM 3D](https://ayamzbalie.github.io/ayams-repository/vice-ayam-3d/), [Ninja Saga](https://ayamzbalie.github.io/ayams-repository/ninja-saga-browser-game/), dan [Flappy Ayam](https://ayamzbalie.github.io/ayams-repository/flappy-ayam/).
- Tertarik AI di browser? Lihat [Ayam Vision](https://ayamzbalie.github.io/ayams-repository/ayam-vision/) dan [TokenScope](https://ayamzbalie.github.io/ayams-repository/token-scope/).
- Fokus ke tools developer? Jelajahi [Jendela](https://ayamzbalie.github.io/ayams-repository/jendela/), [PixelForge](https://ayamzbalie.github.io/ayams-repository/pixel-forge/), [SignalBrief](https://ayamzbalie.github.io/ayams-repository/signal-brief/), [OptiForge](https://ayamzbalie.github.io/ayams-repository/opti-forge/), [SwarmDeck](https://ayamzbalie.github.io/ayams-repository/swarm-deck/), [ReplayForge](https://ayamzbalie.github.io/ayams-repository/replay-forge/), [SpecSmith](https://ayamzbalie.github.io/ayams-repository/spec-smith/), [HarnessLab](https://ayamzbalie.github.io/ayams-repository/harness-lab/), [ContextSieve](https://ayamzbalie.github.io/ayams-repository/context-sieve/), dan [ContractLab](https://ayamzbalie.github.io/ayams-repository/contract-lab/).

## Catatan

Karena proyek-proyek di sini mengikuti tren harian, isinya akan terus bertambah dan beragam. Sebagian bersifat eksperimental: tujuannya mencoba ide dan teknologi yang sedang berkembang, lalu mewujudkannya menjadi sesuatu yang bisa langsung dimainkan atau dipakai.
