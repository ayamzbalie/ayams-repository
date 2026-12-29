import type { Painter } from "./painter";
import type { Rng } from "./rng";

export interface DrawOptions { accessory: boolean; pattern: boolean }

// Ksatria: helm berumbai, zirah, perisai di kiri, pedang di kanan, jubah.
export function drawKsatria(p: Painter, rng: Rng, opts: DrawOptions): void {
  const plumeTall = rng.int(2, 4);
  const shieldMark = rng.pick(["cross", "dot", "stripe"] as const);
  // Jubah di belakang badan
  p.triangle(7.6, 10, 16.4, 10, 17.6, 21.6, "secondary");
  p.triangle(7.6, 10, 6.4, 21.6, 17.6, 21.6, "secondary");
  // Kaki dan sepatu bot
  p.rect(9, 18, 2.4, 4, "metalDark");
  p.rect(12.6, 18, 2.4, 4, "metalDark");
  p.rect(8.4, 21.6, 3.4, 1.6, "black");
  p.rect(12.2, 21.6, 3.4, 1.6, "black");
  // Torso zirah
  p.rect(8, 11, 8, 7.4, "metal");
  p.rect(8, 11, 8, 1.6, "metalDark");
  p.rect(11.2, 12.6, 1.6, 3.4, "accent");
  p.rect(8, 16.6, 8, 1.4, "secondary");
  p.rect(11.2, 16.6, 1.6, 1.4, "accent");
  if (opts.pattern) { p.set(9.4, 14, "metalDark"); p.set(14.2, 14, "metalDark"); }
  // Lengan
  p.rect(6.2, 11.4, 2, 4.6, "metal");
  p.rect(15.8, 11.4, 2, 4.6, "metal");
  // Perisai kiri
  p.rect(3.4, 12, 4.4, 6.4, "primary");
  p.triangle(3.4, 18.4, 7.8, 18.4, 5.6, 20.8, "primary");
  p.rect(3.4, 12, 4.4, 1, "primaryDark");
  if (shieldMark === "cross") { p.rect(5.1, 13.4, 1, 4.4, "accent"); p.rect(4.1, 14.8, 3, 1, "accent"); }
  if (shieldMark === "dot") p.ellipse(5.6, 15.4, 1.3, 1.3, "accent");
  if (shieldMark === "stripe") p.rect(3.4, 14.8, 4.4, 1.4, "accent");
  // Pedang kanan, bilah ke atas
  p.rect(18.6, 5, 1.4, 7, "white");
  p.triangle(18.6, 5, 20, 5, 19.3, 3.2, "white");
  p.rect(17.8, 12, 3, 1.1, "accent");
  p.rect(18.7, 13.1, 1.2, 2.2, "secondary");
  // Helm
  p.ellipse(12, 7.6, 4.4, 3.8, "metal");
  p.rect(7.6, 7.6, 8.8, 3.6, "metal");
  p.rect(7.6, 10.2, 8.8, 1.1, "metalDark");
  p.rect(9.2, 8.2, 5.6, 1.3, "black");
  p.set(10.2, 8.6, "white"); p.set(13.4, 8.6, "white");
  p.rect(11.5, 9.5, 1, 1.8, "metalDark");
  // Rumbai helm
  if (opts.accessory) {
    for (let i = 0; i < plumeTall; i++) {
      p.rect(11.3, 3.9 - i * 0.9, 1.5, 1.1, i % 2 ? "primary" : "accent");
    }
    p.triangle(12.8, 4.2, 15.6, 5.4, 12.8, 6.2, "primary");
  }
}

// Penyihir: topi kerucut bengkok, janggut, jubah panjang, tongkat berbola.
export function drawPenyihir(p: Painter, rng: Rng, opts: DrawOptions): void {
  const bend = rng.pick([-1.6, 0, 1.6]);
  const orbRole = rng.pick(["accent", "primaryLight"] as const);
  // Tongkat di kanan, di belakang jubah
  p.line(18.6, 21, 17.8, 8, "secondary");
  p.ellipse(17.7, 6.6, 1.9, 1.9, orbRole);
  p.set(17, 5.8, "white");
  // Jubah trapesium
  p.triangle(9.4, 11, 14.6, 11, 17.4, 22.4, "primary");
  p.triangle(9.4, 11, 6.6, 22.4, 17.4, 22.4, "primary");
  p.rect(6.6, 21.2, 10.8, 1.2, "primaryDark");
  p.rect(11.4, 13, 1.2, 8.4, "primaryDark");
  if (opts.pattern) {
    for (const [x, y] of [[9.4, 16], [14.4, 18], [11, 19.6], [15.2, 14.6]] as const) {
      p.set(x, y, "accent"); p.set(x, y - 1, "accent");
    }
  }
  // Sabuk dan sepatu
  p.rect(8.8, 15.4, 6.4, 1.3, "secondary");
  p.rect(11.3, 15.4, 1.4, 1.3, "accent");
  p.rect(8.2, 22.4, 3, 1.2, "black");
  p.rect(12.8, 22.4, 3, 1.2, "black");
  // Lengan dan tangan memegang tongkat
  p.triangle(14.6, 12, 17.6, 14.6, 14.8, 16, "primaryDark");
  p.ellipse(17.4, 14.8, 1.1, 1.1, "skin");
  p.triangle(9.4, 12, 6.8, 15.6, 9.2, 16.4, "primaryDark");
  p.ellipse(7, 16, 1.1, 1.1, "skin");
  // Wajah dan janggut
  p.ellipse(12, 9.6, 3.2, 2.8, "skin");
  p.triangle(9.2, 10.6, 14.8, 10.6, 12, 15.6, "white");
  p.set(10.8, 9.4, "black"); p.set(13.2, 9.4, "black");
  p.rect(9.6, 8.4, 1.6, 0.7, "white"); p.rect(12.8, 8.4, 1.6, 0.7, "white");
  // Topi kerucut
  p.triangle(8.6, 8.2, 15.4, 8.2, 12 + bend, 1.2, "primary");
  p.rect(7.4, 7.8, 9.2, 1.5, "primaryDark");
  p.rect(9.6, 6.6, 4.8, 1.2, "accent");
  if (opts.accessory) p.set(12 + bend, 1.4, "accent");
}
