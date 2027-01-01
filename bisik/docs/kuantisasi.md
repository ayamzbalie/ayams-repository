# Kenapa 4 bit jadi titik manis

Bobot model yang dilatih dalam FP32 memakai 32 bit per parameter. Untuk
model acuan 70 juta parameter itu berarti sekitar 267 MiB, terlalu besar
untuk diunduh dan disimpan di banyak perangkat. Kuantisasi menyimpan
bobot yang sama dalam bit yang lebih sedikit:

| Format | Ukuran acuan | Tingkat nilai |
| --- | ---: | ---: |
| FP32 | 267 MiB | 4,3 miliar |
| INT8 | 66,8 MiB | 256 |
| INT4 | 33,4 MiB | 16 |
| INT2 | 16,7 MiB | 4 |

Di lab ini galat diukur pada fitur log-mel ucapanmu: nilai fitur dipetakan
ke kisi seragam selebar bit yang dipilih, lalu SNR dan galat rerata
dihitung. INT8 hampir tidak mengubah fitur. INT4 mulai terasa tetapi
masih jauh di atas derau rekaman biasa. INT2 meruntuhkan perbedaan halus
antar pita mel, dan di situlah akurasi pengenalan biasanya ikut jatuh.

Model mungil modern berhenti di sekitar 4 bit karena alasan itu: ukuran
turun delapan kali lipat dari FP32, sementara galatnya masih bisa
ditebus dengan kalibrasi dan pelatihan sadar kuantisasi.
