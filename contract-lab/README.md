# ContractLab

Playground design-by-contract di browser, terinspirasi tren verified code
(anthropics/rattle memuncaki GitHub Trending 20 Desember 2026).

Tulis fungsi JavaScript beserta kontrak `requires(input)` dan
`ensures(input, output)`, lalu ContractLab mengujinya dengan property-based
fuzzing (RNG ber-seed, jadi hasil bisa direproduksi). Jika kontrak dilanggar,
counterexample diperkecil otomatis (shrinking) sampai bentuk paling sederhana.

## Fitur
- 6 preset kontrak, satu di antaranya sengaja bug untuk ditemukan
- Generator: array bilangan, array terurut, bilangan, pasangan, string
- Statistik uji, grafik riwayat, salin counterexample
- Export laporan Markdown, berbagi kontrak lewat tautan (hash URL)
- Semua kode dijalankan lokal di browser

## Struktur
- `index.html` halaman utama
- `css/` base, layout, components, responsive
- `js/core.js` mesin kontrak (murni, tanpa DOM)
- `js/presets.js` preset kontrak
- `js/app.js` antarmuka
- `tests/core.test.mjs` pengujian mesin: `node tests/core.test.mjs`
