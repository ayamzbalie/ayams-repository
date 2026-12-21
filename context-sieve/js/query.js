// Query dengan operator sederhana: kata wajib (+), kata terlarang (-), "frasa".
export function parseQuery(raw) {
  const phrases = [...String(raw).matchAll(/"([^"]+)"/g)].map(m => m[1].toLowerCase());
  const rest = String(raw).replace(/"[^"]+"/g, ' ');
  const must = [], mustNot = [], should = [];
  for (const w of rest.split(/\s+/).filter(Boolean)) {
    if (w.startsWith('+')) must.push(w.slice(1).toLowerCase());
    else if (w.startsWith('-')) mustNot.push(w.slice(1).toLowerCase());
    else should.push(w.toLowerCase());
  }
  return { phrases, must, mustNot, should, plain: [...should, ...must, ...phrases].join(' ') };
}
export function filterResults(results, parsed) {
  return results.filter(r => {
    const t = r.text.toLowerCase();
    return parsed.must.every(w => t.includes(w)) && parsed.mustNot.every(w => !t.includes(w)) &&
      parsed.phrases.every(p => t.includes(p));
  });
}
export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function highlight(text, terms) {
  let out = escapeHtml(text);
  for (const term of [...new Set(terms)].slice(0, 12).sort((a, b) => b.length - a.length)) {
    if (term.length < 2) continue;
    out = out.replace(new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'), '<mark>$1</mark>');
  }
  return out;
}
