#!/usr/bin/env python3
"""Pemeriksaan statis OptiForge: aset ada, tidak ada copy konteks tugas,
tidak ada emoji di UI, dan lebar mobile dijaga aturan anti-overflow."""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
failures = []

for rel in ["index.html", "assets/styles.css", "assets/app.js",
            "assets/favicon.svg", "src/core.cpp", "build.sh", "opti.wasm"]:
    if not (ROOT / rel).exists():
        failures.append(f"berkas hilang: {rel}")

html = (ROOT / "index.html").read_text()
css = (ROOT / "assets/styles.css").read_text()
js = (ROOT / "assets/app.js").read_text()

for needle in ["opti.wasm", "assets/app.js", "assets/styles.css"]:
    if needle not in html + js:
        failures.append(f"referensi aset tidak ditemukan: {needle}")

banned = ["tuan " + "muda", "tren " + "hari ini", "tugas " + "harian"]
for name, text in [("index.html", html), ("app.js", js), ("styles.css", css)]:
    for word in banned:
        if word in text.lower():
            failures.append(f"copy konteks tugas di {name}: {word}")

emoji = re.compile("[\U0001F300-\U0001FAFF☀-➿]")
for name, text in [("index.html", html), ("app.js", js)]:
    if emoji.search(text):
        failures.append(f"emoji ditemukan di UI: {name}")

for needle in ["min-width:0", "overflow-x:auto", "max-width:100%"]:
    if needle not in css:
        failures.append(f"aturan anti-overflow hilang: {needle}")

if failures:
    print("GAGAL:")
    for f in failures:
        print("-", f)
    sys.exit(1)
print("check_static: semua pemeriksaan lulus")
