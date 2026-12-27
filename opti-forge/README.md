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
<!--