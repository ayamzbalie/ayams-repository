import { ANIM_LABELS, buildFrames, framesOf } from "./animate";
import { decodeConfig, encodeConfig } from "./atlas";
import { ARCHETYPES, generate } from "./generate";
import { PALETTES, paletteById } from "./palettes";
import { drawMap } from "./render";
import { seedFromText } from "./rng";
import { GROUND_Y, STAGE_H, STAGE_W, drawBiome, drawStar } from "./scene";
import { DEFAULT_CONFIG } from "./types";
import type { AnimId, BiomeId, ForgeConfig, Frame, PixelMap } from "./types";
import { initEditor } from "./editor";
import { initExport } from "./exporter";
import { initVariations } from "./variations";

export interface ForgeState {
  config: ForgeConfig;
  base: PixelMap;
  edited: PixelMap;
  frames: Frame[];
  biome: BiomeId;
  fps: number;
  playing: boolean;
  refresh: () => void;
  setConfig: (patch: Partial<ForgeConfig>, keepEdits?: boolean) => void;
}

const state: ForgeState = {
  config: { ...DEFAULT_CONFIG },
  base: [],
  edited: [],
  frames: [],
  biome: "padang",
  fps: 8,
  playing: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  refresh: () => {},
  setConfig: () => {},
};

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const fromHash = decodeConfig(window.location.hash);
if (fromHash) Object.assign(state.config, fromHash);

let editorApi: { redraw: () => void; resetEdits: () => void } | null = null;
let variationsApi: { redraw: () => void } | null = null;

function forge(keepEdits = false): void {
  state.base = generate(state.config);
  if (!keepEdits) state.edited = state.base.map((row) => [...row]);
  state.frames = buildFrames(state.edited);
  renderFilmstrip();
  renderArchetypeButtons();
  renderPaletteButtons();
  syncControls();
  editorApi?.redraw();
  variationsApi?.redraw();
  const name = ARCHETYPES.find((a) => a.id === state.config.archetype)?.name ?? "";
  $("hud-name").textContent = name;
  $("seed-display").textContent = String(state.config.seed);
  $("forge-note").textContent =
    `${name} ${state.config.size}x${state.config.size}, palet ${paletteById(state.config.palette).name}, ` +
    `${state.frames.length} frame animasi dari seed ${state.config.seed}.`;
  history.replaceState(null, "", `#${encodeConfig(state.config)}`);
}

state.refresh = () => {
  state.frames = buildFrames(state.edited);
  renderFilmstrip();
};
state.setConfig = (patch, keepEdits = false) => {
  Object.assign(state.config, patch);
  forge(keepEdits);
};

// --- Baki karakter dan palet ---

function renderArchetypeButtons(): void {
  const grid = $("archetype-grid");
  grid.innerHTML = "";
  for (const archetype of ARCHETYPES) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "archetype-btn" + (archetype.id === state.config.archetype ? " is-active" : "");
    const preview = generate({ ...state.config, archetype: archetype.id, size: 24 });
    const canvas = document.createElement("canvas");
    canvas.width = 72; canvas.height = 72;
    const ctx = canvas.getContext("2d");
    if (ctx) drawMap(ctx, preview, paletteById(state.config.palette), 0, 0, 3);
    const name = document.createElement("span");
    name.className = "arch-name"; name.textContent = archetype.name;
    const note = document.createElement("span");
    note.className = "arch-note"; note.textContent = archetype.note;
    button.append(canvas, name, note);
    button.addEventListener("click", () => state.setConfig({ archetype: archetype.id }));
    grid.append(button);
  }
}

function renderPaletteButtons(): void {
  const list = $("palette-list");
  list.innerHTML = "";
  for (const palette of PALETTES) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "palette-btn" + (palette.id === state.config.palette ? " is-active" : "");
    const name = document.createElement("span");
    name.className = "palette-name"; name.textContent = palette.name;
    const swatches = document.createElement("span");
    swatches.className = "palette-swatches";
    for (const role of ["primary", "secondary", "accent", "skin", "metal"] as const) {
      const swatch = document.createElement("span");
      swatch.style.background = palette.colors[role];
      swatches.append(swatch);
    }
    button.append(name, swatches);
    button.addEventListener("click", () => state.setConfig({ palette: palette.id }, true));
    list.append(button);
  }
}

function syncControls(): void {
  ($("seed-input") as HTMLInputElement).value = String(state.config.seed);
  ($("opt-accessory") as HTMLInputElement).checked = state.config.accessory;
  ($("opt-pattern") as HTMLInputElement).checked = state.config.pattern;
  ($("opt-outline") as HTMLInputElement).checked = state.config.outline;
  document.querySelectorAll<HTMLButtonElement>("#size-segmented button").forEach((button) => {
    button.classList.toggle("is-active", Number(button.dataset.size) === state.config.size);
  });
}

