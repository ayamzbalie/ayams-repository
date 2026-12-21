# ContextSieve — Saring Output Tool untuk Coding Agent

Project tren harian 21 Desember 2026, terinspirasi **context-mode** yang sedang ramai di GitHub Trending:
output tool coding agent disandbox dan diindeks (SQLite FTS5) supaya tidak membanjiri jendela konteks;
agent hanya mengambil snippet yang relevan saat dibutuhkan.

ContextSieve membawa ide itu ke browser, murni lokal:

1. Tempel atau unggah output tool (npm, test, deploy, API) — atau pakai contoh bawaan.
2. Output dibersihkan: kode ANSI dibuang, baris berulang dilipat, baris hiasan dibuang, rahasia disensor.
3. Teks dipecah jadi chunk dan diindeks dengan inverted index + peringkat BM25 (semangat FTS5).
4. Cari dengan query biasa, `+wajib`, `-terlarang`, atau `"frasa persis"`.
5. Centang snippet terbaik, lalu salin/unduh **context pack** Markdown untuk agent.

Stack: Vue 3 (CDN) + modul ES vanilla, tanpa build step, jalan di GitHub Pages.
Semua pemrosesan lokal di browser; tidak ada data yang dikirim ke server.

Live: https://ayamzbalie.github.io/ayams-repository/context-sieve/
