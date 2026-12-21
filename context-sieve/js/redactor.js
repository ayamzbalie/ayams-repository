// Menyensor rahasia yang tidak sengaja ikut di output sebelum masuk konteks agent.
const PATTERNS = [
  [/\b(ghp|gho|github_pat)_[A-Za-z0-9_]{20,}\b/g, '[TOKEN-GITHUB-DISENSOR]'],
  [/\bsk-[A-Za-z0-9_-]{16,}\b/g, '[API-KEY-DISENSOR]'],
  [/\bAKIA[0-9A-Z]{16}\b/g, '[AWS-KEY-DISENSOR]'],
  [/(Bearer\s+)[A-Za-z0-9._\-]{12,}/g, '$1[DISENSOR]'],
  [/((?:password|passwd|secret|api[_-]?key|token)\s*[:=]\s*)[^\s"']+/gi, '$1[DISENSOR]'],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{6,}\b/g, '[JWT-DISENSOR]'],
  [/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, '[EMAIL-DISENSOR]'],
];
export function redactSecrets(text) {
  let count = 0; let out = String(text ?? '');
  for (const [re, rep] of PATTERNS) out = out.replace(re, (...a) => { count++; return rep.replace('$1', a[1] || ''); });
  return { text: out, count };
}
