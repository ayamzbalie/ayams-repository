import type { Palette, PaletteId, Role } from "./types";

// Delapan palet dengan peran warna yang sama. primary adalah warna badan
// utama, secondary pakaian/aksen besar, accent detail kecil yang mencolok.
export const PALETTES: Palette[] = [
  { id: "hutan", name: "Hutan", colors: { outline: "#1e2b1a", primary: "#3e7d3a", primaryDark: "#2c5a2a", primaryLight: "#6fae5f", secondary: "#8a5a33", accent: "#e8b93e", skin: "#f2c79b", hair: "#4a3220", metal: "#b9c4c9", metalDark: "#7d8b91", white: "#f7f3e8", black: "#1c1c1c" } },
  { id: "senja", name: "Senja", colors: { outline: "#33182b", primary: "#c94f30", primaryDark: "#96371f", primaryLight: "#e8835a", secondary: "#5b3a6e", accent: "#f2c14e", skin: "#f0bd93", hair: "#2e1a2e", metal: "#c9b8c4", metalDark: "#8f7d8c", white: "#fdf0e2", black: "#241722" } },
  { id: "laut", name: "Laut", colors: { outline: "#0f2b3a", primary: "#1f7a8c", primaryDark: "#155e6e", primaryLight: "#4fa8b8", secondary: "#e0d6b8", accent: "#f2784b", skin: "#eebd93", hair: "#17384a", metal: "#c3d4d8", metalDark: "#84a0a8", white: "#f4fbfb", black: "#12262e" } },
  { id: "permen", name: "Permen", colors: { outline: "#4a1f3d", primary: "#e56aa0", primaryDark: "#c04a7e", primaryLight: "#f49ac0", secondary: "#7ec8c0", accent: "#f7d154", skin: "#ffd9b8", hair: "#8c4a9e", metal: "#e8d8e4", metalDark: "#b49ab0", white: "#fff7fb", black: "#33202c" } },
  { id: "dungeon", name: "Dungeon", colors: { outline: "#14141c", primary: "#5a5f7a", primaryDark: "#3f435c", primaryLight: "#848aa8", secondary: "#6e3b3b", accent: "#d9a441", skin: "#d9b48f", hair: "#26262e", metal: "#aeb6c4", metalDark: "#6e7688", white: "#e8e6da", black: "#101016" } },
  { id: "salju", name: "Salju", colors: { outline: "#24344a", primary: "#7fb2d9", primaryDark: "#5a8ab5", primaryLight: "#b3d4ee", secondary: "#c44b4b", accent: "#f2c14e", skin: "#f4cfa8", hair: "#5a4632", metal: "#d4e2ea", metalDark: "#93a9b8", white: "#ffffff", black: "#1e2a38" } },
  { id: "api", name: "Api", colors: { outline: "#2e1208", primary: "#d9481f", primaryDark: "#a83212", primaryLight: "#f07a3e", secondary: "#3a3a42", accent: "#f7c948", skin: "#eebd93", hair: "#1f1f24", metal: "#c9c2b8", metalDark: "#8c8578", white: "#fdf3e3", black: "#1c100a" } },
  { id: "retro", name: "Retro 4 Warna", colors: { outline: "#0f380f", primary: "#306230", primaryDark: "#0f380f", primaryLight: "#8bac0f", secondary: "#9bbc0f", accent: "#e0f8d0", skin: "#9bbc0f", hair: "#0f380f", metal: "#8bac0f", metalDark: "#306230", white: "#e0f8d0", black: "#0f380f" } },
];

export function paletteById(id: PaletteId): Palette {
  return PALETTES.find((p) => p.id === id) ?? PALETTES[0];
}

export const ROLE_LABELS: Record<Role, string> = {
  outline: "Garis luar", primary: "Utama", primaryDark: "Utama gelap",
  primaryLight: "Utama terang", secondary: "Kedua", accent: "Aksen",
  skin: "Kulit", hair: "Rambut", metal: "Logam", metalDark: "Logam gelap",
  white: "Putih", black: "Hitam",
};

// Format .gpl yang dibaca GIMP dan Aseprite.
export function paletteToGpl(palette: Palette): string {
  const lines = [`GIMP Palette`, `Name: PixelForge ${palette.name}`, `Columns: 4`, `#`];
  for (const [role, hex] of Object.entries(palette.colors)) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    lines.push(`${r} ${g} ${b} ${ROLE_LABELS[role as Role]}`);
  }
  return lines.join("\n") + "\n";
}
