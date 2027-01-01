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

