import { describe, expect, test } from "bun:test";
import { Rng, seedFromText } from "../src/rng";
import { generate, ARCHETYPES } from "../src/generate";
import { buildFrames, framesOf } from "../src/animate";
import { atlasJson, decodeConfig, encodeConfig, layoutSheet } from "../src/atlas";
import { PALETTES, paletteToGpl } from "../src/palettes";
import { countFilled } from "../src/painter";
import { DEFAULT_CONFIG } from "../src/types";

describe("rng", () => {
  test("deterministik untuk seed yang sama", () => {
    const a = new Rng(42);
    const b = new Rng(42);
    expect([a.next(), a.next(), a.int(1, 100)]).toEqual([b.next(), b.next(), b.int(1, 100)]);
  });
  test("seed teks stabil dan angka diteruskan", () => {
    expect(seedFromText("ayam")).toBe(seedFromText("ayam"));
    expect(seedFromText("12345")).toBe(12345);
    expect(seedFromText("ayam")).not.toBe(seedFromText("bebek"));
  });
});

describe("generate", () => {
  test("semua arketipe menghasilkan siluet terisi di tiga ukuran", () => {
    for (const archetype of ARCHETYPES) {
      for (const size of [16, 24, 32] as const) {
        const map = generate({ ...DEFAULT_CONFIG, archetype: archetype.id, size });
        expect(map.length).toBe(size);
        expect(countFilled(map)).toBeGreaterThan(size * size * 0.12);
        expect(countFilled(map)).toBeLessThan(size * size * 0.85);
      }
    }
  });
  test("seed sama hasil sama, seed beda hasil beda", () => {
    const a = generate(DEFAULT_CONFIG);
    const b = generate(DEFAULT_CONFIG);
    const c = generate({ ...DEFAULT_CONFIG, seed: 7 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
  });
  test("tanpa garis luar tidak ada peran outline", () => {
    const map = generate({ ...DEFAULT_CONFIG, outline: false });
    expect(map.flat()).not.toContain("outline");
  });
});

describe("animasi dan atlas", () => {
  test("jumlah frame per animasi", () => {
    const frames = buildFrames(generate(DEFAULT_CONFIG));
    expect(framesOf(frames, "idle").length).toBe(4);
    expect(framesOf(frames, "walk").length).toBe(4);
    expect(framesOf(frames, "attack").length).toBe(4);
    expect(framesOf(frames, "hurt").length).toBe(2);
  });
  test("tata letak sheet dan atlas JSON konsisten", () => {
    const frames = buildFrames(generate(DEFAULT_CONFIG));
    const layout = layoutSheet(frames, 24, 4);
    expect(layout.width).toBe(4 * 24 * 4);
    expect(layout.height).toBe(4 * 24 * 4);
    const atlas = JSON.parse(atlasJson(DEFAULT_CONFIG, frames, 4, "sheet.png"));
    expect(Object.keys(atlas.frames).length).toBe(14);
    expect(atlas.meta.seed).toBe(DEFAULT_CONFIG.seed);
  });
  test("konfigurasi bolak-balik lewat hash", () => {
    expect(decodeConfig(encodeConfig(DEFAULT_CONFIG))).toEqual(DEFAULT_CONFIG);
    expect(decodeConfig("rusak")).toBeNull();
  });
});

describe("palet", () => {
  test("delapan palet, semua peran terisi hex", () => {
    expect(PALETTES.length).toBe(8);
    for (const palette of PALETTES) {
      for (const hex of Object.values(palette.colors)) expect(hex).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
  test("ekspor .gpl memuat nama dan baris RGB", () => {
    const gpl = paletteToGpl(PALETTES[0]);
    expect(gpl).toContain("Name: PixelForge Hutan");
    expect(gpl.split("\n").length).toBeGreaterThan(14);
  });
});
