import assert from 'node:assert';
import { buildIndex, searchIndex } from '../js/bm25.js';
import { chunkLines } from '../js/chunker.js';
const lines = Array.from({length: 60}, (_, i) => `info baris biasa nomor ${i}`);
lines[41] = 'error database connection timeout pool exhausted';
const idx = buildIndex(chunkLines(lines, 10, 2));
const hits = searchIndex(idx, 'database timeout');
assert.ok(hits.length && hits[0].text.includes('timeout'), 'chunk error harus peringkat pertama');
console.log('bm25 ok');
