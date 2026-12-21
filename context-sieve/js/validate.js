// Validasi input agar file raksasa tidak membekukan tab.
export const MAX_CHARS = 2_000_000;
export function validateInput(text) {
  if (!text || !text.trim()) return { ok: false, message: 'Tempel output tool dulu, atau pilih contoh di atas.' };
  if (text.length > MAX_CHARS) return { ok: false, message: 'Input melewati 2 juta karakter. Potong bagian yang relevan saja.' };
  const binary = (text.match(/[\u0000-\u0008\u000e-\u001f]/g) || []).length;
  if (binary > text.length * 0.02) return { ok: false, message: 'Input terdeteksi biner, bukan teks log.' };
  return { ok: true, message: '' };
}
export function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_CHARS) return reject(new Error('File lebih besar dari 2 MB.'));
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ''));
    r.onerror = () => reject(new Error('File gagal dibaca.'));
    r.readAsText(file);
  });
}

export function truncateLongLines(text, max = 4000) {
  return text.split('\n').map(l => l.length > max ? l.slice(0, max) + ' …[baris dipotong]' : l).join('\n');
}
