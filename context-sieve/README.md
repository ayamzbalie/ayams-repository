# ContextSieve — Saring Output Tool untuk Coding Agent

Output tool coding agent sering terlalu besar untuk jendela konteks. ContextSieve
mengindeks output tersebut secara lokal di browser supaya agent hanya mengambil
snippet yang relevan saat dibutuhkan:

1. Tempel atau unggah output tool (npm, test, deploy, API) — atau pakai contoh bawaan.
2. Output dibersihkan: kode ANSI dibuang, baris berulang dilipat, baris hiasan dibuang, rahasia disensor.
3. Teks dipecah jadi chunk dan diindeks dengan inverted index + peringkat BM25.
4. Cari dengan query biasa, `+wajib`, `-terlarang`, atau `"frasa persis"`.
5. Centang snippet terbaik, lalu salin/unduh **context pack** Markdown untuk agent.

Stack: Vue 3 (CDN) + modul ES vanilla, tanpa build step, jalan di GitHub Pages.
Semua pemrosesan lokal di browser; tidak ada data yang dikirim ke server.

Live: https://ayamzbalie.github.io/ayams-repository/context-sieve/
