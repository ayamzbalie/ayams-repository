# Bisik

Lab suara mungil yang berjalan sepenuhnya di perangkat. Ucapkan, rekam,
atau unggah audio, lalu bedah bagaimana mesin pengenal suara kecil
membacanya: gelombang, segmen suara, spektrogram mel, nada dasar, dan
harga kuantisasi bobot model dari FP32 sampai INT2.

## Yang bisa dicoba

- Tiga kata contoh sintetis (halo, buka, tutup) yang dibuat dengan
  sintesis formant di Rust; tombol varian menggeser nada dan tempo.
- Rekam mikrofon 3 detik atau unggah berkas audio (maksimal 8 detik
  pertama). Semua diproses di tab browser, tidak ada unggahan ke server.
- Geser lebar bobot INT2–INT8: ukuran model acuan 70 juta parameter dan
  galat kuantisasi fitur mel ucapanmu dihitung langsung.
- Latih tiga kata contoh, lalu cocokkan ucapan lain dengan dynamic time
  warping atas fitur log-mel ternormalisasi.

## Mesin

Inti ditulis dalam Rust (`core/`) dan dikompilasi ke WebAssembly tanpa
dependensi eksternal:

- `fft.rs` — FFT radix-2 512 titik dan jendela Hann.
- `mel.rs` — 24 pita mel, jendela 25 ms, hop 10 ms, pre-emphasis 0,97.
- `vad.rs` — deteksi segmen suara dari energi frame dengan ambang adaptif.
- `pitch.rs` — nada dasar median lewat autokorelasi.
- `quant.rs` — ukuran bobot per lebar bit dan galat kuantisasi fitur.
- `synth.rs` — sintesis kata contoh berbasis lintasan formant F1/F2.
- `dtw.rs` — pencocokan urutan fitur dengan jendela Sakoe-Chiba.

JavaScript hanya mengantar sampel mono 16 kHz ke buffer WebAssembly,
menggambar kanvas, dan menangani Web Audio.

## Menjalankan lokal

```sh
# uji mesin
cargo test --manifest-path core/Cargo.toml --release

# bangun WebAssembly
./build.sh

# sajikan folder ini
python3 -m http.server 8000
```

Lalu buka `http://localhost:8000/` dari folder ini, atau
`http://localhost:8000/bisik/` dari akar repositori.

## Batas yang disengaja

Ini lab pipeline, bukan model ASR terlatih: kata contoh bersifat sintetis
dan pencocokan kata memakai DTW klasik atas tiga contoh. Angka ukuran
model memakai acuan 70 juta parameter agar perbandingan antar lebar bit
konkret, bukan klaim tentang satu model tertentu.
