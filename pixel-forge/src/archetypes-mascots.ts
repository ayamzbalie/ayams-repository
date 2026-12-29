import type { Painter } from "./painter";
import type { Rng } from "./rng";
import type { DrawOptions } from "./archetypes-heroes";

// Ayam petarung: jengger, paruh, sayap, ekor melengkung, kaki cakar.
export function drawAyam(p: Painter, rng: Rng, opts: DrawOptions): void {
  const tailTall = rng.int(3, 5);
  // Ekor di belakang
  for (let i = 0; i < tailTall; i++) {
    p.triangle(6.4, 14.4 - i * 0.6, 2.2 + i * 0.7, 8.6 - i * 0.4, 7.4, 16.4, i % 2 ? "primaryDark" : "primary");
  }
  // Kaki
  p.line(10.4, 19.6, 10.2, 22.6, "accent");
  p.line(13.6, 19.6, 13.8, 22.6, "accent");
  p.line(8.8, 23.2, 11.4, 23.2, "accent");
  p.line(12.4, 23.2, 15, 23.2, "accent");
  // Badan bulat
  p.ellipse(12, 15.4, 6.4, 5.4, "white");
  p.ellipse(12, 17.8, 5.6, 3.2, "primaryLight");
  if (opts.pattern) {
    for (const [x, y] of [[9, 13.4], [15.4, 14.6], [12.6, 12.6]] as const) p.set(x, y, "primary");
  }
  // Sayap
  p.ellipse(11.4, 15.8, 3.4, 2.6, "primary");
  p.ellipse(11, 15.2, 2.4, 1.7, "primaryLight");
  p.line(9.2, 17.2, 13.4, 16.4, "primaryDark");
  // Kepala
  p.ellipse(15.8, 8.6, 3.9, 3.7, "white");
  // Jengger
  p.ellipse(14.2, 4.9, 1.3, 1.6, "accent");
  p.ellipse(16.2, 4.5, 1.4, 1.8, "accent");
  p.ellipse(18, 5.2, 1.2, 1.4, "accent");
  // Paruh dan gelambir
  p.triangle(19.2, 8.2, 22.6, 9.4, 19.2, 10.4, "accent");
  p.ellipse(18.6, 11.6, 1.1, 1.5, "secondary");
  // Mata berani
  p.ellipse(16.8, 8.2, 0.9, 1.1, "black");
  p.set(16.4, 7.6, "white");
  p.line(15.4, 6.8, 17.6, 7.3, "hair");
  if (opts.accessory) {
    // Syal leher
    p.rect(12.6, 11.6, 5.6, 1.5, "secondary");
    p.triangle(13.4, 13.1, 15.4, 13.1, 13.8, 16.4, "secondary");
  }
}

// Hantu: kain berkubah, ujung bawah bergelombang, pipi, pita.
export function drawHantu(p: Painter, rng: Rng, opts: DrawOptions): void {
  const waves = rng.int(3, 4);
  p.ellipse(12, 10.4, 6.8, 6.6, "white");
  p.rect(5.2, 10.4, 13.6, 8.6, "white");
  // Ujung bergelombang: segitiga-segitiga ke bawah
  const step = 13.6 / waves;
  for (let i = 0; i < waves; i++) {
    const x = 5.2 + i * step;
    p.triangle(x, 19, x + step, 19, x + step / 2, 22.4, "white");
  }
  p.ellipse(8.6, 7.6, 2.2, 1.6, "primaryLight");
  if (opts.pattern) {
    for (const [x, y] of [[15.8, 15.6], [8.2, 16.8]] as const) p.set(x, y, "primaryLight");
  }
  // Lengan mungil
  p.ellipse(4.6, 13.6, 1.8, 1.3, "white");
  p.ellipse(19.4, 13.6, 1.8, 1.3, "white");
  // Wajah
  p.ellipse(9.8, 11.4, 1.1, 1.6, "black");
  p.ellipse(14.2, 11.4, 1.1, 1.6, "black");
  p.set(9.4, 10.7, "white"); p.set(13.8, 10.7, "white");
  p.ellipse(12, 14.4, 1, 1.3, "black");
  p.ellipse(7.4, 13.8, 1.3, 0.8, "accent");
  p.ellipse(16.6, 13.8, 1.3, 0.8, "accent");
  if (opts.accessory) {
    // Pita di kepala
    p.triangle(15.6, 5.2, 12.8, 3.4, 13.4, 6.6, "secondary");
    p.triangle(15.6, 5.2, 18.4, 3.4, 17.8, 6.6, "secondary");
    p.ellipse(15.6, 5.2, 1, 1, "accent");
  }
}
