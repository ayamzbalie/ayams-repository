# Pengujian SkillSentry

- `cargo test` — tes unit dan integrasi mesin Rust.
- `node tests/wasm-smoke.mjs` — smoke test berkas WebAssembly hasil build.
- `node tests/cek-preset.mjs` — preset contoh lengkap, domain fiktif, tanpa pola kredensial nyata.
- Layout diperiksa pada lebar 360, 390, dan 430 px dengan Chromium headless; tidak ada overflow horizontal.
