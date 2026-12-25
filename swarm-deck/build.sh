#!/bin/sh
# Kompilasi inti Go menjadi WebAssembly untuk browser.
# Butuh Go 1.23+ di PATH. Hasilnya swarm.wasm di folder ini,
# plus assets/wasm_exec.js dari distribusi Go yang sama.
set -eu
cd "$(dirname "$0")"
GOOS=js GOARCH=wasm go build -trimpath -ldflags="-s -w" -o swarm.wasm ./src
cp "$(go env GOROOT)/lib/wasm/wasm_exec.js" assets/wasm_exec.js
echo "swarm.wasm: $(wc -c < swarm.wasm) byte"
