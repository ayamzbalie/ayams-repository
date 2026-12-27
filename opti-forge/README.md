<!--
# OptiForge

Lab optimasi kombinatorial: seberapa jauh heuristik dari jawaban terbaik
yang mungkin?

Greedy itu cepat dan sering benar — tapi tidak selalu. OptiForge menjalankan
solver eksak dan heuristiknya pada instance yang sama untuk tiga masalah
klasik, lalu mengukur selisihnya (gap) secara persis. Semua perhitungan
dilakukan inti C++ yang dikompilasi ke WebAssembly dan berjalan lokal di
browser; JavaScript hanya menggambar hasilnya.

## Cara memakai

1. Pilih masalah: **Knapsack**, **Rute TSP**, **Assignment**, atau
   **Sapuan Gap**.
2. Atur seed dan ukuran instance. Seed yang sama selalu menghasilkan soal
   yang sama, jadi hasil mudah dibagikan dan diulang.
3. Baca kartu statistik: hasil eksak, hasil heuristik, gap persen, dan
   berapa banyak kerja yang dilakukan solver eksak (sel DP, state subset,
   atau simpul pencarian).
4. Salin ringkasan atau unduh JSON untuk diolah lebih lanjut.
<!--## Masalah dan solver

| Masalah | Solver eksak | Heuristik | Yang diukur |
| --- | --- | --- | --- |
| Knapsack 0/1 | Dynamic programming atas kapasitas | Greedy rasio nilai/berat | Nilai total |
| TSP | Held-Karp (DP atas subset) | Nearest-neighbor + 2-opt | Panjang rute |
| Assignment | Branch-and-bound | Greedy bergiliran | Biaya total |

Sapuan Gap menjalankan ratusan instance knapsack sekaligus dan
menghistogramkan gap greedy-nya, karena satu contoh bisa menipu: greedy
yang persis optimal di satu instance bisa terpeleset belasan persen di
instance lain dengan parameter yang sama.
<!--