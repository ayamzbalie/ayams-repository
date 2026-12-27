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
<!--