# Arsitektur

Alur data satu arah di `js/app.js` (Vue 3 Composition API):

raw -> normalizeWhitespace (ansi.js) -> redactSecrets (redactor.js)
    -> dropNoise + dedupeLines (dedupe.js) -> chunkLines (chunker.js)
    -> buildIndex (bm25.js) -> searchIndex + filterResults (query.js)
    -> buildPack (pack.js) -> salin / unduh Markdown

Modul inti tidak bergantung pada Vue sehingga bisa dites dengan Node (`tests/*.test.mjs`).
Estimasi token di tokenizer.js bersifat perkiraan kasar untuk membandingkan sebelum/sesudah.
