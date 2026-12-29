// Tipe inti PixelForge. Peta piksel menyimpan peran warna, bukan hex,
// supaya satu karakter bisa diganti palet tanpa digambar ulang.

export type Role =
  | "outline" | "primary" | "primaryDark" | "primaryLight"
  | "secondary" | "accent" | "skin" | "hair"
  | "metal" | "metalDark" | "white" | "black";

export type Cell = Role | null;
export type PixelMap = Cell[][];

export type ArchetypeId = "ksatria" | "penyihir" | "slime" | "robot" | "ayam" | "hantu";
export type PaletteId = "hutan" | "senja" | "laut" | "permen" | "dungeon" | "salju" | "api" | "retro";
export type BiomeId = "padang" | "dungeon" | "pantai" | "salju";
export type AnimId = "idle" | "walk" | "attack" | "hurt";

export interface ForgeConfig {
  archetype: ArchetypeId;
  palette: PaletteId;
  seed: number;
  size: 16 | 24 | 32;
  accessory: boolean;
  pattern: boolean;
  outline: boolean;
}

export interface Palette {
  id: PaletteId;
  name: string;
  colors: Record<Role, string>;
}

export interface Frame {
  anim: AnimId;
  index: number;
  map: PixelMap;
}

export const DEFAULT_CONFIG: ForgeConfig = {
  archetype: "ksatria",
  palette: "hutan",
  seed: 20261229,
  size: 24,
  accessory: true,
  pattern: true,
  outline: true,
};
