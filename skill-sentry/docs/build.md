# Membangun dan menjalankan secara lokal

Mesin pemindai ditulis dalam Rust dan dikompilasi ke WebAssembly mentah, tanpa bundler JavaScript.

## Build WebAssembly

```bash
rustup target add wasm32-unknown-unknown
./build.sh
```

`build.sh` menjalankan `cargo build --release --target wasm32-unknown-unknown` lalu menyalin hasilnya ke `skill_sentry.wasm` di folder ini.

## Menjalankan

Halaman harus disajikan lewat HTTP agar berkas WebAssembly bisa dimuat:

```bash
python3 -m http.server 8000
```

Lalu buka `http://localhost:8000/skill-sentry/` dari root repositori, atau sajikan folder ini langsung dan buka `http://localhost:8000/`.

## Pengujian

```bash
cargo test
node tests/wasm-smoke.mjs
node tests/cek-preset.mjs
```
