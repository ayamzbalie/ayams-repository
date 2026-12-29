import { decodeConfig, encodeConfig } from "./atlas";
import { generate } from "./generate";
import { paletteById } from "./palettes";
import { drawMap } from "./render";
import type { ForgeConfig } from "./types";
import type { ForgeState } from "./main";

// Dinding variasi: dua belas seed tetangga untuk dibandingkan sekilas,
// plus favorit yang disimpan di peramban.
const FAVORITE_KEY = "pixel-forge-favorites";

export function initVariations(state: ForgeState): { redraw: () => void } {
  let offset = 0;

  function redraw(): void {
    const grid = document.getElementById("variation-grid") as HTMLElement;
    grid.innerHTML = "";
    const palette = paletteById(state.config.palette);
    for (let i = 0; i < 12; i++) {
      const seed = state.config.seed + offset + i * 7919 + 104729;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "variation-btn";
      button.title = `Pakai seed ${seed}`;
      button.setAttribute("aria-label", `Pakai variasi seed ${seed}`);
      const map = generate({ ...state.config, seed, size: 24 });
      const canvas = document.createElement("canvas");
      canvas.width = 96; canvas.height = 96;
      const ctx = canvas.getContext("2d");
      if (ctx) drawMap(ctx, map, palette, 0, 0, 4);
      button.append(canvas);
      button.addEventListener("click", () => state.setConfig({ seed }));
      grid.append(button);
    }
    renderFavorites();
  }

  function loadFavorites(): string[] {
    try {
      const raw = localStorage.getItem(FAVORITE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  }

  function renderFavorites(): void {
    const list = document.getElementById("favorite-list") as HTMLElement;
    list.innerHTML = "";
    const favorites = loadFavorites();
    if (!favorites.length) {
      const item = document.createElement("li");
      item.textContent = "Belum ada favorit tersimpan.";
      list.append(item);
      return;
    }
    favorites.forEach((encoded, index) => {
      const item = document.createElement("li");
      const load = document.createElement("button");
      load.type = "button";
      load.className = "fav-load";
      load.textContent = encoded;
      load.title = "Muat favorit ini";
      load.addEventListener("click", () => {
        const config = decodeConfig(encoded);
        if (config) state.setConfig(config as Partial<ForgeConfig>);
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Hapus";
      remove.addEventListener("click", () => {
        const next = loadFavorites();
        next.splice(index, 1);
        localStorage.setItem(FAVORITE_KEY, JSON.stringify(next));
        renderFavorites();
      });
      item.append(load, remove);
      list.append(item);
    });
  }

  document.getElementById("btn-variations")?.addEventListener("click", () => {
    offset += 12 * 7919;
    redraw();
  });
  document.getElementById("btn-favorite")?.addEventListener("click", () => {
    const favorites = loadFavorites();
    const encoded = encodeConfig(state.config);
    if (!favorites.includes(encoded)) {
      favorites.unshift(encoded);
      localStorage.setItem(FAVORITE_KEY, JSON.stringify(favorites.slice(0, 24)));
    }
    renderFavorites();
  });

  return { redraw };
}
