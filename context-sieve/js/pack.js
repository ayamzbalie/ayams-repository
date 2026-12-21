// Menyusun "context pack": hanya snippet terpilih yang layak masuk konteks agent.
export function buildPack({ title, query, results, statsLine }) {
  const head = [`# Context pack — ${title}`, '', `Query: ${query || '(tanpa query)'}`, statsLine, '',
    'Snippet terpilih dari output tool (output mentah sengaja tidak disertakan):', ''];
  const body = results.map((r, i) =>
    `## Snippet ${i + 1} · baris ${r.startLine}–${r.endLine} · skor ${r.score.toFixed(2)}\n\n\`\`\`\n${r.text}\n\`\`\``);
  return [...head, ...body, '', 'Tugas: jelaskan akar masalah dari snippet di atas dan usulkan perbaikan terkecil.'].join('\n');
}
export function downloadText(filename, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 800);
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch { return false; }
}
