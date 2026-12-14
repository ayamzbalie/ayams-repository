// ============================================================
// VICE AYAM 3D — textures.js
// Semua tekstur prosedural pakai Canvas 2D, tanpa aset eksternal.
// makeTextures() -> { asphalt, crosswalk, sidewalk, sand, grass,
//   concrete, building[6], buildingEmissive[6], neon(teks,warna),
//   container(warna), carPaint(warna), roof, helipad, runway, bridge }
// ============================================================
import * as THREE from 'three';

// RNG ber-seed supaya tekstur konsisten tiap reload.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

// Normalisasi warna (string CSS / hex number) jadi string CSS.
function cssColor(color) {
  return new THREE.Color(color).getStyle();
}

// Gelapkan/terangkan warna CSS sebesar faktor f (1 = sama).
function shade(color, f) {
  const c = new THREE.Color(color);
  c.r = clamp01(c.r * f); c.g = clamp01(c.g * f); c.b = clamp01(c.b * f);
  return c.getStyle();
}

// Campur dua warna, t=0 -> a, t=1 -> b.
function mixColor(a, b, t) {
  const ca = new THREE.Color(a);
  ca.lerp(new THREE.Color(b), t);
  return ca.getStyle();
}

// Buat CanvasTexture dari fungsi gambar.
function makeTex(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Bintik noise acak di atas permukaan (aspal, beton, pasir, dll).
function speckle(ctx, w, h, rng, count, colors, minR, maxR, alpha) {
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = alpha * (0.4 + rng() * 0.6);
    ctx.fillStyle = colors[(rng() * colors.length) | 0];
    const r = minR + rng() * (maxR - minR);
    ctx.fillRect(rng() * w, rng() * h, r, r);
  }
  ctx.globalAlpha = 1;
}

// Noda gelap lembut (oli, lumut, bekas hujan).
function stains(ctx, w, h, rng, count, color, maxR, alpha) {
  for (let i = 0; i < count; i++) {
    const x = rng() * w, y = rng() * h, r = 20 + rng() * maxR;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha * (0.5 + rng() * 0.5);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Retakan acak tipis.
function cracks(ctx, w, h, rng, count, color, alpha) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = alpha * (0.5 + rng() * 0.5);
    let x = rng() * w, y = rng() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const segs = 4 + ((rng() * 6) | 0);
    for (let s = 0; s < segs; s++) {
      x += (rng() - 0.5) * 60;
      y += (rng() - 0.5) * 60;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function roundedRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

// ------------------------------------------------------------
// Aspal jalan: marka tepi, garis putus-putus tengah, zebra cross
// di ujung tile, tambalan & noda oli. Arah jalan = sumbu V (vertikal).
// ------------------------------------------------------------
function asphaltTexture() {
  return makeTex(512, 512, (ctx, w, h) => {
    const rng = mulberry32(1337);
    ctx.fillStyle = '#33363b';
    ctx.fillRect(0, 0, w, h);
    // Variasi tambalan aspal besar.
    for (let i = 0; i < 14; i++) {
      ctx.globalAlpha = 0.10 + rng() * 0.12;
      ctx.fillStyle = rng() > 0.5 ? '#26292e' : '#40444b';
      ctx.fillRect(rng() * w, rng() * h, 60 + rng() * 180, 40 + rng() * 140);
    }
    ctx.globalAlpha = 1;
    speckle(ctx, w, h, rng, 9000, ['#22252a', '#454a52', '#565d66', '#2b2f35'], 1, 2.4, 0.55);
    stains(ctx, w, h, rng, 10, 'rgba(10,10,12,1)', 90, 0.20);
    cracks(ctx, w, h, rng, 7, '#1c1f24', 0.5);

    // Bekas ban mengkilap di jalur roda.
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = '#15171b';
    ctx.fillRect(w * 0.22, 0, 34, h);
    ctx.fillRect(w * 0.68, 0, 34, h);
    ctx.globalAlpha = 1;

    // Garis tepi putih.
    ctx.fillStyle = 'rgba(235,238,240,0.85)';
    ctx.fillRect(16, 0, 7, h);
    ctx.fillRect(w - 23, 0, 7, h);

    // Garis tengah putus-putus kuning Vice City.
    ctx.fillStyle = 'rgba(255,196,40,0.92)';
    for (let y = 96; y < h; y += 128) {
      ctx.fillRect(w / 2 - 5, y, 10, 64);
    }

    // Zebra cross di ujung tile (y 0..84), agak aus.
    ctx.fillStyle = 'rgba(240,242,244,0.88)';
    for (let x = 34; x < w - 60; x += 62) {
      ctx.fillRect(x, 8, 38, 68);
    }
    // Auskan zebra + marka dengan bintik aspal di atasnya.
    speckle(ctx, w, 96, rng, 700, ['#33363b', '#26292e'], 1, 3, 0.5);
    speckle(ctx, w, h, rng, 500, ['#33363b'], 1, 2.5, 0.35);
  });
}

// Zebra cross berdiri sendiri (kalau world mau plane terpisah).
function crosswalkTexture() {
  return makeTex(512, 256, (ctx, w, h) => {
    const rng = mulberry32(777);
    ctx.fillStyle = '#33363b';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, rng, 4500, ['#22252a', '#454a52', '#565d66'], 1, 2.4, 0.55);
    ctx.fillStyle = 'rgba(240,242,244,0.9)';
    for (let x = 26; x < w - 56; x += 66) {
      ctx.fillRect(x, 18, 42, h - 36);
    }
    speckle(ctx, w, h, rng, 900, ['#33363b', '#26292e'], 1, 3, 0.45);
  });
}

// Trotoar: slab beton 2x2 dengan nat, bintik, dan noda.
function sidewalkTexture() {
  return makeTex(512, 512, (ctx, w, h) => {
    const rng = mulberry32(4242);
    ctx.fillStyle = '#9aa0a3';
    ctx.fillRect(0, 0, w, h);
    const slab = w / 2;
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        const tone = 0.92 + rng() * 0.16;
        ctx.fillStyle = shade('#9aa0a3', tone);
        ctx.fillRect(i * slab + 3, j * slab + 3, slab - 6, slab - 6);
      }
    }
    speckle(ctx, w, h, rng, 8000, ['#7e858a', '#b4babe', '#8b9297', '#c2c7ca'], 1, 2.2, 0.5);
    stains(ctx, w, h, rng, 8, 'rgba(70,74,70,1)', 80, 0.16);
    cracks(ctx, w, h, rng, 5, '#6d7378', 0.55);
    // Nat antar slab.
    ctx.fillStyle = '#5f666b';
    ctx.fillRect(0, slab - 3, w, 6);
    ctx.fillRect(slab - 3, 0, 6, h);
    ctx.fillRect(0, 0, w, 4);
    ctx.fillRect(0, 0, 4, h);
    // Garis pemandu kuning pudar ala trotoar pantai.
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#d8b13a';
    ctx.fillRect(0, h - 26, w, 8);
    ctx.globalAlpha = 1;
  });
}

