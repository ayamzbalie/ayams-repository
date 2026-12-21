// Membersihkan kode escape ANSI dari output terminal sebelum diindeks.
const ANSI_RE = /[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g;
export function stripAnsi(text) { return String(text ?? '').replace(ANSI_RE, ''); }
export function hasAnsi(text) { ANSI_RE.lastIndex = 0; return ANSI_RE.test(String(text ?? '')); }
export function normalizeWhitespace(text) {
  return stripAnsi(text).replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '');
}
