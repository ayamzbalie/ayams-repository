#!/bin/sh
# Build the C core to WebAssembly. No libc, no imports: the module only
# exposes its memory and the render/relayout/query entry points.
set -e
cd "$(dirname "$0")"
clang --target=wasm32 -nostdlib -O2 -Wall -Wextra \
  -Wl,--no-entry -Wl,--export-all \
  -o jendela.wasm src/jendela.c
ls -l jendela.wasm
