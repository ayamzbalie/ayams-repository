import { estimateTokens } from './tokenizer.js';
// Ringkasan penghematan: token mentah vs token yang benar-benar masuk konteks.
export function summarize({ rawText, cleanedText, packText, chunks, vocab, deduped, noise, secrets }) {
  const rawTokens = estimateTokens(rawText);
  const packTokens = estimateTokens(packText);
  return {
    rawLines: rawText ? rawText.split('\n').length : 0,
    rawChars: rawText.length, rawTokens,
    cleanedTokens: estimateTokens(cleanedText), packTokens,
    savedPct: rawTokens ? Math.max(0, Math.round((1 - packTokens / rawTokens) * 100)) : 0,
    chunks, vocab, deduped, noise, secrets,
  };
}
export function verdict(savedPct) {
  if (savedPct >= 90) return 'Saringan sangat efektif — konteks hampir bersih total.';
  if (savedPct >= 70) return 'Penghematan besar, agent fokus ke sinyal saja.';
  if (savedPct >= 40) return 'Lumayan hemat. Coba query lebih spesifik.';
  return 'Masih boros. Persempit query atau kurangi snippet terpilih.';
}
