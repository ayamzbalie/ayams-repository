<!--
# Catatan algoritma

## Kenapa solver eksak mahal

Ketiga masalah di OptiForge adalah NP-hard, jadi tidak ada algoritma
eksak yang cepat untuk semua ukuran. Yang bisa dilakukan adalah memilih
bentuk kemahalan yang paling ramah:

- **Knapsack** — DP atas kapasitas berbiaya O(n · kapasitas). Ini
  pseudo-polynomial: cepat selama kapasitasnya kecil, meledak kalau
  kapasitasnya miliaran.
- **TSP** — Held-Karp berbiaya O(n² · 2ⁿ). Naik dari 10 ke 12 kota saja
  melipatgandakan state yang diperiksa; di 25 kota sudah tidak masuk akal.
- **Assignment** — branch-and-bound memangkas cabang yang batas bawahnya
  sudah kalah dari solusi terbaik sejauh ini. Seberapa banyak yang
  terpangkas bergantung pada struktur biayanya.
<!--## Membaca gap

Gap adalah selisih relatif heuristik terhadap optimum yang terbukti.
Gap 0% berarti heuristik kebetulan optimal pada instance itu — bukan
jaminan untuk instance berikutnya. Karena itu Sapuan Gap lebih jujur
daripada satu contoh: ia menunjukkan rata-rata, ekor terburuk, dan
seberapa sering greedy persis optimal.

## Batasan model

- Instance dibuat dari seed dengan distribusi sederhana (misalnya nilai
  item yang longgar mengikuti beratnya), bukan data dunia nyata.
- Jarak TSP adalah Euclidean yang dibulatkan ke bilangan bulat.
- Ukuran instance dibatasi agar solver eksak selesai seketika di browser:
  maks 24 item, 12 kota, dan 8 pekerja/tugas.
