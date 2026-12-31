# Rambat

Papan sinyal pemeriksaan tipe inkremental. Setiap modul adalah stasiun,
setiap panggilan fungsi adalah rel. Ubah satu modul, lalu lihat gelombang
pemeriksaan hanya merambat ke modul yang benar-benar bergantung padanya.

## Cara kerja

- Bahasa mini: `fn nama(a: int, b: text) -> bool { return panggilan(a) }`,
  dengan tipe `int`, `text`, dan `bool`.
- Mesin di `core/` (Go) mem-parse semua modul, membangun graf dependensi
  dari panggilan fungsi, dan memeriksa tipe: argumen, tipe kembali, fungsi
  tak dikenal, variabel tak dikenal, dan deklarasi ganda.
- Cache menyimpan sidik jari isi dan sidik jari tanda tangan tiap modul.
  Mengubah badan fungsi hanya memeriksa modul itu; mengubah tanda tangan
  menginvalidasi semua pemanggil secara berantai; modul lain memakai cache.
- Antarmuka menggambar graf sebagai diagram jalur rumah wesel dan menyalakan
  lampu sinyal mengikuti urutan gelombang.

## Menjalankan lokal

```sh
# uji mesin
go test ./core/

# bangun WebAssembly
GOOS=js GOARCH=wasm go build -trimpath -ldflags="-s -w" -o assets/rambat.wasm .
cp "$(go env GOROOT)/lib/wasm/wasm_exec.js" assets/wasm_exec.js

# sajikan folder ini
python3 -m http.server 8000
```

Lalu buka `http://localhost:8000/rambat/` dari akar repositori, atau
`http://localhost:8000/` bila server dijalankan di folder ini.

## Struktur

- `core/parse.go` — tokenizer dan parser bahasa mini
- `core/check.go` — tabel simbol dan pemeriksa tipe
- `core/graph.go` — rel dependensi dan urutan topologis
- `core/engine.go` — cache dan aturan invalidasi inkremental
- `core/main_wasm.go` — jembatan `rambatCheck` / `rambatReset` ke JavaScript
- `assets/presets.js` — tiga codebase contoh dan edit cepatnya
- `assets/graph.js` — gambar diagram jalur SVG
- `assets/app.js` — kendali antarmuka dan laporan gelombang
