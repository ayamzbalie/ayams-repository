#!/usr/bin/env bash
# Bangun mesin Rust menjadi skill_sentry.wasm untuk disajikan statis.
set -euo pipefail
cd "$(dirname "$0")"

export PATH="$HOME/.cargo/bin:$PATH"

cargo build --release --target wasm32-unknown-unknown

cp target/wasm32-unknown-unknown/release/skill_sentry.wasm ./skill_sentry.wasm
echo "Terbangun: skill_sentry.wasm ($(wc -c < skill_sentry.wasm) byte)"
