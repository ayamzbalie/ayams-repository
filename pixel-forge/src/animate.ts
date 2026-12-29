import { cloneMap } from "./painter";
import type { AnimId, Frame, PixelMap } from "./types";

// Frame animasi diturunkan dari satu peta dasar dengan transformasi
// piksel: geser badan, ayun kaki, condong menyerang, kilat terluka.

function shift(map: PixelMap, dx: number, dy: number): PixelMap {
  const n = map.length;
  const out: PixelMap = Array.from({ length: n }, () => Array(n).fill(null));
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const nx = x + dx;
      const ny = y + dy;
      if (map[y][x] && nx >= 0 && ny >= 0 && nx < n && ny < n) out[ny][nx] = map[y][x];
    }
  }
  return out;
}

// Baris bawah (kaki) digeser berlawanan antara separuh kiri dan kanan.
function legSwing(map: PixelMap, phase: number): PixelMap {
  const n = map.length;
  const legTop = Math.floor(n * 0.78);
  const out = cloneMap(map);
  for (let y = legTop; y < n; y++) {
    for (let x = 0; x < n; x++) out[y][x] = null;
  }
  for (let y = legTop; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!map[y][x]) continue;
      const side = x < n / 2 ? 1 : -1;
      const nx = x + side * phase;
      if (nx >= 0 && nx < n) out[y][nx] = map[y][x];
    }
  }
  return out;
}

// Busur tebasan di depan karakter (menghadap kanan).
function slashArc(map: PixelMap, strength: number): PixelMap {
  const out = cloneMap(map);
  const n = map.length;
  const cx = n * 0.62;
  const cy = n * 0.52;
  const radius = n * (0.3 + strength * 0.08);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dx > 0 && Math.abs(dist - radius) < n * 0.045) out[y][x] = "white";
      else if (dx > 0 && Math.abs(dist - radius) < n * 0.1 && !out[y][x]) out[y][x] = "accent";
    }
  }
  return out;
}

function flash(map: PixelMap): PixelMap {
  return map.map((row) => row.map((cell) => (cell && cell !== "outline" ? "white" : cell)));
}

export function buildFrames(base: PixelMap): Frame[] {
  const frames: Frame[] = [];
  const push = (anim: AnimId, maps: PixelMap[]) =>
    maps.forEach((map, index) => frames.push({ anim, index, map }));

  push("idle", [base, shift(base, 0, -1), base, shift(base, 0, 1)]);
  push("walk", [
    legSwing(base, 1),
    shift(legSwing(base, 0), 0, -1),
    legSwing(base, -1),
    shift(legSwing(base, 0), 0, -1),
  ]);
  push("attack", [
    shift(base, -1, 0),
    slashArc(shift(base, 1, 0), 1),
    slashArc(shift(base, 2, 0), 2),
    base,
  ]);
  push("hurt", [flash(shift(base, -1, 0)), shift(base, 1, 0)]);
  return frames;
}

export function framesOf(frames: Frame[], anim: AnimId): PixelMap[] {
  return frames.filter((f) => f.anim === anim).map((f) => f.map);
}

export const ANIM_LABELS: Record<AnimId, string> = {
  idle: "Diam", walk: "Jalan", attack: "Serang", hurt: "Terluka",
};
