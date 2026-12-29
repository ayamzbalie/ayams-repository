import { atlasJson, layoutSheet } from "./atlas";
import { paletteById, paletteToGpl } from "./palettes";
import { drawMap } from "./render";
import type { ForgeState } from "./main";

// Ekspor: sprite sheet PNG, frame dasar PNG, atlas JSON, palet .gpl,
// dan daftar hex. Semua dibuat lokal dari kanvas dan Blob.
function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function note(text: string): void {
  const el = document.getElementById("export-note");
  if (el) el.textContent = text;
}

export function initExport(state: ForgeState): void {
  const scaleSelect = document.getElementById("export-scale") as HTMLSelectElement;
  const baseName = () =>
    `pixelforge-${state.config.archetype}-${state.config.palette}-${state.config.seed}`;

  document.getElementById("exp-sheet")?.addEventListener("click", () => {
    const scale = Number(scaleSelect.value);
    const layout = layoutSheet(state.frames, state.config.size, scale);
    const canvas = document.createElement("canvas");
    canvas.width = layout.width;
    canvas.height = layout.height;
    const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
    const palette = paletteById(state.config.palette);
    state.frames.forEach((frame, i) => {
      const entry = layout.entries[i];
      drawMap(ctx, frame.map, palette, entry.x, entry.y, scale);
    });
    canvas.toBlob((blob) => {
      if (blob) {
        download(blob, `${baseName()}-sheet.png`);
        note(`Sheet ${layout.width}x${layout.height} piksel diunduh, skala ${scale}x.`);
      }
    }, "image/png");
  });

  document.getElementById("exp-frame")?.addEventListener("click", () => {
    const scale = Number(scaleSelect.value);
    const canvas = document.createElement("canvas");
    canvas.width = state.config.size * scale;
    canvas.height = state.config.size * scale;
    const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
    drawMap(ctx, state.edited, paletteById(state.config.palette), 0, 0, scale);
    canvas.toBlob((blob) => {
      if (blob) {
        download(blob, `${baseName()}.png`);
        note(`Frame dasar ${canvas.width}x${canvas.height} piksel diunduh.`);
      }
    }, "image/png");
  });

  document.getElementById("exp-atlas")?.addEventListener("click", () => {
    const scale = Number(scaleSelect.value);
    const json = atlasJson(state.config, state.frames, scale, `${baseName()}-sheet.png`);
    download(new Blob([json], { type: "application/json" }), `${baseName()}-atlas.json`);
    note("Atlas JSON diunduh; nama frame mengikuti pola arketipe-animasi-indeks.");
  });

  document.getElementById("exp-gpl")?.addEventListener("click", () => {
    const palette = paletteById(state.config.palette);
    download(new Blob([paletteToGpl(palette)], { type: "text/plain" }), `pixelforge-${palette.id}.gpl`);
    note(`Palet ${palette.name} diunduh sebagai .gpl untuk GIMP dan Aseprite.`);
  });

  document.getElementById("exp-hex")?.addEventListener("click", async () => {
    const palette = paletteById(state.config.palette);
    const text = Object.entries(palette.colors)
      .map(([role, hex]) => `${role} ${hex}`)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      note(`Dua belas hex palet ${palette.name} tersalin ke papan klip.`);
    } catch {
      note(text);
    }
  });
}
