// Indeks inverted + peringkat BM25, semangat FTS5 di context-mode,
// tapi murni lokal di browser tanpa server.
import { tokenize } from './tokenizer.js';
export function buildIndex(chunks) {
  const docs = chunks.map(c => { const toks = tokenize(c.text); return { ...c, toks, len: toks.length }; });
  const df = new Map(); const postings = new Map();
  docs.forEach((d, i) => {
    const seen = new Set(d.toks);
    for (const t of seen) { df.set(t, (df.get(t) || 0) + 1); if (!postings.has(t)) postings.set(t, []); postings.get(t).push(i); }
  });
  const avgLen = docs.reduce((a, d) => a + d.len, 0) / Math.max(1, docs.length);
  return { docs, df, postings, avgLen, vocab: df.size };
}
export function searchIndex(index, query, limit = 12) {
  const terms = [...new Set(tokenize(query))];
  if (!terms.length || !index.docs.length) return [];
  const N = index.docs.length, k1 = 1.4, b = 0.72, scores = new Map();
  for (const term of terms) {
    const hits = index.postings.get(term) || [];
    const idf = Math.log(1 + (N - hits.length + 0.5) / (hits.length + 0.5));
    for (const i of hits) {
      const d = index.docs[i];
      const tf = d.toks.filter(t => t === term).length;
      const score = idf * (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * d.len / Math.max(1, index.avgLen)));
      scores.set(i, (scores.get(i) || 0) + score);
    }
  }
  return [...scores.entries()].map(([i, score]) => ({ ...index.docs[i], score, terms }))
    .sort((a, b2) => b2.score - a.score).slice(0, limit);
}
