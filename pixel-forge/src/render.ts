import type { Palette, PixelMap } from "./types";

// Gambar peta piksel ke konteks kanvas. flip membalik horizontal
// untuk arah hadap kiri.
export function drawMap(
  ctx: CanvasRenderingContext2D,
  map: PixelMap,
  palette: Palette,
  x: number,
  y: number,
  pixel: number,
  flip = false,
): void {
  const n = map.length;
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const cell = map[row][col];
      if (!cell) continue;
      ctx.fillStyle = palette.colors[cell];
      const drawCol = flip ? n - 1 - col : col;
      ctx.fillRect(x + drawCol * pixel, y + row * pixel, pixel, pixel);
    }
  }
}

export function mapToCanvas(map: PixelMap, palette: Palette, pixel: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = map.length * pixel;
  canvas.height = map.length * pixel;
  const ctx = canvas.getContext("2d");
  if (ctx) drawMap(ctx, map, palette, 0, 0, pixel);
  return canvas;
}
