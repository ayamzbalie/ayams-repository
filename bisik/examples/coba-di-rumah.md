# Tiga percobaan cepat

1. **Varian melawan contoh.** Tekan "Latih 3 kata contoh", lalu pilih kata
   "buka" dan tekan "Varian suara lain" beberapa kali. Cocokkan tiap
   varian: jarak ke "buka" seharusnya tetap terkecil meski nada bergeser.
2. **Suaramu sendiri.** Latih contoh, lalu rekam dirimu mengucapkan
   "halo", "buka", dan "tutup" bergantian. Pencocokan DTW atas contoh
   sintetis tidak selalu benar untuk suara manusia; perhatikan seberapa
   dekat jarak ketiganya.
3. **Harga bit.** Geser lebar bobot dari INT8 ke INT2 sambil melihat SNR
   fitur. Di INT4 model acuan menyusut ke sekitar 33 MiB; di INT2 galat
   fitur naik tajam. Titik manisnya adalah alasan model mungil modern
   banyak berhenti di 4 bit.
