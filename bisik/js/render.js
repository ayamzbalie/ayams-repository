// Menggambar gelombang dan spektrogram mel di kanvas kertas grafik.

const INK = "#1e2a32";
const SCOPE = "#14507a";
const PENCIL = "#b3372a";
const KUNYIT = "#c98a12";

function fitCanvas(canvas) {
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = Number(canvas.getAttribute("height")) || 190;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { ctx, width, height };
}

/**
 * Gelombang sebagai amplop min-maks per kolom piksel, dengan kurung merah
 * di atas segmen suara dan garis pindai saat diputar.
 */
export function drawWaveform(canvas, samples, segments, duration, playhead = -1) {
  const { ctx, width, height } = fitCanvas(canvas);
  ctx.clearRect(0, 0, width, height);
  const mid = height / 2;
  const top = 26;
  const bottom = height - 14;
  const amp = (bottom - top) / 2;

  ctx.strokeStyle = "rgba(30,42,50,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, top + amp);
  ctx.lineTo(width, top + amp);
  ctx.stroke();

  if (samples.length > 0) {
    ctx.fillStyle = SCOPE;
    const perColumn = samples.length / width;
    for (let x = 0; x < width; x++) {
      const start = Math.floor(x * perColumn);
      const end = Math.max(start + 1, Math.floor((x + 1) * perColumn));
      let min = 1;
      let max = -1;
      for (let i = start; i < end && i < samples.length; i++) {
        if (samples[i] < min) min = samples[i];
        if (samples[i] > max) max = samples[i];
      }
      const y1 = top + amp - max * amp;
      const y2 = top + amp - min * amp;
      ctx.fillRect(x, y1, 1, Math.max(1, y2 - y1));
    }
  }

  // Kurung segmen suara ala coretan pensil.
  ctx.strokeStyle = PENCIL;
  ctx.lineWidth = 2;
  ctx.fillStyle = PENCIL;
  ctx.font = "11px ui-monospace, monospace";
  segments.forEach(([start, end], index) => {
    const x1 = (start / duration) * width;
    const x2 = (end / duration) * width;
    ctx.beginPath();
    ctx.moveTo(x1, 18);
    ctx.lineTo(x1, 9);
    ctx.lineTo(x2, 9);
    ctx.lineTo(x2, 18);
    ctx.stroke();
    ctx.fillText(`suara ${index + 1}`, x1 + 4, 20);
  });

  if (playhead >= 0 && duration > 0) {
    const x = (playhead / duration) * width;
    ctx.strokeStyle = KUNYIT;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 4);
    ctx.lineTo(x, height - 4);
    ctx.stroke();
  }
  void mid;
}

function melColor(value) {
  // Kertas -> kunyit -> pensil merah -> tinta, mengikuti intensitas.
  const stops = [
    [233, 220, 188],
    [201, 138, 18],
    [179, 55, 42],
    [30, 42, 50],
  ];
  const scaled = Math.max(0, Math.min(1, value)) * (stops.length - 1);
  const index = Math.min(stops.length - 2, Math.floor(scaled));
  const frac = scaled - index;
  const a = stops[index];
  const b = stops[index + 1];
  const rgb = a.map((channel, i) => Math.round(channel + (b[i] - channel) * frac));
  return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
}

/** Spektrogram: kolom waktu, baris pita mel (rendah di bawah). */
export function drawMel(canvas, columns) {
  const { ctx, width, height } = fitCanvas(canvas);
  ctx.clearRect(0, 0, width, height);
  if (!columns.length) return;
  const rows = columns[0].length;
  const cellW = width / columns.length;
  const cellH = height / rows;
  for (let x = 0; x < columns.length; x++) {
    for (let m = 0; m < rows; m++) {
      ctx.fillStyle = melColor(columns[x][m]);
      const y = height - (m + 1) * cellH;
      ctx.fillRect(x * cellW, y, Math.ceil(cellW), Math.ceil(cellH));
    }
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1);
}
