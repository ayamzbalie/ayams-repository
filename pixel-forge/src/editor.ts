import { ROLE_LABELS, paletteById } from "./palettes";
import { drawMap } from "./render";
import type { Cell, Role } from "./types";
import type { ForgeState } from "./main";

// Editor piksel: kuas peran warna, penghapus, cermin horizontal,
// urungkan/ulangi. Edit menimpa peta hasil generator.
const ROLES: Role[] = [
  "outline", "primary", "primaryDark", "primaryLight",
  "secondary", "accent", "skin", "hair",
  "metal", "metalDark", "white", "black",
];

export function initEditor(state: ForgeState): { redraw: () => void; resetEdits: () => void } {
  const canvas = document.getElementById("editor") as HTMLCanvasElement;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  let tool: "paint" | "erase" = "paint";
  let mirror = false;
  let role: Role = "accent";
  let painting = false;
  const undoStack: string[] = [];
  const redoStack: string[] = [];

  function redraw(): void {
    const size = state.config.size;
    const pixel = canvas.width / size;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawMap(ctx, state.edited, paletteById(state.config.palette), 0, 0, pixel);
    ctx.strokeStyle = "rgba(43,33,24,0.18)";
    ctx.lineWidth = 1;
    for (let i = 1; i < size; i++) {
      ctx.beginPath(); ctx.moveTo(i * pixel, 0); ctx.lineTo(i * pixel, canvas.height); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * pixel); ctx.lineTo(canvas.width, i * pixel); ctx.stroke();
    }
    renderRoles();
  }

  function renderRoles(): void {
    const grid = document.getElementById("role-grid") as HTMLElement;
    grid.innerHTML = "";
    const palette = paletteById(state.config.palette);
    for (const item of ROLES) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "role-btn" + (item === role && tool === "paint" ? " is-active" : "");
      const swatch = document.createElement("span");
      swatch.className = "role-swatch";
      swatch.style.background = palette.colors[item];
      const label = document.createElement("span");
      label.className = "role-name";
      label.textContent = ROLE_LABELS[item];
      button.append(swatch, label);
      button.addEventListener("click", () => { role = item; tool = "paint"; syncTools(); redraw(); });
      grid.append(button);
    }
  }

  function syncTools(): void {
    document.getElementById("tool-paint")?.classList.toggle("is-active", tool === "paint");
    document.getElementById("tool-erase")?.classList.toggle("is-active", tool === "erase");
    const mirrorBtn = document.getElementById("tool-mirror");
    mirrorBtn?.classList.toggle("is-active", mirror);
    mirrorBtn?.setAttribute("aria-pressed", String(mirror));
  }

  function snapshot(): string {
    return JSON.stringify(state.edited);
  }

  function applySnapshot(text: string): void {
    state.edited = JSON.parse(text) as Cell[][];
    state.refresh();
    redraw();
  }

  function paintAt(event: PointerEvent): void {
    const rect = canvas.getBoundingClientRect();
    const size = state.config.size;
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * size);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * size);
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const value: Cell = tool === "erase" ? null : role;
    state.edited[y][x] = value;
    if (mirror) state.edited[y][size - 1 - x] = value;
    state.refresh();
    redraw();
  }

  canvas.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    undoStack.push(snapshot());
    if (undoStack.length > 60) undoStack.shift();
    redoStack.length = 0;
    painting = true;
    paintAt(event);
  });
  canvas.addEventListener("pointermove", (event) => { if (painting) paintAt(event); });
  canvas.addEventListener("pointerup", () => { painting = false; });
  canvas.addEventListener("pointercancel", () => { painting = false; });

  document.getElementById("tool-paint")?.addEventListener("click", () => { tool = "paint"; syncTools(); redraw(); });
  document.getElementById("tool-erase")?.addEventListener("click", () => { tool = "erase"; syncTools(); redraw(); });
  document.getElementById("tool-mirror")?.addEventListener("click", () => { mirror = !mirror; syncTools(); });
  document.getElementById("tool-undo")?.addEventListener("click", () => {
    const previous = undoStack.pop();
    if (previous) { redoStack.push(snapshot()); applySnapshot(previous); }
  });
  document.getElementById("tool-redo")?.addEventListener("click", () => {
    const next = redoStack.pop();
    if (next) { undoStack.push(snapshot()); applySnapshot(next); }
  });

  function resetEdits(): void {
    undoStack.push(snapshot());
    state.edited = state.base.map((row) => [...row]);
    state.refresh();
    redraw();
  }
  document.getElementById("tool-reset")?.addEventListener("click", resetEdits);

  syncTools();
  return { redraw, resetEdits };
}
