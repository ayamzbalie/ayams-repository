# Pipeline Bisik, dari gelombang ke keputusan

1. **Turunkan ke 16 kHz mono.** Rekaman dan unggahan diresample di
   JavaScript; kata contoh memang lahir pada laju ini dari Rust.
2. **Pre-emphasis 0,97** menonjolkan frekuensi tinggi yang mudah hilang
   di mikrofon murah, resep standar front-end ASR.
3. **Frame 25 ms tiap 10 ms**, jendela Hann, FFT 512 titik. Tiap frame
   diringkas menjadi 24 energi pita mel (80 Hz–7,6 kHz) lalu diambil
   log-nya, meniru skala pendengaran manusia yang tidak linear.
4. **VAD energi** memisahkan suara dari senyap dengan ambang adaptif dari
   lantai derau ucapan itu sendiri, bukan angka tetap.
5. **Normalisasi per pita** membuat fitur tidak didominasi volume,
   sebelum dibandingkan.
6. **Kuantisasi** diukur pada fitur yang sama: nilai log-mel dipetakan ke
   kisi 2–8 bit dan galatnya dilaporkan sebagai SNR dan galat rerata.
   Ukuran bobot memakai acuan 70 juta parameter.
7. **DTW** menyelaraskan ucapan uji dengan contoh kata yang tempo-nya
   berbeda, dengan jendela Sakoe-Chiba 25% agar jalur tetap masuk akal.

Yang tidak ada di sini, dengan sengaja: jaringan saraf terlatih, kosakata
besar, dan model bahasa. Lab ini membedah bagian yang bisa dihitung
persis di perangkat, supaya biaya tiap tahap terlihat.
