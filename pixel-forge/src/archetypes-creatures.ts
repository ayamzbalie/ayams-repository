import type { Painter } from "./painter";
import type { Rng } from "./rng";
import type { DrawOptions } from "./archetypes-heroes";

// Slime: badan kubah memantul, kilau, pipi, mahkota atau daun.
export function drawSlime(p: Painter, rng: Rng, opts: DrawOptions): void {
  const wide = rng.int(7, 9);
  const crown = rng.chance(0.55);
  p.ellipse(12, 15.6, wide, 7.2, "primary");
  p.rect(12 - wide, 15.6, wide * 2, 6.4, "primary");
  p.ellipse(12, 21.6, wide - 0.4, 1.4, "primaryDark");
  // Kilau kiri atas
  p.ellipse(8.4, 11.6, 2.2, 1.5, "primaryLight");
  p.set(7.6, 10.8, "white");
  if (opts.pattern) {
    for (const [x, y] of [[16.4, 17.6], [7.8, 18.8], [14.8, 13.4]] as const) {
      p.ellipse(x, y, 1.1, 0.9, "primaryLight");
    }
  }
  // Mata besar dan mulut kecil
  p.ellipse(9.6, 15.8, 1.3, 1.7, "black");
  p.ellipse(14.4, 15.8, 1.3, 1.7, "black");
  p.set(9.2, 15, "white"); p.set(14, 15, "white");
  p.rect(11.2, 18.4, 1.6, 0.8, "black");
  p.ellipse(7.2, 17.8, 1.2, 0.8, "accent");
  p.ellipse(16.8, 17.8, 1.2, 0.8, "accent");
  if (opts.accessory && crown) {
    p.rect(9.8, 6.8, 4.4, 1.8, "accent");
    p.triangle(9.8, 6.8, 11.2, 6.8, 10.5, 4.8, "accent");
    p.triangle(11.3, 6.8, 12.7, 6.8, 12, 4.6, "accent");
    p.triangle(12.8, 6.8, 14.2, 6.8, 13.5, 4.8, "accent");
    p.set(12, 7.6, "secondary");
  } else if (opts.accessory) {
    p.line(12, 8.6, 12, 6.4, "primaryDark");
    p.ellipse(13.8, 6, 2, 1.1, "secondary");
  }
}

// Robot: kepala layar, antena, panel dada menyala, capit, kaki roda.
export function drawRobot(p: Painter, rng: Rng, opts: DrawOptions): void {
  const eyeStyle = rng.pick(["dot", "bar", "heart"] as const);
  // Antena
  p.line(12, 4.4, 12, 2, "metalDark");
  p.ellipse(12, 1.8, 1.2, 1.2, "accent");
  // Kepala dan telinga
  p.rect(6.8, 4.4, 10.4, 7.6, "metal");
  p.rect(5.2, 7, 1.6, 3, "metalDark");
  p.rect(17.2, 7, 1.6, 3, "metalDark");
  p.rect(8.2, 5.8, 7.6, 5, "black");
  if (eyeStyle === "dot") { p.ellipse(10.2, 8.2, 0.9, 1.1, "accent"); p.ellipse(13.8, 8.2, 0.9, 1.1, "accent"); }
  if (eyeStyle === "bar") { p.rect(9.2, 7.8, 2, 0.9, "accent"); p.rect(12.8, 7.8, 2, 0.9, "accent"); }
  if (eyeStyle === "heart") { p.set(9.8, 7.6, "accent"); p.set(10.8, 7.6, "accent"); p.set(10.3, 8.6, "accent"); p.set(13.2, 7.6, "accent"); p.set(14.2, 7.6, "accent"); p.set(13.7, 8.6, "accent"); }
  p.rect(10.8, 9.8, 2.4, 0.7, "primaryLight");
  // Leher dan torso
  p.rect(11, 12, 2, 1.2, "metalDark");
  p.rect(7.6, 13.2, 8.8, 6.2, "primary");
  p.rect(7.6, 13.2, 8.8, 1.2, "primaryDark");
  p.ellipse(12, 16.2, 1.7, 1.7, "accent");
  p.set(11.4, 15.6, "white");
  if (opts.pattern) { p.rect(8.8, 18, 2, 0.8, "primaryDark"); p.rect(13.2, 18, 2, 0.8, "primaryDark"); }
  // Lengan capit
  p.rect(5.4, 13.6, 2, 4.4, "metal");
  p.rect(16.6, 13.6, 2, 4.4, "metal");
  p.triangle(5.4, 18, 7.4, 18, 5.8, 20, "metalDark");
  p.triangle(16.6, 18, 18.6, 18, 18.2, 20, "metalDark");
  // Kaki dan roda
  p.rect(9, 19.4, 2.2, 2.2, "metalDark");
  p.rect(12.8, 19.4, 2.2, 2.2, "metalDark");
  p.ellipse(10.1, 22.2, 1.9, 1.3, "black");
  p.ellipse(13.9, 22.2, 1.9, 1.3, "black");
  p.set(10.1, 22.2, "metal"); p.set(13.9, 22.2, "metal");
  if (opts.accessory) { p.rect(8.2, 4.4, 7.6, 1, "secondary"); }
}
