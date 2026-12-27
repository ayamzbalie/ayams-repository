# Kompilasi inti C++ menjadi WebAssembly freestanding (tanpa libc/STL),
# cukup clang++ + wasm-ld. Hasilnya opti.wasm di folder ini.
set -eu
cd "$(dirname "$0")"
CXX="$(command -v clang++ || command -v clang++-23)"
"$CXX" --target=wasm32 -nostdlib -O2 -Wall -Wextra -std=c++17 \
  -fno-exceptions -fno-rtti \
  -Wl,--no-entry -Wl,--export-all \
  -o opti.wasm src/core.cpp
echo "opti.wasm: $(wc -c < opti.wasm) byte"
