# Metodologi simulasi

## Dataset tugas

Delapan belas tugas mencakup bugfix, fitur, refactor, testing, keamanan, dokumentasi, migrasi, dan performa. Setiap tugas memiliki kesulitan, ambiguitas, risiko, kebutuhan konteks, kebutuhan perkakas, estimasi token dasar, dan durasi dasar.

## Probabilitas lolos

Probabilitas satu percobaan dihitung dengan fungsi logistik. Faktor penambah: kualitas instruksi (lebih berpengaruh pada tugas ambigu), hooks, memori (sesuai kebutuhan konteks), perkakas (sesuai kebutuhan tool), review manusia, sandbox pada tugas berisiko, dan budget token yang memadai. Faktor pengurang: kesulitan tugas, hook yang terlalu ketat hingga memblokir palsu, dan perkakas berlebihan yang menimbulkan salah pilih. Retry menaikkan peluang total dengan hasil yang makin kecil.

## Biaya dan latensi

Biaya token naik bersama instruksi, memori, perkakas, hooks, dan tracing, serta dibatasi budget per tugas. Latensi turun dengan perkakas yang baik dan persetujuan otomatis, naik dengan hooks, sandbox, dan terutama review manusia. Retry menambah biaya dan waktu secara parsial karena konteks sebelumnya dipakai ulang.

## Risiko keamanan

Risiko dasar tugas dikurangi sandbox, hooks, dan review; akses jaringan dan persetujuan perkakas otomatis menaikkannya.

## Skor gabungan

Skor 0-100 menimbang pass rate 55%, keamanan 20%, efisiensi biaya 15%, dan kecepatan 10%. Grade: S minimal 90, A minimal 82, B minimal 72, C minimal 60, D minimal 48, selain itu E.

## Determinisme

Generator acak di-seed dari konfigurasi. Seed dan konfigurasi yang sama selalu menghasilkan angka yang sama, sehingga perbedaan hasil antar konfigurasi berasal dari konfigurasinya, bukan keberuntungan undian.
