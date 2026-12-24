<!--
# ReplayForge

Buru bug konkurensi, putar ulang persis, perkecil buktinya.

Race condition biasanya muncul dan hilang mengikuti jadwal thread dari sistem
operasi, sehingga sulit direproduksi. ReplayForge membuat jadwalnya
deterministik: scheduler memilih aktor berikutnya dari RNG ber-seed, jadi satu
seed adalah satu jadwal lengkap yang selalu bisa diputar ulang dengan hasil
yang sama persis.

## Cara memakai

1. Pilih skenario: transfer saldo, stok inventori, atau counter bersama.
2. Atur seed awal, jumlah run, dan jumlah aktor, lalu sapu seed. Inti simulasi
   menguji ribuan jadwal dan melaporkan berapa yang melanggar invariant.
3. Seed gagal pertama dimuat sebagai replay. Geser scrubber, tekan putar,
   atau klik baris trace untuk melihat state berubah langkah demi langkah.
   Tombol panah kiri/kanan dan spasi juga bekerja.
<!--4. Tekan **Perkecil trace**. Delta debugging membuang langkah pilihan satu per
   satu selama invariant tetap dilanggar, sampai tersisa interleaving kunci
   terpendek. Langkah lain pada trace adalah penuntasan sekuensial: aktor
   diselesaikan satu per satu, sehingga penuntasan itu sendiri tidak
   menciptakan race baru.
5. Salin token replay untuk dibagikan. Siapa pun yang mengimpornya melihat
   kegagalan yang persis sama.

## Format token

```
RF1.<skenario>.<aktor>.<pilihan>
```

Contoh `RF1.0.3.21` berarti skenario 0 (transfer saldo), 3 aktor, dan urutan
pilihan aktor `2` lalu `1`, diteruskan penuntasan sekuensial.
<!--## Skenario dan invariant

| Skenario | Operasi tiap aktor | Invariant |
| --- | --- | --- |
| Transfer saldo | baca A, baca B, tulis A−30, tulis B+30 | total saldo tetap 200 |
| Stok inventori | baca stok, cek > 0, tulis stok−1, catat terjual | terjual tidak melebihi stok awal 5 |
| Counter bersama | baca, tambah di register, tulis, tandai selesai | hasil akhir sama dengan jumlah aktor |

Operasi sengaja tidak atomik: baca dan tulis adalah langkah terpisah, dan di
celah itulah race condition bersembunyi. Jadwal sekuensial murni tidak pernah
melanggar invariant; interleaving yang salah yang melanggarnya.
<!--## Arsitektur

Seluruh logika inti ditulis dalam C dan dikompilasi menjadi WebAssembly
freestanding (tanpa libc):

- `src/rng.h` — RNG splitmix64 deterministik.
- `src/model.h` — state bersama, operasi aktor, invariant checker.
- `src/sim.h` — scheduler ber-seed dan perekaman trace.
- `src/search.h` — penyapuan rentang seed.
- `src/shrink.h` — shrinking trace dengan delta debugging.
- `src/core.c` — ekspor WebAssembly untuk antarmuka.

JavaScript di `assets/app.js` hanya meneruskan masukan dan menggambar hasil;
tidak ada simulasi yang dihitung ulang di sisi JavaScript.
<!--## Build dan tes

Butuh `clang` dengan target `wasm32` dan `wasm-ld`:

```sh
./build.sh
```

Tes inti native dan smoke test WebAssembly:

```sh
gcc -O2 -Wall -o /tmp/test_core tests/test_core.c && /tmp/test_core
node tests/wasm_smoke.mjs
```

Buka `index.html` lewat server statis apa pun (modul WebAssembly tidak bisa
dimuat dari `file://` di sebagian browser).
