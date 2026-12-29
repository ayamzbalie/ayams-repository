# Format sprite sheet dan atlas

## Tata letak sheet

Sprite sheet berisi empat baris, satu baris per animasi, dengan urutan:

| Baris | Animasi | Frame |
| --- | --- | --- |
| 0 | `idle` (diam) | 4 |
| 1 | `walk` (jalan) | 4 |
| 2 | `attack` (serang) | 4 |
| 3 | `hurt` (terluka) | 2 |

Setiap sel berukuran `ukuran sprite x skala` piksel. Sheet 24 piksel pada
skala 4x berarti sel 96x96 dan sheet keseluruhan 384x384. Latar sheet
transparan.

## Atlas JSON

Atlas mengikuti bentuk umum yang dibaca engine 2D (Phaser, Godot lewat
plugin, dan sejenisnya):

```json
{
  "frames": {
    "ksatria-walk-0": {
      "frame": { "x": 0, "y": 96, "w": 96, "h": 96 },
      "rotated": false,
      "trimmed": false,
      "spriteSourceSize": { "x": 0, "y": 0, "w": 96, "h": 96 },
      "sourceSize": { "w": 96, "h": 96 }
    }
  },
  "meta": {
    "app": "PixelForge",
    "image": "pixelforge-ksatria-hutan-20261229-sheet.png",
    "size": { "w": 384, "h": 384 },
    "scale": "4",
    "archetype": "ksatria",
    "palette": "hutan",
    "seed": 20261229
  }
}
```

Nama frame berpola `arketipe-animasi-indeks`. Unduh sheet dan atlas pada
skala yang sama supaya koordinatnya cocok.

## Palet .gpl

Ekspor palet menghasilkan berkas `.gpl` (format GIMP Palette) berisi 12
peran warna dengan nama Bahasa Indonesia. Berkas ini bisa diimpor ke GIMP
dan Aseprite untuk melanjutkan penyuntingan di luar peramban.