$("seed-input").addEventListener("change", () => {
  const value = ($("seed-input") as HTMLInputElement).value;
  state.setConfig({ seed: seedFromText(value) });
});
$("btn-dice").addEventListener("click", () => {
  state.setConfig({ seed: Math.floor(Math.random() * 900000000) + 1 });
});
document.querySelectorAll<HTMLButtonElement>("#size-segmented button").forEach((button) => {
  button.addEventListener("click", () => {
    state.setConfig({ size: Number(button.dataset.size) as ForgeConfig["size"] });
  });
});
$("opt-accessory").addEventListener("change", (e) =>
  state.setConfig({ accessory: (e.target as HTMLInputElement).checked }));
$("opt-pattern").addEventListener("change", (e) =>
  state.setConfig({ pattern: (e.target as HTMLInputElement).checked }));
$("opt-outline").addEventListener("change", (e) =>
  state.setConfig({ outline: (e.target as HTMLInputElement).checked }));
$("biome-select").addEventListener("change", (e) => {
  state.biome = (e.target as HTMLSelectElement).value as BiomeId;
});
$("btn-share").addEventListener("click", async () => {
  const url = `${location.origin}${location.pathname}#${encodeConfig(state.config)}`;
  try {
    await navigator.clipboard.writeText(url);
    $("btn-share").textContent = "Tautan tersalin";
  } catch {
    $("btn-share").textContent = url;
  }
  setTimeout(() => { $("btn-share").textContent = "Salin tautan karakter"; }, 2200);
});

// --- Strip film ---

let filmTick = 0;
function renderFilmstrip(): void {
  const rows = $("film-rows");
  rows.innerHTML = "";
  const palette = paletteById(state.config.palette);
  for (const anim of ["idle", "walk", "attack", "hurt"] as AnimId[]) {
    const row = document.createElement("div");
    row.className = "film-row";
    const label = document.createElement("span");
    label.className = "film-label";
    label.textContent = ANIM_LABELS[anim];
    const cells = document.createElement("div");
    cells.className = "film-cells";
    framesOf(state.frames, anim).forEach((map, index) => {
      const cell = document.createElement("div");
      cell.className = "film-cell";
      cell.dataset.anim = anim;
      cell.dataset.index = String(index);
      const canvas = document.createElement("canvas");
      const pixel = state.config.size === 32 ? 2 : 3;
      canvas.width = state.config.size * pixel;
      canvas.height = state.config.size * pixel;
      const ctx = canvas.getContext("2d");
      if (ctx) drawMap(ctx, map, palette, 0, 0, pixel);
      cell.append(canvas);
      cells.append(cell);
    });
    row.append(label, cells);
    rows.append(row);
  }
}

$("btn-play").addEventListener("click", () => {
  state.playing = !state.playing;
  $("btn-play").textContent = state.playing ? "Jeda" : "Putar";
});
if (!state.playing) $("btn-play").textContent = "Putar";
$("fps").addEventListener("input", (e) => {
  state.fps = Number((e.target as HTMLInputElement).value);
  $("fps-value").textContent = `${state.fps} fps`;
});

// --- Panggung yang bisa dimainkan ---

const stage = $("stage") as unknown as HTMLCanvasElement;
const stageCtx = stage.getContext("2d") as CanvasRenderingContext2D;
const player = { x: 480, y: 0, vy: 0, facing: 1, attackUntil: 0, grounded: true };
const keys = { left: false, right: false };
let stars: { x: number; y: number; taken: boolean }[] = [];
let score = 0;
let wonAt = 0;

function scatterStars(): void {
  stars = Array.from({ length: 10 }, (_, i) => ({
    x: 90 + i * 88 + Math.random() * 30 + (i === 4 ? 90 : 0),
    y: GROUND_Y - 70 - Math.random() * 150,
    taken: false,
  }));
}
scatterStars();

function jump(): void {
  if (player.grounded) {
    player.vy = -13.5;
    player.grounded = false;
  }
}
function attack(): void {
  player.attackUntil = performance.now() + 420;
}

window.addEventListener("keydown", (e) => {
  if ((e.target as HTMLElement).tagName === "INPUT" || (e.target as HTMLElement).tagName === "SELECT") return;
  if (e.key === "ArrowLeft") { keys.left = true; e.preventDefault(); }
  if (e.key === "ArrowRight") { keys.right = true; e.preventDefault(); }
  if (e.key === "ArrowUp" || e.key === " ") { jump(); e.preventDefault(); }
  if (e.key === "x" || e.key === "X") attack();
});
window.addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft") keys.left = false;
  if (e.key === "ArrowRight") keys.right = false;
});

