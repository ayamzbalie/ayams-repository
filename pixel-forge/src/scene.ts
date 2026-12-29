import type { BiomeId } from "./types";

// Latar diorama empat biome, digambar dengan bentuk piksel besar
// supaya serasi dengan sprite. groundY adalah garis tanah.
export const STAGE_W = 960;
export const STAGE_H = 420;
export const GROUND_Y = 352;

function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function pine(ctx: CanvasRenderingContext2D, x: number, base: number, h: number, color: string): void {
  ctx.fillStyle = color;
  for (let i = 0; i < 3; i++) {
    const w = h * (0.62 - i * 0.16);
    const y = base - (h / 3) * i;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.lineTo(x + w / 2, y);
    ctx.lineTo(x, y - h / 2.4);
    ctx.closePath();
    ctx.fill();
  }
  rect(ctx, x - 5, base - 6, 10, 14, "#5d4028");
}

export function drawBiome(ctx: CanvasRenderingContext2D, biome: BiomeId, tick: number): void {
  if (biome === "padang") {
    rect(ctx, 0, 0, STAGE_W, STAGE_H, "#a8d8ea");
    circle(ctx, 838, 66, 34, "#f7c948");
    circle(ctx, 838, 66, 44, "rgba(247,201,72,0.25)");
    for (const [x, y, s] of [[130, 62, 1], [430, 44, 0.7], [660, 88, 0.85]] as const) {
      const drift = ((tick * 0.12 * s + x) % (STAGE_W + 220)) - 110;
      circle(ctx, drift, y, 26 * s, "#ffffff");
      circle(ctx, drift + 30 * s, y + 6 * s, 20 * s, "#ffffff");
      circle(ctx, drift - 30 * s, y + 8 * s, 18 * s, "#ffffff");
    }
    ctx.fillStyle = "#7fb069";
    ctx.beginPath(); ctx.ellipse(180, GROUND_Y + 30, 340, 110, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#659a52";
    ctx.beginPath(); ctx.ellipse(780, GROUND_Y + 36, 380, 120, 0, Math.PI, 0); ctx.fill();
    rect(ctx, 0, GROUND_Y, STAGE_W, STAGE_H - GROUND_Y, "#588c46");
    rect(ctx, 0, GROUND_Y, STAGE_W, 10, "#6fae5f");
    for (let x = 26; x < STAGE_W; x += 74) {
      rect(ctx, x, GROUND_Y - 34, 8, 36, "#8a5a33");
    }
    rect(ctx, 0, GROUND_Y - 28, STAGE_W, 6, "#a06a3d");
    for (const [x, c] of [[70, "#e56aa0"], [250, "#f7c948"], [520, "#ffffff"], [730, "#e56aa0"], [900, "#f7c948"]] as const) {
      rect(ctx, x, GROUND_Y - 12, 4, 12, "#3e7d3a");
      circle(ctx, x + 2, GROUND_Y - 16, 6, c);
    }
  } else if (biome === "dungeon") {
    rect(ctx, 0, 0, STAGE_W, STAGE_H, "#23232e");
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 12; col++) {
        const x = col * 82 + (row % 2 ? -40 : 0);
        rect(ctx, x + 3, row * 40 + 3, 76, 34, row % 2 ? "#2e2e3c" : "#333344");
      }
    }
    for (const x of [120, 480, 840]) {
      rect(ctx, x - 4, 118, 8, 34, "#5d4028");
      const flicker = Math.sin(tick * 0.35 + x) * 3;
      circle(ctx, x, 104 + flicker * 0.4, 17, "rgba(247,122,62,0.3)");
      circle(ctx, x, 106 + flicker * 0.4, 10, "#f07a3e");
      circle(ctx, x, 110, 5, "#f7c948");
    }
    rect(ctx, 0, GROUND_Y, STAGE_W, STAGE_H - GROUND_Y, "#1a1a22");
    for (let x = 0; x < STAGE_W; x += 96) rect(ctx, x + 3, GROUND_Y + 4, 90, 26, "#26262f");
    rect(ctx, 0, GROUND_Y, STAGE_W, 6, "#45455c");
  } else if (biome === "pantai") {
    const bands = ["#f2a65a", "#ee8a52", "#e56a4e", "#c94f5e"];
    bands.forEach((color, i) => rect(ctx, 0, i * 62, STAGE_W, 62, color));
    circle(ctx, 480, 238, 58, "#f7d154");
    rect(ctx, 0, 248, STAGE_W, 104, "#2a7a8c");
    for (let i = 0; i < 14; i++) {
      const x = ((i * 137 + tick * (0.6 + (i % 3) * 0.3)) % (STAGE_W + 80)) - 40;
      rect(ctx, x, 262 + (i % 4) * 20, 44, 5, "rgba(253,240,226,0.65)");
    }
    rect(ctx, 0, GROUND_Y, STAGE_W, STAGE_H - GROUND_Y, "#e8cf9e");
    rect(ctx, 0, GROUND_Y, STAGE_W, 8, "#f4e2b8");
    pine(ctx, 92, GROUND_Y + 4, 130, "#2c5a4a");
    pine(ctx, 878, GROUND_Y + 4, 104, "#2c5a4a");
  } else {
    rect(ctx, 0, 0, STAGE_W, STAGE_H, "#cfe4f2");
    circle(ctx, 120, 62, 30, "#fdf6e0");
    ctx.fillStyle = "#a9c8de";
    ctx.beginPath(); ctx.ellipse(240, GROUND_Y + 20, 360, 130, 0, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.ellipse(760, GROUND_Y + 26, 380, 140, 0, Math.PI, 0); ctx.fill();
    pine(ctx, 110, GROUND_Y + 2, 150, "#2e5a50");
    pine(ctx, 200, GROUND_Y + 2, 104, "#35705f");
    pine(ctx, 820, GROUND_Y + 2, 138, "#2e5a50");
    pine(ctx, 905, GROUND_Y + 2, 96, "#35705f");
    rect(ctx, 0, GROUND_Y, STAGE_W, STAGE_H - GROUND_Y, "#eef5fa");
    rect(ctx, 0, GROUND_Y, STAGE_W, 8, "#ffffff");
    for (let i = 0; i < 60; i++) {
      const x = (i * 167 + tick * (0.5 + (i % 4) * 0.22)) % STAGE_W;
      const y = (i * 89 + tick * (0.8 + (i % 3) * 0.35)) % GROUND_Y;
      rect(ctx, x, y, 4, 4, "rgba(255,255,255,0.9)");
    }
  }
}

export function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, tick: number): void {
  const bob = Math.sin(tick * 0.08 + x * 0.05) * 4;
  ctx.fillStyle = "#f7c948";
  ctx.strokeStyle = "#8a5a00";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const px = x + Math.cos(angle) * radius;
    const py = y + bob + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}
