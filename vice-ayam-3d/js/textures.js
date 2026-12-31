// ============================================================
// VICE AYAM 3D — textures.js (kota pesisir: tinta teal, krem kertas,
// merah karang, kuning marka, hijau daun, langit pucat, laut teal)
// Semua tekstur prosedural pakai Canvas 2D, tanpa aset eksternal.
// makeTextures() -> { asphalt, crosswalk, sidewalk, sand, grass,
//   concrete, building[6], buildingEmissive[6], neon(teks,warna)=papan nama cat,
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
  tex.anisotropy = 2; // hemat bandwidth GPU HP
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
  return makeTex(256, 256, (ctx, w, h) => {
    const rng = mulberry32(1337);
    ctx.fillStyle = '#33393f';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 10; i++) {
      ctx.globalAlpha = 0.10 + rng() * 0.12;
      ctx.fillStyle = rng() > 0.5 ? '#2b3036' : '#3e454d';
      ctx.fillRect(rng() * w, rng() * h, 40 + rng() * 110, 30 + rng() * 90);
    }
    ctx.globalAlpha = 1;
    speckle(ctx, w, h, rng, 4200, ['#272c31', '#454d55', '#525a61', '#2e343a'], 1, 2.2, 0.55);
    stains(ctx, w, h, rng, 6, 'rgba(12,11,10,1)', 60, 0.18);
    cracks(ctx, w, h, rng, 5, '#22262b', 0.5);
    // Bekas ban di jalur roda.
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = '#23282d';
    ctx.fillRect(w * 0.22, 0, 20, h);
    ctx.fillRect(w * 0.68, 0, 20, h);
    ctx.globalAlpha = 1;
    // Garis tepi putih standar saja; garis tengah & zebra digambar
    // sebagai marka instanced di world.js (tidak ikut ter-repeat).
    ctx.fillStyle = 'rgba(244,236,216,0.85)'; // garis tepi krem kertas
    ctx.fillRect(7, 0, 4, h);
    ctx.fillRect(w - 11, 0, 4, h);
    speckle(ctx, w, h, rng, 350, ['#33393f'], 1, 2.2, 0.35);
  });
}

// Zebra cross berdiri sendiri (kalau world mau plane terpisah).
function crosswalkTexture() {
  return makeTex(256, 128, (ctx, w, h) => {
    const rng = mulberry32(777);
    ctx.fillStyle = '#33393f';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, rng, 2200, ['#272c31', '#454d55', '#525a61'], 1, 2.4, 0.55);
    ctx.fillStyle = 'rgba(244,236,216,0.92)'; // zebra krem
    for (let x = 26; x < w - 56; x += 66) {
      ctx.fillRect(x, 18, 42, h - 36);
    }
    speckle(ctx, w, h, rng, 450, ['#33393f', '#2b3036'], 1, 3, 0.45);
  });
}

// Trotoar: slab beton 2x2 dengan nat, bintik, dan noda.
function sidewalkTexture() {
  return makeTex(256, 256, (ctx, w, h) => {
    const rng = mulberry32(4242);
    ctx.fillStyle = '#c7c0ae';
    ctx.fillRect(0, 0, w, h);
    const slab = w / 2;
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        const tone = 0.92 + rng() * 0.16;
        ctx.fillStyle = shade('#c7c0ae', tone);
        ctx.fillRect(i * slab + 3, j * slab + 3, slab - 6, slab - 6);
      }
    }
    speckle(ctx, w, h, rng, 3800, ['#aca38e', '#ddd6c2', '#bcb49c', '#e8e0ca'], 1, 2.2, 0.5);
    stains(ctx, w, h, rng, 8, 'rgba(70,74,70,1)', 80, 0.16);
    cracks(ctx, w, h, rng, 5, '#5e6a66', 0.55);
    // Nat antar slab.
    ctx.fillStyle = '#3d4a4c'; // nat tegas tinta pudar
    ctx.fillRect(0, slab - 3, w, 6);
    ctx.fillRect(slab - 3, 0, 6, h);
    ctx.fillRect(0, 0, w, 4);
    ctx.fillRect(0, 0, 4, h);
    // Garis pemandu kuning pudar ala trotoar pantai.
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#f0b429'; // garis pemandu kuning marka
    ctx.fillRect(0, h - 26, w, 8);
    ctx.globalAlpha = 1;
  });
}

