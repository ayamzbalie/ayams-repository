// Melipat baris berulang (progress bar, retry, heartbeat) jadi satu baris + hitungan.
export function dedupeLines(lines) {
  const out = []; let removed = 0; let run = 0; let prev = null;
  const flush = () => { if (run > 1) out.push(`  … baris di atas berulang ${run}x`); run = 0; };
  for (const line of lines) {
    const key = line.replace(/\d+(?:\.\d+)?%?/g, '#').trim();
    if (key && key === prev) { run++; removed++; continue; }
    flush(); out.push(line); prev = key; run = 1;
  }
  flush();
  return { lines: out, removed };
}
export function dropNoise(lines) {
  const noise = /^[\s\-=_#*~.·•|/\\]+$/;
  const kept = lines.filter(l => !noise.test(l));
  return { lines: kept, removed: lines.length - kept.length };
}
