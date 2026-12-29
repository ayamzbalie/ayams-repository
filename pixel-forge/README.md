# PixelForge

Studio sprite 2D prosedural yang berjalan sepenuhnya di peramban. Satu seed
menghasilkan satu karakter piksel: pilih arketipe dan palet, lihat animasinya,
mainkan di panggung diorama, sunting per piksel, lalu ekspor untuk game kamu.

## Isi studio

- Enam arketipe: ksatria, penyihir, slime, robot, ayam, hantu
- Delapan palet peran warna, termasuk retro 4 warna
- Ukuran sprite 16, 24, atau 32 piksel
- Animasi diam, jalan, serang, dan terluka (14 frame) dengan pengatur fps
- Panggung yang bisa dimainkan di empat latar: padang rumput, dungeon,
  pantai senja, salju. Kumpulkan 10 bintang.
- Editor piksel: kuas peran warna, penghapus, cermin horizontal,
  urungkan/ulangi
- Dinding 12 variasi seed dan favorit tersimpan di peramban
- Ekspor sprite sheet PNG (skala 1x sampai 8x), frame dasar PNG,
  atlas JSON, palet .gpl untuk GIMP/Aseprite, dan daftar hex

## Cara kerja

Karakter digambar sebagai peta peran warna (utama, aksen, logam, kulit, dan
seterusnya), bukan hex langsung. Karena itu mengganti palet tidak menggambar
ulang karakter. Seed yang sama selalu menghasilkan karakter yang sama; seed
boleh berupa kata, misalnya nama karaktermu. Konfigurasi tersimpan di hash
URL, jadi tautan yang dibagikan membuka karakter yang sama.

Inti generator ditulis dalam TypeScript di `src/` dan dibundel ke
`dist/main.js` dengan Bun. Tidak ada gambar yang dikirim ke server.

## Menjalankan lokal

```sh
bun test tests/   # pengujian inti
./build.sh        # bangun ulang dist/main.js
python3 -m http.server
# buka http://localhost:8000/pixel-forge/ dari akar repositori
```

Panduan pemakaian ada di `docs/cara-pakai.md`, format atlas di
`docs/format-atlas.md`, dan contoh seed siap coba di `examples/seeds.json`.
