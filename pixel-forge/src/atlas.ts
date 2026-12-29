import type { Frame, ForgeConfig } from "./types";

// Tata letak sprite sheet: satu baris per animasi, frame berjajar.
// Atlas JSON mengikuti bentuk umum yang dibaca engine 2D.
export interface AtlasRect { x: number; y: number; w: number; h: number }
export interface AtlasEntry extends AtlasRect { anim: string; index: number }

export function layoutSheet(frames: Frame[], size: number, scale: number): {
  width: number; height: number; entries: AtlasEntry[];
} {
  const anims = [...new Set(frames.map((f) => f.anim))];
  const maxFrames = Math.max(...anims.map((a) => frames.filter((f) => f.anim === a).length));
  const cell = size * scale;
  const entries: AtlasEntry[] = frames.map((frame) => ({
    anim: frame.anim,
    index: frame.index,
    x: frame.index * cell,
    y: anims.indexOf(frame.anim) * cell,
    w: cell,
    h: cell,
  }));
  return { width: maxFrames * cell, height: anims.length * cell, entries };
}

export function atlasJson(config: ForgeConfig, frames: Frame[], scale: number, imageName: string): string {
  const layout = layoutSheet(frames, config.size, scale);
  const framesObject: Record<string, unknown> = {};
  for (const entry of layout.entries) {
    framesObject[`${config.archetype}-${entry.anim}-${entry.index}`] = {
      frame: { x: entry.x, y: entry.y, w: entry.w, h: entry.h },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: entry.w, h: entry.h },
      sourceSize: { w: entry.w, h: entry.h },
    };
  }
  return JSON.stringify({
    frames: framesObject,
    meta: {
      app: "PixelForge",
      image: imageName,
      size: { w: layout.width, h: layout.height },
      scale: String(scale),
      archetype: config.archetype,
      palette: config.palette,
      seed: config.seed,
    },
  }, null, 2);
}

export function encodeConfig(config: ForgeConfig): string {
  const parts = [
    config.archetype, config.palette, config.seed, config.size,
    config.accessory ? 1 : 0, config.pattern ? 1 : 0, config.outline ? 1 : 0,
  ];
  return parts.join(".");
}

export function decodeConfig(text: string): Partial<ForgeConfig> | null {
  const parts = text.replace(/^#/, "").split(".");
  if (parts.length !== 7) return null;
  const [archetype, palette, seed, size, accessory, pattern, outline] = parts;
  const sizeNum = Number(size);
  if (![16, 24, 32].includes(sizeNum)) return null;
  return {
    archetype: archetype as ForgeConfig["archetype"],
    palette: palette as ForgeConfig["palette"],
    seed: Number(seed) || 1,
    size: sizeNum as ForgeConfig["size"],
    accessory: accessory === "1",
    pattern: pattern === "1",
    outline: outline === "1",
  };
}