function bindTouch(id: string, down: () => void, up?: () => void): void {
  const el = $(id);
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); down(); });
  if (up) {
    el.addEventListener("pointerup", up);
    el.addEventListener("pointerleave", up);
    el.addEventListener("pointercancel", up);
  }
}
bindTouch("touch-left", () => { keys.left = true; }, () => { keys.left = false; });
bindTouch("touch-right", () => { keys.right = true; }, () => { keys.right = false; });
bindTouch("touch-jump", jump);
bindTouch("touch-attack", attack);

let lastTime = performance.now();
let tick = 0;
function loop(now: number): void {
  const dt = Math.min(50, now - lastTime) / 16.7;
  lastTime = now;
  tick += dt;

  const speed = 4.6 * dt;
  if (keys.left) { player.x -= speed; player.facing = -1; }
  if (keys.right) { player.x += speed; player.facing = 1; }
  player.x = Math.max(16, Math.min(STAGE_W - 16, player.x));
  player.vy += 0.62 * dt;
  player.y += player.vy * dt;
  if (player.y >= 0) { player.y = 0; player.vy = 0; player.grounded = true; }

  const spritePx = state.config.size === 16 ? 7 : state.config.size === 32 ? 4 : 5;
  const spriteH = state.config.size * spritePx;
  const feetY = GROUND_Y + player.y;
  for (const star of stars) {
    if (star.taken) continue;
    const dx = Math.abs(star.x - player.x);
    const dy = Math.abs(star.y - (feetY - spriteH / 2));
    if (dx < 52 && dy < spriteH / 2 + 22) {
      star.taken = true;
      score++;
      $("hud-stars").textContent = `Bintang ${score}/10`;
      if (score >= 10) wonAt = now;
    }
  }
  if (wonAt && now - wonAt > 2600) {
    wonAt = 0;
    score = 0;
    $("hud-stars").textContent = "Bintang 0/10";
    scatterStars();
  }

  drawBiome(stageCtx, state.biome, tick);
  for (const star of stars) if (!star.taken) drawStar(stageCtx, star.x, star.y, 17, tick);

  const moving = keys.left || keys.right;
  const anim: AnimId = now < player.attackUntil ? "attack" : moving ? "walk" : "idle";
  const maps = framesOf(state.frames, anim);
  const frameIndex = Math.floor((now / 1000) * state.fps) % maps.length;
  const shadowW = spriteH * (player.grounded ? 0.62 : 0.4);
  stageCtx.fillStyle = "rgba(43,33,24,0.28)";
  stageCtx.beginPath();
  stageCtx.ellipse(player.x, GROUND_Y + 12, shadowW / 2, 9, 0, 0, Math.PI * 2);
  stageCtx.fill();
  drawMap(
    stageCtx, maps[frameIndex], paletteById(state.config.palette),
    player.x - spriteH / 2, feetY - spriteH, spritePx, player.facing < 0,
  );

  if (wonAt) {
    stageCtx.fillStyle = "rgba(246,236,217,0.94)";
    stageCtx.fillRect(STAGE_W / 2 - 240, 120, 480, 84);
    stageCtx.strokeStyle = "#2b2118";
    stageCtx.lineWidth = 3;
    stageCtx.strokeRect(STAGE_W / 2 - 240, 120, 480, 84);
    stageCtx.fillStyle = "#2b2118";
    stageCtx.font = "700 30px Georgia, serif";
    stageCtx.textAlign = "center";
    stageCtx.fillText("Sepuluh bintang terkumpul.", STAGE_W / 2, 156);
    stageCtx.font = "16px system-ui, sans-serif";
    stageCtx.fillText("Bintang baru disebar lagi sebentar lagi.", STAGE_W / 2, 184);
  }

  // Penanda frame aktif di strip film
  if (state.playing && Math.floor(now / (1000 / state.fps)) !== filmTick) {
    filmTick = Math.floor(now / (1000 / state.fps));
    document.querySelectorAll<HTMLElement>(".film-cell").forEach((cell) => {
      const count = framesOf(state.frames, cell.dataset.anim as AnimId).length;
      cell.classList.toggle("is-current", Number(cell.dataset.index) === filmTick % count);
    });
  }

  requestAnimationFrame(loop);
}

editorApi = initEditor(state);
variationsApi = initVariations(state);
initExport(state);
forge();
requestAnimationFrame(loop);
