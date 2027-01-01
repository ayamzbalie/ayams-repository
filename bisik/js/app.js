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

document.querySelectorAll(".tape").forEach((tape) => {
  tape.addEventListener("click", () => {
    if (!state.engine) return;
    loadWord(Number(tape.dataset.word), state.seed);
  });
});

$("variantBtn").addEventListener("click", () => {
  if (!state.engine) return;
  loadWord(state.word, state.seed + 1, `Varian suara lain untuk “${WORDS[state.word]}”: nada dan tempo digeser.`);
});

$("bitSlider").addEventListener("input", (event) => {
  state.bits = Number(event.target.value);
  if (state.engine && state.samples.length) analyzeCurrent();
});

$("playBtn").addEventListener("click", async () => {
  if (!state.samples.length || state.playing) return;
  state.playing = true;
  const duration = state.report.duration;
  const started = performance.now();
  const tick = () => {
    if (!state.playing) return;
    const elapsed = (performance.now() - started) / 1000;
    drawAll(elapsed);
    if (elapsed < duration) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  await playSamples(state.samples, () => {
    state.playing = false;
    drawAll();
  });
});

$("recordBtn").addEventListener("click", async () => {
  if (!state.engine) return;
  const button = $("recordBtn");
  button.classList.add("is-recording");
  $("recordLabel").textContent = "Merekam…";
  try {
    const samples = await recordMicrophone(3, (left) => {
      $("recordLabel").textContent = `Merekam ${Math.ceil(left)}…`;
    });
    state.samples = samples;
    state.label = "rekamanmu";
    document.querySelectorAll(".tape").forEach((t) => t.classList.remove("is-active"));
    analyzeCurrent("Rekaman 3 detik selesai dan dianalisis lokal. Tidak ada yang diunggah.");
  } catch (error) {
    setStatus(`Mikrofon tidak bisa dipakai (${error.name || "galat"}). Izinkan akses mikrofon, atau pakai kata contoh dan unggahan.`);
  } finally {
    button.classList.remove("is-recording");
    $("recordLabel").textContent = "Rekam 3 dtk";
  }
});

$("fileInput").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file || !state.engine) return;
  try {
    state.samples = await decodeFile(file);
    state.label = file.name.replace(/\.[^.]+$/, "").slice(0, 28) || "unggahan";
    document.querySelectorAll(".tape").forEach((t) => t.classList.remove("is-active"));
    analyzeCurrent(`Berkas “${file.name}” didekode dan dianalisis lokal (maksimal 8 detik pertama).`);
  } catch {
    setStatus("Berkas itu tidak bisa didekode browser. Coba WAV, MP3, atau M4A lain.");
  }
  event.target.value = "";
});

$("trainBtn").addEventListener("click", () => {
  if (!state.engine) return;
  const keepSamples = state.samples;
  const keepLabel = state.label;
  for (let slot = 0; slot < WORDS.length; slot++) {
    const example = state.engine.synth(slot, 5);
    state.engine.analyze(example, state.bits);
    state.engine.enroll(slot);
  }
  state.samples = keepSamples;
  state.label = keepLabel;
  analyzeCurrent("Tiga kata contoh tersimpan. Sekarang uji dengan varian lain atau suaramu.");
  refreshWordRows();
});

$("matchBtn").addEventListener("click", () => {
  if (!state.engine) return;
  const result = state.engine.match();
  const rows = document.querySelectorAll("#wordRows li");
  const known = result.distances.filter((d) => d !== null);
  if (!known.length) {
    $("verdictLine").textContent = "Belum ada contoh tersimpan. Tekan “Latih 3 kata contoh” dulu.";
    return;
  }
  const max = Math.max(...known);
  rows.forEach((row, slot) => {
    const distance = result.distances[slot];
    row.classList.toggle("is-best", slot === result.best);
    row.querySelector(".word-dist").textContent =
      distance === null ? "–" : fmt(distance, 3);
    row.querySelector(".word-bar i").style.width =
      distance === null ? "0" : `${Math.max(4, (1 - distance / (max * 1.15)) * 100)}%`;
  });
  $("verdictLine").textContent =
    `Paling mirip: “${WORDS[result.best]}” (jarak DTW ${fmt(result.distances[result.best], 3)}, ` +
    `selisih keyakinan ${fmt(result.confidence * 100, 0)}%).`;
});

let resizeTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => drawAll(), 120);
});

init();


$("downloadBtn").addEventListener("click", () => {
  if (!state.report) return;
  const payload = {
    label: state.label,
    sampleRate: 16000,
    duration: state.report.duration,
    segments: state.report.segments,
    pitchHz: state.report.pitchHz,
    rmsDb: state.report.rmsDb,
    peak: state.report.peak,
    silence: state.report.silence,
    frames: state.report.frames,
    quant: state.report.quant,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `bisik-${state.label.replace(/[^a-z0-9]+/gi, "-")}.json`;
  link.click();
  URL.revokeObjectURL(url);
});
