// Riwayat query dan preferensi tersimpan lokal, tanpa server.
const KEY = 'context-sieve-v1';
export function loadPrefs() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
export function savePrefs(prefs) {
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* penyimpanan penuh: abaikan */ }
}
export function pushHistory(history, query) {
  const q = query.trim(); if (!q) return history;
  return [q, ...history.filter(h => h !== q)].slice(0, 8);
}
