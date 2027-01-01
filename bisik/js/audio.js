// Urusan Web Audio: putar, rekam mikrofon, unggah berkas, dan turunkan
// semuanya menjadi mono 16 kHz yang dimengerti mesin Rust.

export const TARGET_RATE = 16000;
const MAX_SECONDS = 8;

let context = null;

function audioContext() {
  if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
  return context;
}

/** Resample linear sederhana; cukup untuk analisis, bukan untuk mastering. */
export function resampleTo16k(samples, sourceRate) {
  if (sourceRate === TARGET_RATE) return samples.slice(0, TARGET_RATE * MAX_SECONDS);
  const ratio = sourceRate / TARGET_RATE;
  const outLen = Math.min(Math.floor(samples.length / ratio), TARGET_RATE * MAX_SECONDS);
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const base = Math.floor(pos);
    const frac = pos - base;
    const a = samples[base] || 0;
    const b = samples[Math.min(base + 1, samples.length - 1)] || 0;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

export async function playSamples(samples, onEnded) {
  const ctx = audioContext();
  await ctx.resume();
  const buffer = ctx.createBuffer(1, samples.length, TARGET_RATE);
  buffer.copyToChannel(samples, 0);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  if (onEnded) source.onended = onEnded;
  source.start();
  return samples.length / TARGET_RATE;
}

/** Rekam tepat `seconds` detik dari mikrofon, kembalikan sampel 16 kHz. */
export async function recordMicrophone(seconds, onTick) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  try {
    const ctx = audioContext();
    await ctx.resume();
    const source = ctx.createMediaStreamSource(stream);
    const processor = ctx.createScriptProcessor(4096, 1, 1);
    const chunks = [];
    let captured = 0;
    const wanted = Math.floor(ctx.sampleRate * seconds);
    await new Promise((resolve) => {
      processor.onaudioprocess = (event) => {
        const data = event.inputBuffer.getChannelData(0);
        chunks.push(new Float32Array(data));
        captured += data.length;
        if (onTick) onTick(Math.max(0, seconds - captured / ctx.sampleRate));
        if (captured >= wanted) resolve();
      };
      source.connect(processor);
      processor.connect(ctx.destination);
    });
    processor.disconnect();
    source.disconnect();
    const merged = new Float32Array(captured);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }
    return resampleTo16k(merged.subarray(0, wanted), ctx.sampleRate);
  } finally {
    for (const track of stream.getTracks()) track.stop();
  }
}

/** Dekode berkas audio apa pun yang didukung browser menjadi mono 16 kHz. */
export async function decodeFile(file) {
  const ctx = audioContext();
  const raw = await file.arrayBuffer();
  const decoded = await ctx.decodeAudioData(raw);
  const mono = new Float32Array(decoded.length);
  for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
    const data = decoded.getChannelData(channel);
    for (let i = 0; i < decoded.length; i++) mono[i] += data[i] / decoded.numberOfChannels;
  }
  return resampleTo16k(mono, decoded.sampleRate);
}