// Pasir pantai: krem hangat, riak angin, kerang & bintik gelap.
function sandTexture() {
  return makeTex(256, 256, (ctx, w, h) => {
    const rng = mulberry32(90210);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#f4ecd8');
    g.addColorStop(0.5, '#eedcb4');
    g.addColorStop(1, '#e6cf9b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Riak pasir bergelombang.
    ctx.lineWidth = 3;
    for (let i = 0; i < 26; i++) {
      const y0 = rng() * h;
      ctx.globalAlpha = 0.10 + rng() * 0.10;
      ctx.strokeStyle = rng() > 0.5 ? '#d9bd84' : '#fbf4e0';
      ctx.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const y = y0 + Math.sin(x * 0.03 + i) * 6;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    speckle(ctx, w, h, rng, 4500, ['#e0c48c', '#f7ecc8', '#d3b67e', '#fff8e2'], 1, 2, 0.55);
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
  return makeTex(256, 256, (ctx, w, h) => {
    const rng = mulberry32(555);
    ctx.fillStyle = '#2f7a57'; // rumput hijau daun
    ctx.fillRect(0, 0, w, h);
    // Bercak tanah / rumput kering.
    stains(ctx, w, h, rng, 12, 'rgba(157,179,138,1)', 90, 0.18); // bercak sage
    stains(ctx, w, h, rng, 10, 'rgba(20,70,50,1)', 100, 0.25);
    // Helai rumput.
    const greens = ['#256b4a', '#2e7d5b', '#3d9168', '#5da87e', '#9db38a'];
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 1600; i++) {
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
  return makeTex(256, 256, (ctx, w, h) => {
    const rng = mulberry32(2024);
    ctx.fillStyle = '#b9beb4';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 10; i++) {
      ctx.globalAlpha = 0.08 + rng() * 0.10;
      ctx.fillStyle = rng() > 0.5 ? '#a3aba2' : '#cdd2c6';
      ctx.fillRect(rng() * w, rng() * h, 80 + rng() * 200, 60 + rng() * 160);
    }
    ctx.globalAlpha = 1;
    speckle(ctx, w, h, rng, 4200, ['#9aa398', '#d2d6ca', '#aeb4a6'], 1, 2.2, 0.5);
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
// Gedung: 6 varian fasad kota Amerika klasik 90-an + emissiveMap
// jendela menyala kuning hangat. Tekstur TILEABLE vertikal (tanpa
// cornice/etalase yang ikut terulang di tengah gedung tinggi):
// pola lantai+jendela berulang mulus di semua sisi box.
// Varian: bata merah, beton krem, bata cokelat, stucco terakota,
// kantor beton abu-krem, motel stucco hangat.
// ------------------------------------------------------------
// Palet kota pesisir cerah: krem, sage, biru pudar, terakota, pasir, zaitun
// — bukan cokelat semua, biar tiap blok punya identitas dari jauh.
const BUILDING_STYLES = [
  { base: '#f4ecd8', trim: '#e8c877', glass: '#14424e', cols: 6, rows: 8,  lit: 0.34, brick: false }, // krem kertas
  { base: '#7fb3c8', trim: '#f4ecd8', glass: '#0d2b33', cols: 8, rows: 10, lit: 0.32, brick: false }, // biru pudar
  { base: '#5e9c8f', trim: '#f4ecd8', glass: '#0d2b33', cols: 7, rows: 9,  lit: 0.36, brick: false }, // teal muda
  { base: '#e08a6d', trim: '#f4ecd8', glass: '#173f4a', cols: 6, rows: 8,  lit: 0.38, brick: true },  // karang pudar
  { base: '#e8c877', trim: '#f4ecd8', glass: '#14424e', cols: 9, rows: 10, lit: 0.32, brick: false }, // kuning pasir
  { base: '#9db38a', trim: '#f4ecd8', glass: '#173f4a', cols: 7, rows: 8,  lit: 0.36, brick: false }, // hijau sage
];

function buildingPair(style, seed) {
  const W = 256, H = 256; // cukup untuk fasad tileable, hemat memori GPU
  // Jendela menyala ditentukan sekali, dipakai map + emissiveMap.
  // Semua kuning hangat (lampu ruangan), tidak ada neon pink/cyan.
  const rngPlan = mulberry32(seed);
  const litCols = ['#ffd9a0', '#ffc98a', '#ffe9bb'];
  const litMap = [];
  for (let r = 0; r < style.rows; r++) {
    litMap.push([]);
    for (let c = 0; c < style.cols; c++) {
      litMap[r].push(rngPlan() < style.lit ? litCols[(rngPlan() * 3) | 0] : null);
    }
  }

  const marginX = 18, topY = 12, bottomY = H - 12;
  const cellW = (W - marginX * 2) / style.cols;
  const cellH = (bottomY - topY) / style.rows;
  const winW = cellW * 0.56, winH = cellH * 0.58;

  const map = makeTex(W, H, (ctx, w, h) => {
    const rng = mulberry32(seed + 1);
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, shade(style.base, 0.86));
    g.addColorStop(0.25, style.base);
    g.addColorStop(0.8, shade(style.base, 0.97));
    g.addColorStop(1, shade(style.base, 0.78));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    if (style.brick) {
      // Nat bata: garis horizontal rapat + sambungan vertikal berselang.
      ctx.fillStyle = 'rgba(13,43,51,0.30)';
      for (let y = 0; y < h; y += 9) ctx.fillRect(0, y, w, 1.6);
      ctx.fillStyle = 'rgba(13,43,51,0.20)';
      for (let y = 0, row = 0; y < h; y += 9, row++) {
        for (let x = (row % 2) * 16; x < w; x += 32) ctx.fillRect(x, y, 1.6, 9);
      }
      speckle(ctx, w, h, rng, 1600, [shade(style.base, 0.88), shade(style.base, 1.1)], 2, 5, 0.3);
    } else {
      // Panel beton/stucco: sambungan panel besar + bintik halus.
      ctx.fillStyle = 'rgba(13,43,51,0.20)';
      for (let y = 0; y <= h; y += 64) ctx.fillRect(0, y - 1, w, 2.5);
      for (let x = 0; x <= w; x += 96) ctx.fillRect(x - 1, 0, 2.5, h);
      speckle(ctx, w, h, rng, 2200, [shade(style.base, 0.92), shade(style.base, 1.05)], 1, 2.4, 0.32);
    }
    stains(ctx, w, h, rng, 5, 'rgba(13,43,51,1)', 70, 0.08);
    // Pilaster antar kolom + garis lantai (trim klasik, tidak menyala).
    ctx.fillStyle = shade(style.base, 0.9);
    for (let c = 0; c <= style.cols; c++) {
      ctx.fillRect(marginX + c * cellW - 2.5, topY - 6, 5, bottomY - topY + 12);
    }
    ctx.fillStyle = shade(style.trim, 0.92);
    for (let r = 0; r <= style.rows; r++) {
      ctx.fillRect(marginX - 7, topY + r * cellH - 1.6, w - marginX * 2 + 14, 3.2);
    }
    // Jendela berkusen dengan ambang (sill) terang.
    for (let r = 0; r < style.rows; r++) {
      for (let c = 0; c < style.cols; c++) {
        const x = marginX + c * cellW + (cellW - winW) / 2;
        const y = topY + r * cellH + (cellH - winH) / 2;
        const lit = litMap[r][c];
        ctx.fillStyle = shade(style.base, 0.6);
        ctx.fillRect(x - 2.5, y - 2.5, winW + 5, winH + 5);
        ctx.fillStyle = style.trim;
        ctx.fillRect(x - 3.5, y + winH + 2.5, winW + 7, 3);
        if (lit) {
          const wg = ctx.createLinearGradient(x, y, x, y + winH);
          wg.addColorStop(0, mixColor(lit, '#ffffff', 0.3));
          wg.addColorStop(1, shade(lit, 0.8));
          ctx.fillStyle = wg;
        } else {
          const wg = ctx.createLinearGradient(x, y, x + winW, y + winH);
          wg.addColorStop(0, mixColor(style.glass, '#bfe3ea', 0.45)); // pantulan langit pucat
          wg.addColorStop(0.45, style.glass);
          wg.addColorStop(1, shade(style.glass, 0.62));
          ctx.fillStyle = wg;
        }
        ctx.fillRect(x, y, winW, winH);
        ctx.fillStyle = 'rgba(13,43,51,0.6)';
        ctx.fillRect(x + winW / 2 - 1.2, y, 2.4, winH);
        ctx.fillRect(x, y + winH / 2 - 1, winW, 2);
        if (rng() > 0.64) { // tirai
          ctx.globalAlpha = 0.32;
          ctx.fillStyle = '#f4ecd8';
          ctx.fillRect(x, y, winW * (0.3 + rng() * 0.4), winH);
          ctx.globalAlpha = 1;
        }
        if (rng() > 0.74) { // unit AC jendela
          ctx.fillStyle = '#d8d2c2';
          ctx.fillRect(x + winW * 0.2, y + winH + 5, winW * 0.6, 5.5);
          ctx.fillStyle = 'rgba(61,74,76,0.8)';
          ctx.fillRect(x + winW * 0.2, y + winH + 7.5, winW * 0.6, 1.6);
        }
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
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(x + winW / 2 - 1.2, y, 2.4, winH);
        ctx.fillRect(x, y + winH / 2 - 1, winW, 2);
      }
    }
  });

  return { map, emissive };
}

// ------------------------------------------------------------
// Papan nama toko klasik: huruf cat krem/kuning di papan gelap
// berbingkai, bayangan cat sederhana. API tetap bernama neon()
// supaya pemanggil lama tidak berubah; tampilannya bukan neon.
// ------------------------------------------------------------
function neonTexture(text, color) {
  const label = String(text || 'TOKO AYAM').toUpperCase();
  const col = cssColor(color === undefined ? '#f0b429' : color);
  return makeTex(256, 64, (ctx, w, h) => {
    const rng = mulberry32(label.length * 131 + 17);
    ctx.clearRect(0, 0, w, h);
    roundedRectPath(ctx, 4, 4, w - 8, h - 8, 14);
    ctx.fillStyle = '#0d2b33'; // papan tinta teal
    ctx.fill();
    speckle(ctx, w, h, rng, 260, ['#173f4a', '#081c22'], 1, 2, 0.4);
    ctx.strokeStyle = col;
    ctx.lineWidth = 5;
    roundedRectPath(ctx, 12, 12, w - 24, h - 24, 10);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(244,236,216,0.55)';
    ctx.lineWidth = 1.6;
    roundedRectPath(ctx, 20, 20, w - 40, h - 40, 8);
    ctx.stroke();
    let fontSize = 30;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const setFont = (sz) => { ctx.font = '900 ' + sz + 'px Arial, sans-serif'; };
    setFont(fontSize);
    while (ctx.measureText(label).width > w - 48 && fontSize > 14) {
      fontSize -= 4;
      setFont(fontSize);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; // bayangan cat
    ctx.fillText(label, w / 2 + 2.5, h / 2 + 3.5);
    ctx.fillStyle = col;
    ctx.fillText(label, w / 2, h / 2 + 1);
    ctx.fillStyle = 'rgba(255,250,238,0.85)'; // highlight tipis huruf
    ctx.fillText(label, w / 2, h / 2 - 0.8);
  });
}

// ------------------------------------------------------------
// Kontainer kargo: dinding bergelombang, rangka, pintu, karat,
// stensil AYAM CARGO. Warna dasar bisa diatur.
// ------------------------------------------------------------
function containerTexture(color) {
  const base = cssColor(color === undefined ? '#d9481c' : color);
  return makeTex(256, 128, (ctx, w, h) => {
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
    ctx.font = '900 30px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AYAM CARGO', w / 2, 46);
    ctx.font = '700 15px "Courier New", monospace';
    ctx.globalAlpha = 0.75;
    ctx.fillText('AYAM 1992-25 KOTA', w / 2, h - 26);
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
  const base = cssColor(color === undefined ? 0xd9481c : color);
  return makeTex(128, 128, (ctx, w, h) => {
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
    for (let i = 0; i < 1600; i++) {
      ctx.globalAlpha = 0.10 + rng() * 0.35;
      ctx.fillStyle = rng() > 0.5 ? '#ffffff' : shade(base, 0.6);
      ctx.fillRect(rng() * w, rng() * h, 1.3, 1.3);
    }
    ctx.globalAlpha = 1;
  });
}

// Atap: kerikil netral terang; warna akhir tinta teal / terakota gelap
// datang dari tint vertex (matRoof) atau warna material (matRoofPlain).
function roofTexture() {
  return makeTex(256, 256, (ctx, w, h) => {
    const rng = mulberry32(31415);
    ctx.fillStyle = '#c9c2b4';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, rng, 7000, ['#a89c8c', '#ddd6c6', '#bcb2a0', '#98907e'], 1, 2.4, 0.6);
    for (let i = 0; i < 6; i++) { // tambalan tar cokelat tua
      ctx.globalAlpha = 0.3 + rng() * 0.25;
      ctx.fillStyle = '#8f8474';
      ctx.fillRect(rng() * w, rng() * h, 34 + rng() * 80, 26 + rng() * 70);
    }
    ctx.globalAlpha = 1;
    stains(ctx, w, h, rng, 6, 'rgba(61,74,76,1)', 60, 0.2);
    // Sambungan lembaran atap + garis sirap.
    ctx.fillStyle = 'rgba(13,43,51,0.55)';
    for (let x = 0; x <= w; x += 64) ctx.fillRect(x - 1.5, 0, 3, h);
    for (let y = 0; y <= h; y += 64) ctx.fillRect(0, y - 1.5, w, 3);
    ctx.fillStyle = 'rgba(244,236,216,0.45)';
    for (let y = 16; y < h; y += 16) ctx.fillRect(0, y, w, 1.4);
  });
}

// Helipad: lingkaran kuning, huruf H putih, ring batas.
function helipadTexture() {
  return makeTex(256, 256, (ctx, w, h) => {
    const rng = mulberry32(8080);
    ctx.fillStyle = '#33393f';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, rng, 3200, ['#2b3036', '#454d55', '#525a61'], 1, 2.4, 0.5);
    stains(ctx, w, h, rng, 6, 'rgba(16,16,18,1)', 80, 0.2);
    const cx = w / 2, cy = h / 2;
    // Ring luar kuning.
    ctx.strokeStyle = '#f0b429';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, 109, 0, Math.PI * 2);
    ctx.stroke();
    // Ring dalam putih tipis.
    ctx.strokeStyle = 'rgba(245,247,248,0.9)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 96, 0, Math.PI * 2);
    ctx.stroke();
    // Huruf H besar.
    ctx.fillStyle = '#f4ecd8';
    ctx.fillRect(cx - 48, cy - 60, 26, 120);
    ctx.fillRect(cx + 22, cy - 60, 26, 120);
    ctx.fillRect(cx - 48, cy - 13, 96, 26);
    // Tanda sudut landasan.
    ctx.fillStyle = '#f0b429';
    for (const [x, y] of [[13, 13], [w - 33, 13], [13, h - 33], [w - 33, h - 33]]) {
      ctx.fillRect(x, y, 20, 20);
    }
    speckle(ctx, w, h, rng, 900, ['#33393f'], 1, 3, 0.4);
  });
}

// Landasan pacu: aspal gelap, garis tengah, threshold, nomor landasan.
// Arah landasan = sumbu V.
function runwayTexture() {
  return makeTex(256, 256, (ctx, w, h) => {
    const rng = mulberry32(2709);
    ctx.fillStyle = '#2e343a';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      ctx.globalAlpha = 0.10 + rng() * 0.1;
      ctx.fillStyle = rng() > 0.5 ? '#262c31' : '#3a4148';
      ctx.fillRect(rng() * w, rng() * h, 44 + rng() * 100, 34 + rng() * 84);
    }
    ctx.globalAlpha = 1;
    speckle(ctx, w, h, rng, 4200, ['#23282d', '#424a52', '#50585f'], 1, 2.2, 0.5);
    ctx.globalAlpha = 0.2; // bekas ban zona sentuh
    ctx.fillStyle = '#1a1917';
    ctx.fillRect(w * 0.38, 0, 15, h);
    ctx.fillRect(w * 0.58, 0, 15, h);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(238,236,228,0.9)'; // garis tepi
    ctx.fillRect(7, 0, 4.5, h);
    ctx.fillRect(w - 12, 0, 4.5, h);
    // Garis tengah putus-putus (satu dash per tile).
    ctx.fillRect(w / 2 - 4, h * 0.18, 8, h * 0.64);
    speckle(ctx, w, h, rng, 350, ['#2e343a'], 1, 2.6, 0.4);
  });
}

// Dek jembatan: beton + aspal tengah, marka, sambungan ekspansi,
// strip hazard di tepi. Arah jembatan = sumbu V.
function bridgeTexture() {
  return makeTex(256, 256, (ctx, w, h) => {
    const rng = mulberry32(64080);
    ctx.fillStyle = '#aeb6ae';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, rng, 2800, ['#7c8083', '#a2a6a8', '#93979a'], 1, 2.2, 0.5);
    // Jalur aspal di tengah.
    ctx.fillStyle = '#33393f';
    ctx.fillRect(32, 0, w - 64, h);
    speckle(ctx, w, h, rng, 2400, ['#26292e', '#454a52'], 1, 2.4, 0.45);
    stains(ctx, w, h, rng, 7, 'rgba(14,14,16,1)', 70, 0.18);
    // Garis tepi + garis tengah ganda kuning.
    ctx.fillStyle = 'rgba(238,240,242,0.9)';
    ctx.fillRect(39, 0, 4, h);
    ctx.fillRect(w - 43, 0, 4, h);
    ctx.fillStyle = 'rgba(240,180,41,0.92)'; // kuning marka
    ctx.fillRect(w / 2 - 8, 0, 4.5, h);
    ctx.fillRect(w / 2 + 4, 0, 4.5, h);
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
    for (const x0 of [0, w - 28]) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, 0, 28, h);
      ctx.clip();
      for (let y = -28; y < h + 28; y += 28) {
        ctx.fillStyle = '#f0b429';
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x0 + 28, y + 14);
        ctx.lineTo(x0 + 28, y + 28);
        ctx.lineTo(x0, y + 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#0d2b33';
        ctx.beginPath();
        ctx.moveTo(x0, y + 14);
        ctx.lineTo(x0 + 28, y + 28);
        ctx.lineTo(x0 + 56, y + 84);
        ctx.lineTo(x0, y + 28);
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
      mat.emissive.setHex(0xffdfae); // kuning hangat lampu ruangan
    }
    if ('emissiveIntensity' in mat) {
      mat.emissiveIntensity = 0.05 + t * 1.15;
    }
  }
  return t;
}

// Alias sesuai nama yang disebut di kontrak.
export const updateBuildingGlow = setWindowGlow;
