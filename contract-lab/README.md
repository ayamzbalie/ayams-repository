# ContractLab

Playground design-by-contract di browser, terinspirasi tren verified code
(anthropics/rattle memuncaki GitHub Trending 20 Desember 2026).

Tulis fungsi JavaScript beserta kontrak `requires(input)` dan
`ensures(input, output)`, lalu ContractLab mengujinya dengan property-based
fuzzing (RNG ber-seed, jadi hasil bisa direproduksi). Jika kontrak dilanggar,
counterexample diperkecil otomatis (shrinking) sampai bentuk paling sederhana.

## Fitur
- 6 preset kontrak, satu di antaranya sengaja bug untuk ditemukan