// Pasir pantai: krem hangat, riak angin, kerang & bintik gelap.
function sandTexture() {
  return makeTex(512, 512, (ctx, w, h) => {
    const rng = mulberry32(90210);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#ecd9a8');
    g.addColorStop(0.5, '#e6cf9b');
    g.addColorStop(1, '#dec48e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Riak pasir bergelombang.
    ctx.lineWidth = 3;
    for (let i = 0; i < 26; i++) {
      const y0 = rng() * h;
      ctx.globalAlpha = 0.10 + rng() * 0.10;
      ctx.strokeStyle = rng() > 0.5 ? '#c9ab72' : '#f7eac2';
      ctx.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const y = y0 + Math.sin(x * 0.03 + i) * 6;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    speckle(ctx, w, h, rng, 10000, ['#d3b67e', '#f4e3b4', '#c2a269', '#fff3d0'], 1, 2, 0.55);
    // Kerang & batu kecil.
    for (let i = 0; i < 60; i++) {
      ctx.globalAlpha = 0.5 + rng() * 0.5;
      ctx.fillStyle = ['#ffffff', '#f6c9c0', '#d9d2c4'][(rng() * 3) | 0];
      ctx.beginPath();
      ctx.arc(rng() * w, rng() * h, 1.5 + rng() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
}

// Rumput: dasar hijau + ribuan helai rumput miring.
function grassTexture() {
  return makeTex(512, 512, (ctx, w, h) => {
    const rng = mulberry32(555);
    ctx.fillStyle = '#3f7d33';
    ctx.fillRect(0, 0, w, h);
    // Bercak tanah / rumput kering.
    stains(ctx, w, h, rng, 12, 'rgba(122,110,52,1)', 90, 0.20);
    stains(ctx, w, h, rng, 10, 'rgba(28,74,30,1)', 100, 0.25);
    // Helai rumput.
    const greens = ['#2f6626', '#4c9440', '#5cab4c', '#74c25e', '#38702c'];
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 9000; i++) {
      const x = rng() * w, y = rng() * h;
      const len = 5 + rng() * 9;
      const lean = (rng() - 0.5) * 6;
      ctx.globalAlpha = 0.55 + rng() * 0.45;
      ctx.strokeStyle = greens[(rng() * greens.length) | 0];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + lean, y - len);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Bunga kecil sesekali.
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = rng() > 0.5 ? '#fff6b8' : '#ffffff';
      ctx.beginPath();
      ctx.arc(rng() * w, rng() * h, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

// Beton polos: dinding, plaza, dermaga.
function concreteTexture() {
  return makeTex(512, 512, (ctx, w, h) => {
    const rng = mulberry32(2024);
    ctx.fillStyle = '#a8abad';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 10; i++) {
      ctx.globalAlpha = 0.08 + rng() * 0.10;
      ctx.fillStyle = rng() > 0.5 ? '#93979a' : '#babdbe';
      ctx.fillRect(rng() * w, rng() * h, 80 + rng() * 200, 60 + rng() * 160);
    }
    ctx.globalAlpha = 1;
    speckle(ctx, w, h, rng, 9000, ['#8d9194', '#bfc2c3', '#9ea2a4'], 1, 2.2, 0.5);
    stains(ctx, w, h, rng, 9, 'rgba(80,84,80,1)', 100, 0.18);
    cracks(ctx, w, h, rng, 6, '#787d80', 0.5);
    // Garis bekisting / sambungan panel.
    ctx.fillStyle = 'rgba(110,114,117,0.8)';
    ctx.fillRect(0, h / 2 - 2, w, 4);
    ctx.fillRect(w / 2 - 2, 0, 4, h);
    // Lubang baut bekisting.
    ctx.fillStyle = 'rgba(90,94,97,0.9)';
    for (const fx of [0.25, 0.75]) {
      for (const fy of [0.25, 0.75]) {
        ctx.beginPath();
        ctx.arc(w * fx, h * fy, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

// ------------------------------------------------------------
// Gedung: 6 varian fasad + pasangan emissiveMap jendela menyala.
// Varian: art-deco krem, hotel pink, kaca biru, bata, putih modern,
// hotel ungu neon. Posisi jendela menyala sinkron antara map & emissive.
// ------------------------------------------------------------
const BUILDING_STYLES = [
  { base: '#e8dcc4', trim: '#1f8a8a', glass: '#33565e', cols: 6, rows: 10, lit: 0.34, awning: true },
  { base: '#f2a7bb', trim: '#ffffff', glass: '#4a3a52', cols: 7, rows: 11, lit: 0.42, awning: true },
  { base: '#5d7f96', trim: '#bfe3f2', glass: '#9fd4ee', cols: 9, rows: 13, lit: 0.30, awning: false },
  { base: '#9c5a44', trim: '#e8d8c8', glass: '#3c3436', cols: 6, rows: 9,  lit: 0.38, awning: false },
  { base: '#eef0ee', trim: '#ff7b1c', glass: '#3d5a66', cols: 8, rows: 12, lit: 0.36, awning: false },
  { base: '#6b4a8a', trim: '#ff2e88', glass: '#2c2140', cols: 7, rows: 11, lit: 0.48, awning: true },
];

function buildingPair(style, seed) {
  const W = 512, H = 512;
  // Tentukan jendela mana yang menyala + warnanya sekali saja,
  // dipakai bersama oleh map dan emissiveMap.
  const rngPlan = mulberry32(seed);
  const litMap = [];
  for (let r = 0; r < style.rows; r++) {
    litMap.push([]);
    for (let c = 0; c < style.cols; c++) {
      const lit = rngPlan() < style.lit;
      const warm = rngPlan() > 0.28;
      litMap[r].push(lit ? (warm ? '#ffd9a0' : '#bfe8ff') : null);
    }
  }

  const marginX = 34, topY = 44, bottomY = H - 58;
  const cellW = (W - marginX * 2) / style.cols;
  const cellH = (bottomY - topY) / style.rows;
  const winW = cellW * 0.58, winH = cellH * 0.60;

  const map = makeTex(W, H, (ctx, w, h) => {
    const rng = mulberry32(seed + 1);
    // Dinding dengan gradien cahaya vertikal.
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, shade(style.base, 0.82));
    g.addColorStop(0.25, style.base);
    g.addColorStop(0.8, shade(style.base, 0.96));
    g.addColorStop(1, shade(style.base, 0.74));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, rng, 3500, [shade(style.base, 0.9), shade(style.base, 1.06)], 1, 2.4, 0.35);
    stains(ctx, w, h, rng, 6, 'rgba(60,55,50,1)', 90, 0.10);

    // Pilaster vertikal antar kolom jendela.
    ctx.fillStyle = shade(style.base, 0.88);
    for (let c = 0; c <= style.cols; c++) {
      ctx.fillRect(marginX + c * cellW - 3, topY - 8, 6, bottomY - topY + 16);
    }
    // Garis lantai horizontal.
    ctx.fillStyle = shade(style.base, 0.90);
    for (let r = 0; r <= style.rows; r++) {
      ctx.fillRect(marginX - 8, topY + r * cellH - 2, w - marginX * 2 + 16, 4);
    }

    // Cornice / lis atap warna trim.
    ctx.fillStyle = style.trim;
    ctx.fillRect(0, 0, w, 30);
    ctx.fillStyle = shade(style.trim, 0.75);
    ctx.fillRect(0, 30, w, 8);
    // Strip neon vertikal di tepi (khas hotel Vice).
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = style.trim;
    ctx.fillRect(6, 38, 6, h - 96);
    ctx.fillRect(w - 12, 38, 6, h - 96);
    ctx.globalAlpha = 1;

    // Jendela.
    for (let r = 0; r < style.rows; r++) {
      for (let c = 0; c < style.cols; c++) {
        const x = marginX + c * cellW + (cellW - winW) / 2;
        const y = topY + r * cellH + (cellH - winH) / 2;
        const lit = litMap[r][c];
        // Kusen.
        ctx.fillStyle = shade(style.base, 0.62);
        ctx.fillRect(x - 3, y - 3, winW + 6, winH + 6);
        // Kaca: menyala hangat/dingin atau gelap memantulkan langit.
        if (lit) {
          const wg = ctx.createLinearGradient(x, y, x, y + winH);
          wg.addColorStop(0, mixColor(lit, '#ffffff', 0.35));
          wg.addColorStop(1, shade(lit, 0.82));
          ctx.fillStyle = wg;
        } else {
          const wg = ctx.createLinearGradient(x, y, x + winW, y + winH);
          wg.addColorStop(0, mixColor(style.glass, '#cfe8f5', 0.45));
          wg.addColorStop(0.45, style.glass);
          wg.addColorStop(1, shade(style.glass, 0.65));
          ctx.fillStyle = wg;
        }
        ctx.fillRect(x, y, winW, winH);
        // Palang tengah jendela + tirai acak.
        ctx.fillStyle = 'rgba(30,30,34,0.55)';
        ctx.fillRect(x + winW / 2 - 1.5, y, 3, winH);
        if (rng() > 0.62) {
          ctx.globalAlpha = 0.35;
          ctx.fillStyle = '#f5efe2';
          ctx.fillRect(x, y, winW * (0.3 + rng() * 0.4), winH);
          ctx.globalAlpha = 1;
        }
        // Unit AC di bawah sebagian jendela.
        if (rng() > 0.72) {
          ctx.fillStyle = '#c9ccce';
          ctx.fillRect(x + winW * 0.2, y + winH + 4, winW * 0.6, 7);
          ctx.fillStyle = 'rgba(90,94,97,0.8)';
          ctx.fillRect(x + winW * 0.2, y + winH + 7, winW * 0.6, 2);
        }
      }
    }

    // Lantai dasar: etalase kaca + pintu + awning bergaris.
    ctx.fillStyle = shade(style.base, 0.70);
    ctx.fillRect(0, bottomY, w, h - bottomY);
    for (let c = 0; c < style.cols; c++) {
      const x = marginX + c * cellW + 4;
      const wg = ctx.createLinearGradient(x, bottomY, x, h);
      wg.addColorStop(0, mixColor(style.glass, '#ffe2b0', 0.55));
      wg.addColorStop(1, shade(style.glass, 0.8));
      ctx.fillStyle = wg;
      ctx.fillRect(x, bottomY + 14, cellW - 8, h - bottomY - 18);
    }
    if (style.awning) {
      for (let x = 0; x < w; x += 32) {
        ctx.fillStyle = ((x / 32) | 0) % 2 === 0 ? style.trim : '#ffffff';
        ctx.beginPath();
        ctx.moveTo(x, bottomY);
        ctx.lineTo(x + 32, bottomY);
        ctx.lineTo(x + 26, bottomY + 16);
        ctx.lineTo(x + 6, bottomY + 16);
        ctx.closePath();
        ctx.fill();
      }
    }
  });

  const emissive = makeTex(W, H, (ctx, w, h) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    for (let r = 0; r < style.rows; r++) {
      for (let c = 0; c < style.cols; c++) {
        const lit = litMap[r][c];
        if (!lit) continue;
        const x = marginX + c * cellW + (cellW - winW) / 2;
        const y = topY + r * cellH + (cellH - winH) / 2;
        ctx.fillStyle = lit;
        ctx.fillRect(x, y, winW, winH);
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(x + winW / 2 - 1.5, y, 3, winH);
      }
    }
    // Etalase lantai dasar ikut menyala.
    ctx.fillStyle = '#ffca7a';
    for (let c = 0; c < style.cols; c++) {
      const x = marginX + c * cellW + 4;
      ctx.fillRect(x, bottomY + 14, cellW - 8, h - bottomY - 18);
    }
    // Strip neon tepi + cornice menyala warna trim.
    ctx.fillStyle = style.trim;
    ctx.fillRect(6, 38, 6, h - 96);
    ctx.fillRect(w - 12, 38, 6, h - 96);
    ctx.fillRect(0, 24, w, 6);
  });

  return { map, emissive };
}

// ------------------------------------------------------------
// Papan neon: teks menyala dengan glow + bingkai tabung neon
// di atas papan gelap. Warna boleh string CSS atau hex number.
// ------------------------------------------------------------
function neonTexture(text, color) {
  const label = String(text || 'VICE AYAM').toUpperCase();
  const col = cssColor(color === undefined ? '#ff2e88' : color);
  return makeTex(1024, 256, (ctx, w, h) => {
    const rng = mulberry32(label.length * 131 + 17);
    // Papan belakang gelap semi transparan.
    ctx.clearRect(0, 0, w, h);
    roundedRectPath(ctx, 10, 10, w - 20, h - 20, 36);
    ctx.fillStyle = 'rgba(12,10,26,0.88)';
    ctx.fill();
    speckle(ctx, w, h, rng, 500, ['#1c1838', '#0a0820'], 1, 2, 0.4);

    // Bingkai tabung neon dua lapis (glow luar + inti terang).
    for (const pass of [
      { width: 14, alpha: 0.28, blur: 34 },
      { width: 6, alpha: 0.95, blur: 22 },
      { width: 2.5, alpha: 1, blur: 0 },
    ]) {
      ctx.save();
      ctx.globalAlpha = pass.alpha;
      ctx.strokeStyle = pass.blur === 0 ? mixColor(col, '#ffffff', 0.65) : col;
      ctx.lineWidth = pass.width;
      ctx.shadowColor = col;
      ctx.shadowBlur = pass.blur;
      roundedRectPath(ctx, 26, 26, w - 52, h - 52, 28);
      ctx.stroke();
      ctx.restore();
    }

    // Ukuran font menyesuaikan panjang teks.
    let fontSize = 118;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const setFont = (s) => { ctx.font = '900 ' + s + 'px "Arial Black", Arial, sans-serif'; };
    setFont(fontSize);
    while (ctx.measureText(label).width > w - 150 && fontSize > 30) {
      fontSize -= 6;
      setFont(fontSize);
    }

    // Teks neon: beberapa lapis glow lalu inti putih.
    for (const pass of [
      { alpha: 0.35, blur: 46, fill: col },
      { alpha: 0.75, blur: 28, fill: col },
      { alpha: 1, blur: 16, fill: mixColor(col, '#ffffff', 0.35) },
      { alpha: 1, blur: 0, fill: '#ffffff' },
    ]) {
      ctx.save();
      ctx.globalAlpha = pass.alpha;
      ctx.fillStyle = pass.fill;
      ctx.shadowColor = col;
      ctx.shadowBlur = pass.blur;
      ctx.fillText(label, w / 2, h / 2 + 4);
      ctx.restore();
    }
  });
}

// ------------------------------------------------------------
// Kontainer kargo: dinding bergelombang, rangka, pintu, karat,
// stensil AYAM CARGO. Warna dasar bisa diatur.
// ------------------------------------------------------------
function containerTexture(color) {
  const base = cssColor(color === undefined ? '#c8432b' : color);
  return makeTex(512, 256, (ctx, w, h) => {
    const rng = mulberry32(6006);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    // Gelombang vertikal: terang-gelap berulang.
    const rib = 32;
    for (let x = 0; x < w; x += rib) {
      const g = ctx.createLinearGradient(x, 0, x + rib, 0);
      g.addColorStop(0, shade(base, 0.62));
      g.addColorStop(0.35, shade(base, 1.12));
      g.addColorStop(0.65, base);
      g.addColorStop(1, shade(base, 0.58));
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, rib, h);
    }
    // Rangka atas/bawah & tiang sudut.
    ctx.fillStyle = shade(base, 0.55);
    ctx.fillRect(0, 0, w, 16);
    ctx.fillRect(0, h - 18, w, 18);
    ctx.fillRect(0, 0, 18, h);
    ctx.fillRect(w - 18, 0, 18, h);
    ctx.fillStyle = shade(base, 1.18);
    ctx.fillRect(0, 16, w, 4);
    ctx.fillRect(0, h - 22, w, 4);
    // Garis pintu di tengah + batang pengunci.
    ctx.fillStyle = 'rgba(20,16,14,0.65)';
    ctx.fillRect(w / 2 - 3, 16, 6, h - 34);
    for (const fx of [0.18, 0.38, 0.62, 0.82]) {
      ctx.fillStyle = 'rgba(30,28,30,0.75)';
      ctx.fillRect(w * fx - 4, 20, 8, h - 42);
      ctx.fillStyle = 'rgba(220,224,228,0.55)';
      ctx.fillRect(w * fx - 4, 20, 2, h - 42);
      // Pegangan pintu.
      ctx.fillStyle = '#2a2c2e';
      ctx.fillRect(w * fx - 12, h / 2 - 6, 24, 12);
    }
    // Stensil nama perusahaan + nomor seri.
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AYAM CARGO', w / 2, 66);
    ctx.font = '700 22px "Courier New", monospace';
    ctx.globalAlpha = 0.75;
    ctx.fillText('VCAY 1986-25 LEONIDA', w / 2, h - 36);
    ctx.restore();
    // Karat mengalir dari atas & noda bawah.
    for (let i = 0; i < 26; i++) {
      const x = rng() * w;
      const len = 30 + rng() * 130;
      const g = ctx.createLinearGradient(x, 0, x, len);
      g.addColorStop(0, 'rgba(122,66,32,0.55)');
      g.addColorStop(1, 'rgba(122,66,32,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 3 + rng() * 7, len);
    }
    stains(ctx, w, h, rng, 8, 'rgba(40,30,24,1)', 70, 0.20);
    speckle(ctx, w, h, rng, 2500, [shade(base, 0.8), shade(base, 1.1), '#7a4220'], 1, 2.4, 0.4);
  });
}

// ------------------------------------------------------------
// Cat mobil metalik: warna dasar + serpihan metalik + sheen diagonal.
// ------------------------------------------------------------
function carPaintTexture(color) {
  const base = cssColor(color === undefined ? 0xff2e88 : color);
  return makeTex(256, 256, (ctx, w, h) => {
    const rng = mulberry32(1986);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, shade(base, 1.14));
    g.addColorStop(0.45, base);
    g.addColorStop(1, shade(base, 0.82));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Sheen clearcoat diagonal lembut.
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.6);
    for (const [off, width, alpha] of [[-70, 46, 0.16], [30, 90, 0.10], [120, 30, 0.13]]) {
      const sg = ctx.createLinearGradient(off - width, 0, off + width, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.5, 'rgba(255,255,255,' + alpha + ')');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(off - width, -h, width * 2, h * 2);
    }
    ctx.restore();
    // Serpihan metalik.
    for (let i = 0; i < 4200; i++) {
      ctx.globalAlpha = 0.10 + rng() * 0.35;
      ctx.fillStyle = rng() > 0.5 ? '#ffffff' : shade(base, 0.6);
      ctx.fillRect(rng() * w, rng() * h, 1.3, 1.3);
    }
    ctx.globalAlpha = 1;
  });
}

// Atap: kerikil aspal gelap, sambungan membran, tambalan tar.
function roofTexture() {
  return makeTex(512, 512, (ctx, w, h) => {
    const rng = mulberry32(31415);
    ctx.fillStyle = '#4a4c4e';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, rng, 16000, ['#3a3c3e', '#5c5e60', '#6e7072', '#2f3133'], 1, 2.6, 0.6);
    // Tambalan tar hitam.
    for (let i = 0; i < 8; i++) {
      ctx.globalAlpha = 0.35 + rng() * 0.3;
      ctx.fillStyle = '#26282a';
      ctx.fillRect(rng() * w, rng() * h, 50 + rng() * 130, 40 + rng() * 110);
    }
    ctx.globalAlpha = 1;
    stains(ctx, w, h, rng, 8, 'rgba(30,34,30,1)', 90, 0.22);
    // Sambungan lembaran atap.
    ctx.fillStyle = 'rgba(34,36,38,0.85)';
    for (let x = 0; x <= w; x += 128) ctx.fillRect(x - 2, 0, 4, h);
    for (let y = 0; y <= h; y += 128) ctx.fillRect(0, y - 2, w, 4);
    ctx.fillStyle = 'rgba(140,142,144,0.5)';
    for (let x = 64; x < w; x += 128) ctx.fillRect(x - 1, 0, 2, h);
  });
}

// Helipad: lingkaran kuning, huruf H putih, ring batas.
function helipadTexture() {
  return makeTex(512, 512, (ctx, w, h) => {
    const rng = mulberry32(8080);
    ctx.fillStyle = '#3a3e42';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, rng, 7000, ['#2e3236', '#4a4f54', '#585e63'], 1, 2.4, 0.5);
    stains(ctx, w, h, rng, 6, 'rgba(16,16,18,1)', 80, 0.2);
    const cx = w / 2, cy = h / 2;
    // Ring luar kuning.
    ctx.strokeStyle = '#ffc428';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(cx, cy, 218, 0, Math.PI * 2);
    ctx.stroke();
    // Ring dalam putih tipis.
    ctx.strokeStyle = 'rgba(245,247,248,0.9)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 192, 0, Math.PI * 2);
    ctx.stroke();
    // Huruf H besar.
    ctx.fillStyle = '#f5f7f8';
    ctx.fillRect(cx - 95, cy - 120, 52, 240);
    ctx.fillRect(cx + 43, cy - 120, 52, 240);
    ctx.fillRect(cx - 95, cy - 26, 190, 52);
    // Tanda sudut landasan.
    ctx.fillStyle = '#ffc428';
    for (const [x, y] of [[26, 26], [w - 66, 26], [26, h - 66], [w - 66, h - 66]]) {
      ctx.fillRect(x, y, 40, 40);
    }
    speckle(ctx, w, h, rng, 900, ['#3a3e42'], 1, 3, 0.4);
  });
}

// Landasan pacu: aspal gelap, garis tengah, threshold, nomor landasan.
// Arah landasan = sumbu V.
function runwayTexture() {
  return makeTex(512, 512, (ctx, w, h) => {
    const rng = mulberry32(2709);
    ctx.fillStyle = '#2f3236';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) {
      ctx.globalAlpha = 0.10 + rng() * 0.1;
      ctx.fillStyle = rng() > 0.5 ? '#26292d' : '#3b3f44';
      ctx.fillRect(rng() * w, rng() * h, 70 + rng() * 160, 50 + rng() * 130);
    }
    ctx.globalAlpha = 1;
    speckle(ctx, w, h, rng, 9000, ['#222529', '#42474d', '#51575e'], 1, 2.4, 0.5);
    // Bekas ban pesawat di zona sentuh.
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#14161a';
    ctx.fillRect(w * 0.38, 0, 26, h);
    ctx.fillRect(w * 0.58, 0, 26, h);
    ctx.globalAlpha = 1;
    // Garis tepi putih.
    ctx.fillStyle = 'rgba(240,242,244,0.9)';
    ctx.fillRect(14, 0, 8, h);
    ctx.fillRect(w - 22, 0, 8, h);
    // Garis tengah putus-putus panjang.
    for (let y = 150; y < h; y += 190) {
      ctx.fillRect(w / 2 - 7, y, 14, 110);
    }
    // Threshold stripes di ujung tile.
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(56 + i * 70, 16, 38, 96);
    }
    // Nomor landasan.
    ctx.save();
    ctx.translate(w / 2, 300);
    ctx.rotate(Math.PI);
    ctx.font = '900 92px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(245,247,248,0.92)';
    ctx.fillText('09', 0, 0);
    ctx.restore();
    speckle(ctx, w, h, rng, 700, ['#2f3236'], 1, 3, 0.4);
  });
}

// Dek jembatan: beton + aspal tengah, marka, sambungan ekspansi,
// strip hazard di tepi. Arah jembatan = sumbu V.
function bridgeTexture() {
  return makeTex(512, 512, (ctx, w, h) => {
    const rng = mulberry32(64080);
    ctx.fillStyle = '#8f9396';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, rng, 6000, ['#7c8083', '#a2a6a8', '#93979a'], 1, 2.2, 0.5);
    // Jalur aspal di tengah.
    ctx.fillStyle = '#34373c';
    ctx.fillRect(64, 0, w - 128, h);
    speckle(ctx, w, h, rng, 5000, ['#26292e', '#454a52'], 1, 2.4, 0.45);
    stains(ctx, w, h, rng, 7, 'rgba(14,14,16,1)', 70, 0.18);
    // Garis tepi + garis tengah ganda kuning.
    ctx.fillStyle = 'rgba(238,240,242,0.9)';
    ctx.fillRect(78, 0, 7, h);
    ctx.fillRect(w - 85, 0, 7, h);
    ctx.fillStyle = 'rgba(255,196,40,0.92)';
    ctx.fillRect(w / 2 - 16, 0, 8, h);
    ctx.fillRect(w / 2 + 8, 0, 8, h);
    // Sambungan ekspansi melintang.
    ctx.fillStyle = 'rgba(18,19,22,0.85)';
    ctx.fillRect(0, 0, w, 10);
    ctx.fillRect(0, h / 2 - 5, w, 10);
    ctx.fillStyle = 'rgba(200,204,208,0.6)';
    for (let x = 20; x < w; x += 42) {
      ctx.beginPath();
      ctx.arc(x, 5, 4, 0, Math.PI * 2);
      ctx.arc(x, h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Strip hazard hitam-kuning di bahu jembatan.
    for (const x0 of [0, w - 56]) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, 0, 56, h);
      ctx.clip();
      for (let y = -56; y < h + 56; y += 56) {
        ctx.fillStyle = '#ffc428';
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x0 + 56, y + 28);
        ctx.lineTo(x0 + 56, y + 56);
        ctx.lineTo(x0, y + 28);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#1d1f23';
        ctx.beginPath();
        ctx.moveTo(x0, y + 28);
        ctx.lineTo(x0 + 56, y + 56);
        ctx.lineTo(x0 + 56, y + 84);
        ctx.lineTo(x0, y + 56);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  });
}

// ------------------------------------------------------------
// API utama.
// ------------------------------------------------------------
export function makeTextures() {
  const building = [];
  const buildingEmissive = [];
  BUILDING_STYLES.forEach((style, i) => {
    const pair = buildingPair(style, 1000 + i * 977);
    building.push(pair.map);
    buildingEmissive.push(pair.emissive);
  });

  // Cache tekstur parametrik supaya tidak bocor memori.
  const neonCache = new Map();
  const containerCache = new Map();
  const paintCache = new Map();

  return {
    asphalt: asphaltTexture(),
    crosswalk: crosswalkTexture(),
    sidewalk: sidewalkTexture(),
    sand: sandTexture(),
    grass: grassTexture(),
    concrete: concreteTexture(),
    building,
    buildingEmissive,
    neon(text, color) {
      const key = String(text) + '|' + String(color);
      if (!neonCache.has(key)) neonCache.set(key, neonTexture(text, color));
      return neonCache.get(key);
    },
    container(color) {
      const key = String(color);
      if (!containerCache.has(key)) containerCache.set(key, containerTexture(color));
      return containerCache.get(key);
    },
    carPaint(color) {
      const key = String(color);
      if (!paintCache.has(key)) paintCache.set(key, carPaintTexture(color));
      return paintCache.get(key);
    },
    roof: roofTexture(),
    helipad: helipadTexture(),
    runway: runwayTexture(),
    bridge: bridgeTexture(),
  };
}

// Atur intensitas cahaya jendela malam pada material gedung.
// materials: satu material atau array; f: nightFactor 0..1.
export function setWindowGlow(materials, f) {
  const t = clamp01(f || 0);
  const list = Array.isArray(materials) ? materials : [materials];
  for (const mat of list) {
    if (!mat) continue;
    if (mat.emissive && mat.emissive.getHex() === 0x000000) {
      mat.emissive.setHex(0xffffff);
    }
    if ('emissiveIntensity' in mat) {
      mat.emissiveIntensity = 0.08 + t * 1.5;
    }
  }
  return t;
}

// Alias sesuai nama yang disebut di kontrak.
export const updateBuildingGlow = setWindowGlow;
