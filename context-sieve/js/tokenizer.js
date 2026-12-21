// Tokenizer ringan untuk indeks pencarian dan estimasi token konteks.
const STOP = new Set(('the a an and or of to in is are was were for on with as at by from this that it be not no yes ' +
  'yang dan atau di ke dari ini itu untuk dengan pada adalah tidak ada akan sudah juga bisa karena saat telah').split(' '));
export function tokenize(text) {
  return (String(text ?? '').toLowerCase().match(/[\p{L}\p{N}_][\p{L}\p{N}_.\-/]*/gu) || [])
    .map(t => t.replace(/[.\-/]+$/, '')).filter(t => t.length > 1 && !STOP.has(t));
}
export function estimateTokens(text) {
  const s = String(text ?? '');
  if (!s) return 0;
  // Perkiraan kasar ala tokenizer BPE: kata + tanda baca, log padat lebih boros.
  const words = s.split(/\s+/).filter(Boolean).length;
  const symbols = (s.match(/[^\p{L}\p{N}\s]/gu) || []).length;
  return Math.max(1, Math.round(words * 1.15 + symbols * 0.45));
}
export function formatNumber(n) { return new Intl.NumberFormat('id-ID').format(Math.round(n)); }
