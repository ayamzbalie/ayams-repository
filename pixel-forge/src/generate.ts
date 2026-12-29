import { drawKsatria, drawPenyihir } from "./archetypes-heroes";
import { drawRobot, drawSlime } from "./archetypes-creatures";
import { drawAyam, drawHantu } from "./archetypes-mascots";
import { Painter, cloneMap } from "./painter";
import { Rng } from "./rng";
import type { ArchetypeId, ForgeConfig, PixelMap } from "./types";

export const ARCHETYPES: { id: ArchetypeId; name: string; note: string }[] = [
  { id: "ksatria", name: "Ksatria", note: "helm, perisai, pedang" },
  { id: "penyihir", name: "Penyihir", note: "topi kerucut, tongkat" },
  { id: "slime", name: "Slime", note: "badan kubah memantul" },
  { id: "robot", name: "Robot", note: "kepala layar, capit" },
  { id: "ayam", name: "Ayam", note: "jengger, sayap, ekor" },
  { id: "hantu", name: "Hantu", note: "kain bergelombang" },
];

// Cahaya dari kiri atas: tepi kiri warna utama diterangkan,
// tepi kanan dan bawah digelapkan. Hanya peran yang punya pasangan.
function shade(map: PixelMap): PixelMap {
  const out = cloneMap(map);
  const n = map.length;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const cell = map[y][x];
      if (cell !== "primary" && cell !== "metal") continue;
      const leftEmpty = x === 0 || !map[y][x - 1];
      const rightEmpty = x === n - 1 || !map[y][x + 1];
      const belowEmpty = y === n - 1 || !map[y + 1][x];
      if (cell === "primary") {
        if (leftEmpty) out[y][x] = "primaryLight";
        else if (rightEmpty || belowEmpty) out[y][x] = "primaryDark";
      } else if (rightEmpty || belowEmpty) {
        out[y][x] = "metalDark";
      }
    }
  }
  return out;
}

// Garis luar satu piksel di sekeliling siluet.
export function addOutline(map: PixelMap): PixelMap {
  const out = cloneMap(map);
  const n = map.length;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (map[y][x]) continue;
      const near =
        (x > 0 && map[y][x - 1]) || (x < n - 1 && map[y][x + 1]) ||
        (y > 0 && map[y - 1][x]) || (y < n - 1 && map[y + 1][x]);
      if (near) out[y][x] = "outline";
    }
  }
  return out;
}

export function generate(config: ForgeConfig): PixelMap {
  const rng = new Rng(config.seed * 31 + config.size);
  const painter = new Painter(config.size);
  const opts = { accessory: config.accessory, pattern: config.pattern };
  switch (config.archetype) {
    case "ksatria": drawKsatria(painter, rng, opts); break;
    case "penyihir": drawPenyihir(painter, rng, opts); break;
    case "slime": drawSlime(painter, rng, opts); break;
    case "robot": drawRobot(painter, rng, opts); break;
    case "ayam": drawAyam(painter, rng, opts); break;
    case "hantu": drawHantu(painter, rng, opts); break;
  }
  const shaded = shade(painter.map);
  return config.outline ? addOutline(shaded) : shaded;
}
