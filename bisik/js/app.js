import { BisikEngine } from "./wasm.js";
import { decodeFile, playSamples, recordMicrophone } from "./audio.js";
import { drawMel, drawWaveform } from "./render.js";

const WORDS = ["halo", "buka", "tutup"];
const $ = (id) => document.getElementById(id);
const fmt = (value, digits = 2) =>
  Number(value).toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

const state = {
  engine: null,
  samples: new Float32Array(0),
  label: "halo",
  word: 0,
  seed: 11,
  bits: 4,
  report: null,
  playing: false,
};

function setStatus(text) {
  $("statusLine").textContent = text;
}

function drawAll(playhead = -1) {
  if (!state.report) return;
  drawWaveform(
    $("waveCanvas"),
    state.samples,
    state.report.segments,
    state.report.duration,
    playhead,
  );
  drawMel($("melCanvas"), state.report.mel);
}

function renderSizeBars(currentBits) {
  const sizes = [32, 16, 8, 4, 2].map((bits) => ({
    bits,
    mib: (70_000_000 * bits) / 8 / 1_048_576,
  }));
  const max = sizes[0].mib;
  $("sizeBars").innerHTML = sizes
    .map(
      ({ bits, mib }) => `
      <div class="size-row ${bits === currentBits ? "is-current" : ""}">
        <span>${bits === 32 ? "FP32" : `INT${bits}`}</span>
        <span class="size-track"><span class="size-fill" style="display:block;width:${Math.max(1.5, (mib / max) * 100)}%"></span></span>
        <span>${fmt(mib, mib < 100 ? 1 : 0)} MiB</span>
      </div>`,
    )
    .join("");
}

function renderReport() {
  const r = state.report;
  $("utteranceTitle").textContent = `Gelombang “${state.label}”`;
  $("waveScale").textContent = `${fmt(r.duration)} dtk · 16 kHz`;
  $("mDuration").textContent = `${fmt(r.duration)} dtk`;
  $("mSegments").textContent = r.segments.length
    ? r.segments.map(([a, b]) => `${fmt(a)}–${fmt(b)}`).join(", ") + " dtk"
    : "tidak ada";
  $("mPitch").textContent = r.pitchHz > 0 ? `${fmt(r.pitchHz, 0)} Hz` : "tak terdeteksi";
  $("mRms").textContent = `${fmt(r.rmsDb, 1)} dBFS`;
  $("mPeak").textContent = fmt(r.peak, 3) + (r.clipped ? ` · clipping ${r.clipped}` : "");
  $("mSilence").textContent = `${fmt(r.silence * 100, 0)}%`;
  $("mFrames").textContent = `${r.frames} × 24 pita`;
  $("mZcr").textContent = `${fmt(r.zcr, 0)}/dtk`;

  $("bitLabel").textContent = `INT${r.quant.bits}`;
  $("qSize").textContent = `${fmt(r.quant.sizeMiB, 1)} MiB`;
  $("qLevels").textContent = r.quant.levels.toLocaleString("id-ID");
  $("qSnr").textContent = `${fmt(r.quant.snrDb, 1)} dB`;
  $("qMae").textContent = fmt(r.quant.mae, 4);
  renderSizeBars(r.quant.bits);
  drawAll();
}

function analyzeCurrent(statusText) {
  state.report = state.engine.analyze(state.samples, state.bits);
  renderReport();
  if (statusText) setStatus(statusText);
}

function loadWord(kind, seed, note) {
  state.word = kind;
  state.seed = seed;
  state.label = WORDS[kind];
  state.samples = state.engine.synth(kind, seed);
  document.querySelectorAll(".tape").forEach((tape) => {
    tape.classList.toggle("is-active", Number(tape.dataset.word) === kind);
  });
  analyzeCurrent(note || `Kata contoh “${WORDS[kind]}” (varian ${seed}) dianalisis lokal.`);
}

function refreshWordRows() {
  document.querySelectorAll("#wordRows li").forEach((row) => {
    const slot = Number(row.dataset.slot);
    const frames = state.engine.templateFrames(slot);
    row.querySelector(".word-state").textContent = frames
      ? `contoh tersimpan · ${frames} frame`
      : "belum ada contoh";
  });
}

async function init() {
  try {
    state.engine = await BisikEngine.load();
  } catch (error) {
    setStatus(`Mesin gagal dimuat: ${error.message}. Coba muat ulang halaman.`);
    return;
  }
  loadWord(0, 11, "Mesin siap. Kata contoh “halo” langsung dianalisis di perangkatmu.");
  refreshWordRows();
}
