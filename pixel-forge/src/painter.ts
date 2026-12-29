import type { Cell, PixelMap, Role } from "./types";

// Pelukis grid: semua arketipe digambar dalam ruang desain 24x24,
// lalu dipetakan ke ukuran keluaran 16, 24, atau 32. Koordinat boleh
// pecahan; sel terisi bila pusatnya masuk bentuk.
export class Painter {
  readonly size: number;
  map: PixelMap;

  constructor(size: number) {
    this.size = size;
    this.map = Array.from({ length: size }, () => Array<Cell>(size).fill(null));
  }

  private scale(v: number): number {
    return (v / 24) * this.size;
  }

  set(x: number, y: number, role: Role | null): void {
    const gx = Math.round(this.scale(x));
    const gy = Math.round(this.scale(y));
    if (gx >= 0 && gy >= 0 && gx < this.size && gy < this.size) this.map[gy][gx] = role;
  }

  rect(x: number, y: number, w: number, h: number, role: Role): void {
    for (let gy = 0; gy < this.size; gy++) {
      for (let gx = 0; gx < this.size; gx++) {
        const cx = ((gx + 0.5) / this.size) * 24;
        const cy = ((gy + 0.5) / this.size) * 24;
        if (cx >= x && cx < x + w && cy >= y && cy < y + h) this.map[gy][gx] = role;
      }
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, role: Role): void {
    for (let gy = 0; gy < this.size; gy++) {
      for (let gx = 0; gx < this.size; gx++) {
        const px = ((gx + 0.5) / this.size) * 24;
        const py = ((gy + 0.5) / this.size) * 24;
        const dx = (px - cx) / rx;
        const dy = (py - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.map[gy][gx] = role;
      }
    }
  }

  // Segitiga dari tiga titik (untuk topi kerucut, paruh, ekor).
  triangle(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, role: Role): void {
    const sign = (px: number, py: number, ax: number, ay: number, bx: number, by: number) =>
      (px - bx) * (ay - by) - (ax - bx) * (py - by);
    for (let gy = 0; gy < this.size; gy++) {
      for (let gx = 0; gx < this.size; gx++) {
        const px = ((gx + 0.5) / this.size) * 24;
        const py = ((gy + 0.5) / this.size) * 24;
        const d1 = sign(px, py, x1, y1, x2, y2);
        const d2 = sign(px, py, x2, y2, x3, y3);
        const d3 = sign(px, py, x3, y3, x1, y1);
        const inside = !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
        if (inside) this.map[gy][gx] = role;
      }
    }
  }

  line(x1: number, y1: number, x2: number, y2: number, role: Role): void {
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) * 2 + 1;
    for (let i = 0; i <= steps; i++) {
      this.set(x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, role);
    }
  }
}

export function cloneMap(map: PixelMap): PixelMap {
  return map.map((row) => [...row]);
}

export function countFilled(map: PixelMap): number {
  let n = 0;
  for (const row of map) for (const cell of row) if (cell) n++;
  return n;
}
