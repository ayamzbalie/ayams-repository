#!/usr/bin/env sh
# Membangun mesin Rust menjadi WebAssembly untuk disajikan statis.
set -eu
cd "$(dirname "$0")"
cargo build --manifest-path core/Cargo.toml --release --target wasm32-unknown-unknown
mkdir -p assets
cp core/target/wasm32-unknown-unknown/release/bisik_core.wasm assets/bisik.wasm
ls -lh assets/bisik.wasm
