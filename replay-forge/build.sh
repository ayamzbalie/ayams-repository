#!/bin/sh
# Kompilasi inti C menjadi WebAssembly freestanding (tanpa libc),
# cukup clang + wasm-ld. Hasilnya replay.wasm di folder ini.
set -eu
cd "$(dirname "$0")"
clang --target=wasm32 -nostdlib -O2 -Wall -Wextra \
  -Wl,--no-entry -Wl,--export-dynamic \
  -o replay.wasm src/core.c
echo "replay.wasm: $(wc -c < replay.wasm) byte"
