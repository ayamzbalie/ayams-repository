// Memecah output besar menjadi chunk baris dengan overlap agar konteks
// di sekitar hasil pencarian tidak terpotong.
export function chunkLines(lines, size = 14, overlap = 3) {
  const chunks = [];
  if (!lines.length) return chunks;
  const step = Math.max(1, size - overlap);
  for (let start = 0; start < lines.length; start += step) {
    const slice = lines.slice(start, start + size);
    chunks.push({ id: chunks.length, startLine: start + 1, endLine: start + slice.length, text: slice.join('\n') });
    if (start + size >= lines.length) break;
  }
  return chunks;
}
export function severityOf(text) {
  if (/\b(fatal|panic|error|failed|exception|traceback)\b/i.test(text)) return 'error';
  if (/\b(warn|warning|deprecated|retry)\b/i.test(text)) return 'warn';
  if (/\b(pass|passed|success|ok|done|built)\b/i.test(text)) return 'ok';
  return 'info';
}
