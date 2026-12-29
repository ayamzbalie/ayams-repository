#!/bin/sh
# Bangun bundle browser dari sumber TypeScript di src/.
set -e
cd "$(dirname "$0")"
bun build src/main.ts --outdir dist --target browser --minify
echo "dist/main.js selesai dibangun"
