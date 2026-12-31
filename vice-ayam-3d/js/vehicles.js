// AYAM KOTA 3D — vehicles.js
// VehicleManager: model prosedural 9 tipe + fisika arcade darat/heli/boat.
// Konvensi kontrak: model menghadap +Z lokal, forward = (sin h, 0, cos h),
// group.rotation.y = heading. Steer positif = heading bertambah (belok ke +X lokal).
import * as THREE from 'three';
import { CONFIG, VEHICLE_DEFS, bus, state, clamp, lerp, rand } from './config.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => clamp(v, 0, 1);
const ZERO_CTRL = { throttle: 0, steer: 0, brake: 0, handbrake: 0, nitro: 0, up: 0, down: 0, yaw: 0 };

const PALETTE = [0xd9481c, 0x14707e, 0xf0b429, 0xf4ecd8, 0x2e7d5b, 0x7fb3c8,
  0xe08a6d, 0x5e9c8f, 0x9db38a, 0x0d2b33, 0xe8c877, 0xfbf7ec]; // palet kota pesisir
// Nama tampil generik per tipe (menimpa nama config agar tema konsisten).
const DISPLAY_NAMES = {
  hypercar: 'Sport GT V8', muscle: 'Muscle V8 Klasik', suv: 'SUV Keluarga',
  moto: 'Motor Sport 900', police: 'Mobil Polisi Kota', swat: 'Truk SWAT',
  taxi: 'Taksi Kota Kuning', heli: 'Heli Wisata', boat: 'Speedboat Pantai',
};
// Warna cat dari luar (config/traffic/spray) dijaga tetap dalam palet:
// saturasi dibatasi seperlunya, ungu/magenta digeser ke merah karang.
const _hslTmp = {};
function classicColor(color) {
  const c = new THREE.Color(color);
  c.getHSL(_hslTmp);
  let h = _hslTmp.h;
  if (h > 0.72 && h < 0.97) h = 0.045; // ungu/pink -> merah karang
  const neutral = _hslTmp.s < 0.12; // putih/krem/hitam/abu tetap apa adanya
  const lMax = neutral ? 0.94 : 0.82, lMin = neutral ? 0.08 : 0.18; // krem & biru pudar tetap terang
  c.setHSL(h, Math.min(_hslTmp.s, 0.78), Math.min(lMax, Math.max(lMin, _hslTmp.l)));
  return c.getHex();
}

// Dimensi fisik/visual per tipe (meter). radius = lingkaran tabrakan antar kendaraan.
const DIMS = {
  hypercar: { L: 4.7, W: 2.0, H: 1.18, wheelR: 0.36, wheelbase: 2.9, track: 1.68, radius: 1.72, mass: 1.0 },
  muscle:   { L: 5.0, W: 2.05, H: 1.38, wheelR: 0.38, wheelbase: 3.0, track: 1.7, radius: 1.8, mass: 1.25 },
  suv:      { L: 4.9, W: 2.1, H: 1.86, wheelR: 0.44, wheelbase: 2.95, track: 1.74, radius: 1.82, mass: 1.6 },
  moto:     { L: 2.25, W: 0.72, H: 1.28, wheelR: 0.34, wheelbase: 1.46, track: 0, radius: 0.8, mass: 0.35 },
  police:   { L: 4.9, W: 2.0, H: 1.45, wheelR: 0.37, wheelbase: 2.95, track: 1.68, radius: 1.78, mass: 1.3 },
  swat:     { L: 6.4, W: 2.5, H: 2.95, wheelR: 0.52, wheelbase: 3.9, track: 2.0, radius: 2.35, mass: 3.4 },
  taxi:     { L: 4.9, W: 2.0, H: 1.45, wheelR: 0.37, wheelbase: 2.95, track: 1.68, radius: 1.78, mass: 1.25 },
  heli:     { L: 8.6, W: 2.3, H: 2.9, wheelR: 0, wheelbase: 0, track: 0, radius: 2.5, mass: 2.4 },
  boat:     { L: 6.3, W: 2.3, H: 1.7, wheelR: 0, wheelbase: 0, track: 0, radius: 2.25, mass: 1.5 },
};

// Fallback bila VEHICLE_DEFS di config belum lengkap untuk suatu tipe.
const FALLBACK_DEFS = {
  hypercar: { name: 'Ayam GT Hyper', kind: 'car', maxSpeed: 64, accel: 24, brake: 30, handling: 1.15, grip: 0.95, health: 130, color: 0xd9481c, price: 250000 },
  muscle:   { name: 'Muscle V8 Klasik', kind: 'car', maxSpeed: 50, accel: 19, brake: 24, handling: 0.85, grip: 0.75, health: 170, color: 0xe08a6d, price: 45000 },
  suv:      { name: 'SUV Keluarga', kind: 'car', maxSpeed: 43, accel: 15, brake: 22, handling: 0.8, grip: 0.85, health: 220, color: 0x2e7d5b, price: 38000 },
  moto:     { name: 'Motor Sport 900', kind: 'moto', maxSpeed: 58, accel: 23, brake: 26, handling: 1.25, grip: 0.8, health: 80, color: 0xf0b429, price: 18000 },
  police:   { name: 'Mobil Polisi Kota', kind: 'car', maxSpeed: 54, accel: 20, brake: 27, handling: 1.0, grip: 0.9, health: 190, color: 0xf4ecd8, price: 0 },
  swat:     { name: 'Truk SWAT', kind: 'car', maxSpeed: 37, accel: 12, brake: 20, handling: 0.65, grip: 0.9, health: 420, color: 0x0d2b33, price: 0 },
  taxi:     { name: 'Taksi Kota Kuning', kind: 'car', maxSpeed: 42, accel: 15, brake: 23, handling: 0.9, grip: 0.85, health: 150, color: 0xf0b429, price: 12000 },
  heli:     { name: 'Heli Wisata', kind: 'heli', maxSpeed: 56, accel: 17, brake: 14, handling: 1.0, grip: 0.8, health: 260, color: 0x14707e, price: 400000 },
  boat:     { name: 'Speedboat Pantai', kind: 'boat', maxSpeed: 31, accel: 11, brake: 8, handling: 0.85, grip: 0.7, health: 170, color: 0xf4ecd8, price: 60000 },
};

// Normalisasi def dari config: terima maxSpeed m/s atau km/h, accel m/s^2 atau
// faktor kecil, handling/grip faktor 0..1 atau nilai absolut.
function normalizeDef(type) {
  const raw = { ...FALLBACK_DEFS[type], ...((VEHICLE_DEFS && VEHICLE_DEFS[type]) || {}) };
  // Hormati nama config yang sudah generik; ganti hanya bila masih bertema lama.
  if (!raw.name || /vice|leonida|neon/i.test(raw.name)) raw.name = DISPLAY_NAMES[type] || raw.name;
  let maxSpeed = Number(raw.maxSpeed) || 40;
  if (maxSpeed > 90) maxSpeed /= 3.6; // km/h -> m/s
  let accel = Number(raw.accel) || 15;
  if (accel < 3) accel *= 16;
  let brake = Number(raw.brake) || 22;
  if (brake < 3) brake *= 20;
  const handlingRaw = Number(raw.handling) || 1;
  const handling = handlingRaw <= 1.3 ? 0.62 + handlingRaw * 0.58 : clamp(handlingRaw / 1.6, 0.6, 1.8);
  const gripRaw = Number(raw.grip) || 0.85;
  const gripRate = gripRaw <= 1.5 ? 3.5 + gripRaw * 7.5 : clamp(gripRaw, 3, 14);
  return {
    raw,
    kind: raw.kind || FALLBACK_DEFS[type].kind,
    maxSpeed: clamp(maxSpeed, 12, 78),
    accel: clamp(accel, 5, 32),
    brake: clamp(brake, 8, 36),
    handling,
    gripRate,
    health: clamp(Number(raw.health) || 150, 40, 2500),
  };
}

// ---------- material & geometri bersama ----------
const _matCache = new Map();
function stdMat(color, rough = 0.6, metal = 0.1) {
  const key = `${color}|${rough}|${metal}`;
  let m = _matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    _matCache.set(key, m);
  }
  return m;
}
const MAT = {
  black: () => stdMat(0x0d2b33, 0.85, 0.15),
  trim: () => stdMat(0x173f4a, 0.7, 0.25),
  chrome: () => stdMat(0xd8e6e8, 0.28, 0.85),
  tire: () => stdMat(0x1c2126, 0.96, 0.0),
  cream: () => stdMat(0xf4ecd8, 0.75, 0.0),
  redSeat: () => stdMat(0xd9481c, 0.8, 0.0),
  orange: () => stdMat(0xd9481c, 0.6, 0.05), // aksen merah karang
  plate: () => stdMat(0xfbf7ec, 0.5, 0.05),
  darkMetal: () => stdMat(0x2a454e, 0.45, 0.7),
};
const _unitBox = new THREE.BoxGeometry(1, 1, 1); _unitBox.userData.shared = true;
const _unitSphere = new THREE.SphereGeometry(0.5, 14, 10); _unitSphere.userData.shared = true;
const _cylCache = new Map();
function cylGeo(rTop, rBot, len, seg) {
  const key = `${rTop.toFixed(3)}|${rBot.toFixed(3)}|${len.toFixed(3)}|${seg}`;
  let g = _cylCache.get(key);
  if (!g) { g = new THREE.CylinderGeometry(rTop, rBot, len, seg); g.userData.shared = true; _cylCache.set(key, g); }
  return g;
}

function box(parent, w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(_unitBox, mat);
  m.scale.set(w, h, d); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = Math.max(w, h, d) >= 1.1; m.receiveShadow = true; // trim kecil tanpa bayangan
  parent.add(m); return m;
}
function cyl(parent, rTop, rBot, len, x, y, z, mat, rx = 0, ry = 0, rz = 0, seg = 14) {
  const m = new THREE.Mesh(cylGeo(rTop, rBot, len, seg), mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = len >= 1.1 && rTop >= 0.18; m.receiveShadow = true;
  parent.add(m); return m;
}
function sph(parent, sx, sy, sz, x, y, z, mat) {
  const m = new THREE.Mesh(_unitSphere, mat);
  m.scale.set(sx, sy, sz); m.position.set(x, y, z);
  m.castShadow = Math.max(sx, sy, sz) >= 0.8; m.receiveShadow = true;
  parent.add(m); return m;
}
// Tabung di antara dua titik (fork, rel, skid, bull bar, sangkar, dll).
const _up = V3(0, 1, 0);
function tube(parent, ax, ay, az, bx, by, bz, r, mat) {
  const a = V3(ax, ay, az), b = V3(bx, by, bz);
  const dir = b.clone().sub(a); const len = dir.length();
  const m = new THREE.Mesh(cylGeo(r, r, len, 10), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(_up, dir.normalize());
  m.castShadow = false; // tabung ramping: bayangannya tidak terbaca
  parent.add(m); return m;
}
// Profil samping [x=maju(+Z), y=atas] di-extrude selebar `width` -> bodi mobil.
function extrudeProfile(parent, points, width, mat, bevel = 0.05) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, width - bevel * 2), bevelEnabled: bevel > 0,
    bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: 2, steps: 1,
  });
  geo.translate(0, 0, -Math.max(0.05, width - bevel * 2) / 2);
  geo.rotateY(-Math.PI / 2); // shape +x -> +Z (depan), extrude -> sumbu X
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
// Outline tampak atas [x=samping, y=maju] di-extrude ke atas -> lambung boat/dek.
function extrudeTop(parent, points, height, yBase, mat, bevel = 0.08) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, height - bevel * 2), bevelEnabled: bevel > 0,
    bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: 2, steps: 1,
  });
  geo.rotateX(Math.PI / 2); // shape +y -> +Z, extrude -> -Y
  geo.translate(0, yBase + height - bevel, 0);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}

// Tekstur label prosedural (POLICE / TAXI / SWAT / papan nama), di-cache per teks+warna.
const _labelTexCache = new Map();
const _sharedTextures = new Set(); // tekstur bersama: jangan di-dispose saat kendaraan dihapus
function labelTexture(text, bg, fg, w = 256, h = 64) {
  const key = `${text}|${bg}|${fg}|${w}x${h}`;
  const cached = _labelTexCache.get(key);
  if (cached) return cached;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 ${Math.floor(h * 0.62)}px Arial, sans-serif`;
  g.fillText(text, w / 2, h / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 2;
  _labelTexCache.set(key, tex);
  _sharedTextures.add(tex);
  return tex;
}
function checkerTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 32;
  const g = c.getContext('2d');
  for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) {
    g.fillStyle = (i + j) % 2 ? '#0d2b33' : '#f4ecd8';
    g.fillRect(i * 16, j * 16, 16, 16);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 2;
  return tex;
}
let _checkerTex = null;
let _checkerMat = null;
const _labelMatCache = new Map();
function sideLabel(parent, text, bg, fg, x, y, z, w, h) {
  const tex = labelTexture(text, bg, fg);
  const key = `${text}|${bg}|${fg}`;
  let mat = _labelMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.1 });
    _labelMatCache.set(key, mat);
  }
  for (const s of [1, -1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    p.position.set(s * x, y, z);
    p.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    parent.add(p);
  }
  return mat;
}

// ---------- roda ----------
function makeWheel(parent, x, z, r, width, steerable, rear) {
  const pivot = new THREE.Group();
  pivot.position.set(x, r, z);
  const spin = new THREE.Group();
  pivot.add(spin);
  cyl(spin, r, r, width, 0, 0, 0, MAT.tire(), 0, 0, Math.PI / 2, 16).castShadow = true; // ban tetap berbayang
  cyl(spin, r * 0.58, r * 0.58, width + 0.03, 0, 0, 0, MAT.darkMetal(), 0, 0, Math.PI / 2, 12);
  for (let i = 0; i < 3; i++) {
    box(spin, width + 0.05, r * 1.5, r * 0.3, 0, 0, 0, MAT.chrome(), (i * Math.PI) / 3, 0, 0);
  }
  cyl(spin, r * 0.2, r * 0.2, width + 0.07, 0, 0, 0, MAT.chrome(), 0, 0, Math.PI / 2, 12);
  parent.add(pivot);
  return { pivot, spin, r, steerable: !!steerable, rear: !!rear, baseY: r, x, z };
}
function wheelArches(parent, dims, y) {
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    cyl(parent, dims.wheelR + 0.1, dims.wheelR + 0.1, 0.07,
      sx * (dims.W / 2 - 0.015), y, sz * dims.wheelbase / 2, MAT.black(), 0, 0, Math.PI / 2, 14);
  }
}
function addWheels(parent, dims, width = 0.3) {
  const wheels = [];
  for (const sx of [1, -1]) {
    wheels.push(makeWheel(parent, sx * dims.track / 2, dims.wheelbase / 2, dims.wheelR, width, true, false));
    wheels.push(makeWheel(parent, sx * dims.track / 2, -dims.wheelbase / 2, dims.wheelR, width, false, true));
  }
  return wheels;
}

// Knalpot + api nitro (cone emissive/additive, skala berkedip saat nitro aktif).
const _flameMat = new THREE.MeshBasicMaterial({ color: 0xff8c1a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
const _flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
function addExhaust(parent, parts, x, y, z) {
  cyl(parent, 0.055, 0.065, 0.34, x, y, z, MAT.chrome(), Math.PI / 2, 0, 0, 12);
  cyl(parent, 0.045, 0.045, 0.05, x, y, z - 0.18, MAT.black(), Math.PI / 2, 0, 0, 12);
  parts.exhausts.push(V3(x, y, z - 0.2));
  const flame = new THREE.Group();
  flame.position.set(x, y, z - 0.2);
  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.17, 1.25, 12), _flameMat);
  outer.rotation.x = -Math.PI / 2; outer.position.z = -0.62;
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.85, 10), _flameCoreMat);
  core.rotation.x = -Math.PI / 2; core.position.z = -0.42;
  flame.add(outer, core);
  flame.visible = false;
  parent.add(flame);
  parts.flames.push(flame);
}

// Lampu depan/belakang/mundur + indikator, memakai material emissive unik per kendaraan.
function carLights(parent, parts, dims, yFront, yRear, sleek = false) {
  const { L, W } = dims;
  for (const s of [1, -1]) {
    box(parent, sleek ? 0.52 : 0.44, sleek ? 0.13 : 0.18, 0.07, s * W * 0.33, yFront, L / 2 + 0.01, parts.headMat, 0, 0, sleek ? -s * 0.1 : 0);
    box(parent, 0.16, 0.1, 0.06, s * W * 0.47, yFront, L / 2 + 0.01, parts.indMat);
    box(parent, 0.46, 0.15, 0.07, s * W * 0.32, yRear, -L / 2 - 0.01, parts.tailMat);
    box(parent, 0.18, 0.09, 0.06, s * W * 0.08, yRear, -L / 2 - 0.01, parts.revMat);
  }
}
// Detail umum mobil: bemper, grill, kaca spion, seam pintu, handle, plat, skirt.
function carDetails(parent, parts, dims, o) {
  const { L, W } = dims;
  box(parent, W * 0.58, 0.2, 0.07, 0, o.grilleY, L / 2 + 0.01, MAT.black());
  box(parent, W * 0.96, 0.24, 0.16, 0, 0.34, L / 2 - 0.02, o.bumperMat || MAT.trim());
  box(parent, W * 0.96, 0.24, 0.16, 0, 0.36, -L / 2 + 0.02, o.bumperMat || MAT.trim());
  box(parent, 0.52, 0.15, 0.04, 0, 0.52, -L / 2 - 0.06, MAT.plate());
  box(parent, 0.52, 0.15, 0.04, 0, 0.42, L / 2 + 0.07, MAT.plate());
  for (const s of [1, -1]) {
    box(parent, 0.07, 0.16, L * 0.52, s * (W / 2 - 0.01), 0.24, 0, MAT.black()); // side skirt
    tube(parent, s * W * 0.4, o.mirrorY, o.mirrorZ, s * (W / 2 + 0.1), o.mirrorY + 0.03, o.mirrorZ, 0.025, MAT.black());
    box(parent, 0.07, 0.17, 0.26, s * (W / 2 + 0.13), o.mirrorY + 0.03, o.mirrorZ, parts.paint);
    for (const dz of o.doorZ) box(parent, 0.025, 0.52, 0.035, s * (W / 2 + 0.004), o.doorY, dz, MAT.black());
    box(parent, 0.03, 0.045, 0.24, s * (W / 2 + 0.01), o.doorY + 0.22, o.doorZ[0] - 0.35, MAT.chrome());
  }
}
// Lightbar sirine merah/biru di atap.
function lightbar(parent, parts, y, z, w = 1.25) {
  box(parent, w, 0.09, 0.34, 0, y, z, MAT.black());
  box(parent, w * 0.46, 0.15, 0.3, -w * 0.25, y + 0.1, z, parts.sirenRed);
  box(parent, w * 0.46, 0.15, 0.3, w * 0.25, y + 0.1, z, parts.sirenBlue);
  const light = new THREE.PointLight(0xd9481c, 0, 30, 1.8);
  light.position.set(0, y + 0.45, z);
  light.visible = false; // hanya sirine terdekat yang dinyalakan di update()
  parent.add(light);
  parts.sirenLight = light;
}

// ---------- builder model per tipe ----------
// ctx: {paint, glass, parts, opts, dims}; root = grup tilt (pitch/roll visual).
function buildHypercar(root, ctx) {
  const { paint, glass, parts, dims } = ctx;
  extrudeProfile(root, [[-2.35, 0.3], [-2.4, 0.64], [-1.75, 0.8], [-0.4, 0.74], [0.95, 0.58], [2.05, 0.42], [2.4, 0.3], [2.36, 0.17], [-2.3, 0.15]], dims.W, paint, 0.07);
  extrudeProfile(root, [[-1.6, 0.68], [-1.18, 1.08], [-0.15, 1.17], [0.78, 0.92], [1.3, 0.6], [1.24, 0.56], [-1.55, 0.58]], dims.W * 0.74, glass, 0.06);
  box(root, 1.28, 0.07, 1.25, 0, 1.15, -0.32, paint, 0.03, 0, 0); // panel atap
  box(root, 0.34, 0.035, 3.4, 0, 0.79, -0.55, MAT.black(), -0.045, 0, 0); // stripe tengah
  // spoiler belakang + strut
  box(root, 1.86, 0.06, 0.42, 0, 1.06, -2.28, MAT.black(), 0.14, 0, 0);
  for (const s of [1, -1]) {
    box(root, 0.07, 0.34, 0.3, s * 0.62, 0.88, -2.26, MAT.black(), 0.1, 0, 0);
    box(root, 0.05, 0.2, 0.46, s * 0.94, 1.05, -2.28, MAT.black(), 0.14, 0, 0); // endplate
    box(root, 0.06, 0.3, 0.85, s * (dims.W / 2 - 0.01), 0.52, -0.95, MAT.black()); // intake samping
    cyl(root, 0.09, 0.09, 0.06, s * 0.68, 0.34, dims.L / 2 + 0.03, parts.headMat, Math.PI / 2, 0, 0, 14); // fog lamp
  }
  box(root, 1.9, 0.09, 0.5, 0, 0.14, 2.28, MAT.black()); // splitter depan
  box(root, 1.7, 0.2, 0.12, 0, 0.3, -2.42, MAT.black()); // diffuser
  for (let i = -2; i <= 2; i++) box(root, 0.05, 0.17, 0.14, i * 0.32, 0.3, -2.44, MAT.darkMetal());
  wheelArches(root, dims, dims.wheelR);
  parts.wheels = addWheels(root, dims, 0.34);
  carLights(root, parts, dims, 0.52, 0.62, true);
  carDetails(root, parts, dims, { grilleY: 0.36, mirrorY: 0.88, mirrorZ: 0.95, doorZ: [0.55, -0.75], doorY: 0.52 });
  addExhaust(root, parts, -0.42, 0.3, -2.42);
  addExhaust(root, parts, 0.42, 0.3, -2.42);
}

function buildMuscle(root, ctx) {
  const { paint, glass, parts, dims } = ctx;
  extrudeProfile(root, [[-2.5, 0.32], [-2.54, 0.86], [-1.95, 0.94], [0.65, 0.97], [2.2, 0.9], [2.54, 0.74], [2.52, 0.32], [-2.45, 0.28]], dims.W, paint, 0.06);
  extrudeProfile(root, [[-1.55, 0.9], [-1.28, 1.33], [-0.1, 1.38], [0.58, 1.3], [1.08, 0.96], [1.02, 0.9], [-1.5, 0.88]], dims.W * 0.8, glass, 0.05);
  box(root, 1.5, 0.08, 1.5, 0, 1.37, -0.35, paint); // atap
  for (const s of [1, -1]) { // racing stripes kap + atap + bagasi
    box(root, 0.3, 0.03, 1.7, s * 0.24, 0.985, 1.45, MAT.cream(), -0.02, 0, 0);
    box(root, 0.3, 0.03, 1.5, s * 0.24, 1.425, -0.35, MAT.cream());
    box(root, 0.3, 0.03, 0.85, s * 0.24, 0.96, -2.05, MAT.cream(), 0.05, 0, 0);
    cyl(root, 0.13, 0.13, 0.08, s * 0.62, 0.72, dims.L / 2 + 0.02, parts.headMat, Math.PI / 2, 0, 0, 18); // lampu bulat
    cyl(root, 0.09, 0.09, 0.08, s * 0.9, 0.72, dims.L / 2 + 0.02, parts.headMat, Math.PI / 2, 0, 0, 16);
    cyl(root, 0.05, 0.05, 1.5, s * (dims.W / 2 + 0.02), 0.3, -0.4, MAT.chrome(), Math.PI / 2, 0, 0, 10); // side pipe
  }
  box(root, 0.62, 0.17, 0.85, 0, 1.04, 1.35, MAT.black()); // hood scoop
  box(root, 0.5, 0.1, 0.06, 0, 1.03, 1.79, MAT.darkMetal());
  box(root, 1.8, 0.07, 0.3, 0, 1.0, -2.42, paint, 0.2, 0, 0); // ducktail
  wheelArches(root, dims, dims.wheelR);
  parts.wheels = addWheels(root, dims, 0.36);
  carLights(root, parts, dims, 0.72, 0.74);
  carDetails(root, parts, dims, { grilleY: 0.66, mirrorY: 1.08, mirrorZ: 0.82, doorZ: [0.6, -0.85], doorY: 0.62, bumperMat: MAT.chrome() });
  addExhaust(root, parts, -0.55, 0.3, -2.5);
  addExhaust(root, parts, 0.55, 0.3, -2.5);
}

function buildSuv(root, ctx) {
  const { paint, glass, parts, dims } = ctx;
  extrudeProfile(root, [[-2.45, 0.38], [-2.5, 1.06], [-2.2, 1.14], [1.4, 1.12], [2.28, 0.96], [2.5, 0.72], [2.46, 0.38], [-2.4, 0.34]], dims.W, paint, 0.07);
  extrudeProfile(root, [[-2.28, 1.06], [-2.18, 1.8], [0.55, 1.84], [1.28, 1.28], [1.38, 1.06], [-2.2, 1.04]], dims.W * 0.88, glass, 0.05);
  box(root, 1.78, 0.09, 2.85, 0, 1.85, -0.82, paint); // atap
  for (const s of [1, -1]) {
    box(root, 0.09, 0.78, 0.14, s * (dims.W * 0.44), 1.45, -2.16, paint); // pilar belakang
    box(root, 0.09, 0.72, 0.13, s * (dims.W * 0.44), 1.45, -0.75, paint); // pilar tengah
    tube(root, s * 0.72, 1.96, -2.1, s * 0.72, 1.96, 0.45, 0.035, MAT.chrome()); // roof rail
    box(root, 0.16, 0.09, 2.2, s * (dims.W / 2 + 0.04), 0.42, -0.1, MAT.darkMetal()); // running board
    cyl(root, 0.1, 0.1, 0.07, s * 0.7, 0.52, dims.L / 2 + 0.03, parts.headMat, Math.PI / 2, 0, 0, 14);
  }
  // bull bar depan + ban serep belakang
  tube(root, -0.72, 0.35, 2.62, -0.72, 0.95, 2.62, 0.045, MAT.darkMetal());
  tube(root, 0.72, 0.35, 2.62, 0.72, 0.95, 2.62, 0.045, MAT.darkMetal());
  tube(root, -0.72, 0.95, 2.62, 0.72, 0.95, 2.62, 0.045, MAT.darkMetal());
  tube(root, -0.72, 0.62, 2.64, 0.72, 0.62, 2.64, 0.04, MAT.darkMetal());
  cyl(root, 0.42, 0.42, 0.24, 0, 1.02, -2.58, MAT.tire(), Math.PI / 2, 0, 0, 20);
  cyl(root, 0.22, 0.22, 0.26, 0, 1.02, -2.58, MAT.chrome(), Math.PI / 2, 0, 0, 16);
  wheelArches(root, dims, dims.wheelR);
  parts.wheels = addWheels(root, dims, 0.38);
  carLights(root, parts, dims, 0.88, 0.92);
  carDetails(root, parts, dims, { grilleY: 0.8, mirrorY: 1.32, mirrorZ: 1.12, doorZ: [0.75, -0.55, -1.7], doorY: 0.78 });
  addExhaust(root, parts, 0.62, 0.32, -2.48);
}

// Sedan dasar untuk police & taxi, livery dibedakan di pemanggil.
function buildSedan(root, ctx) {
  const { paint, glass, parts, dims } = ctx;
  extrudeProfile(root, [[-2.45, 0.32], [-2.5, 0.8], [-1.85, 0.9], [0.85, 0.92], [2.18, 0.8], [2.5, 0.62], [2.46, 0.32], [-2.4, 0.3]], dims.W, paint, 0.06);
  extrudeProfile(root, [[-1.58, 0.87], [-1.22, 1.35], [-0.05, 1.42], [0.72, 1.33], [1.28, 0.94], [1.22, 0.88], [-1.52, 0.86]], dims.W * 0.82, glass, 0.05);
  box(root, 1.52, 0.08, 1.55, 0, 1.41, -0.28, paint);
  wheelArches(root, dims, dims.wheelR);
  parts.wheels = addWheels(root, dims, 0.32);
  carLights(root, parts, dims, 0.68, 0.72);
  carDetails(root, parts, dims, { grilleY: 0.6, mirrorY: 1.1, mirrorZ: 1.0, doorZ: [0.62, -0.72], doorY: 0.6 });
}

function buildPolice(root, ctx) {
  const { parts, dims } = ctx;
  buildSedan(root, ctx);
  const tinta = stdMat(0x0d2b33, 0.5, 0.3);
  const karang = stdMat(0xd9481c, 0.5, 0.2);
  box(root, 1.72, 0.05, 1.55, 0, 0.94, 1.62, tinta, -0.045, 0, 0); // kap tinta di atas bodi krem
  box(root, 1.72, 0.05, 0.95, 0, 0.93, -2.0, tinta, 0.04, 0, 0); // bagasi tinta
  for (const s of [1, -1]) {
    box(root, 0.04, 0.34, 2.5, s * (dims.W / 2 - 0.005), 0.55, -0.1, tinta); // panel pintu tinta
    box(root, 0.045, 0.09, 3.6, s * (dims.W / 2 - 0.002), 0.34, -0.1, karang); // strip karang sepanjang sisi
  }
  sideLabel(root, 'POLICE', '#f4ecd8', '#0d2b33', dims.W / 2 + 0.03, 0.58, -0.1, 1.9, 0.34);
  lightbar(root, parts, 1.52, -0.28, 1.3);
  // push bumper + spotlight spion
  tube(root, -0.6, 0.3, 2.66, -0.6, 0.78, 2.66, 0.04, MAT.black());
  tube(root, 0.6, 0.3, 2.66, 0.6, 0.78, 2.66, 0.04, MAT.black());
  tube(root, -0.6, 0.78, 2.66, 0.6, 0.78, 2.66, 0.04, MAT.black());
  tube(root, -0.6, 0.52, 2.68, 0.6, 0.52, 2.68, 0.035, MAT.black());
  sph(root, 0.17, 0.17, 0.17, -dims.W / 2 - 0.08, 1.18, 1.05, MAT.chrome());
  cyl(root, 0.012, 0.012, 0.55, 0.7, 1.72, -1.15, MAT.black(), 0.15, 0, 0, 6); // antena
  addExhaust(root, parts, -0.5, 0.3, -2.48);
  addExhaust(root, parts, 0.5, 0.3, -2.48);
}

function buildTaxi(root, ctx) {
  const { parts, dims } = ctx;
  buildSedan(root, ctx);
  if (!_checkerTex) _checkerTex = checkerTexture();
  if (!_checkerMat) _checkerMat = new THREE.MeshStandardMaterial({ map: _checkerTex, roughness: 0.6, metalness: 0.05 });
  const checkerMat = _checkerMat;
  for (const s of [1, -1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.24), checkerMat);
    p.position.set(s * (dims.W / 2 + 0.012), 0.42, -0.05);
    p.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    root.add(p);
  }
  sideLabel(root, 'TAKSI KOTA', '#f0b429', '#0d2b33', dims.W / 2 + 0.02, 0.72, -0.1, 1.8, 0.3);
  // papan TAXI menyala di atap
  const signTex = labelTexture('TAXI', '#f4ecd8', '#0d2b33', 256, 96);
  parts.signMat = new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffe9a8, emissiveMap: signTex, emissiveIntensity: 0.55, roughness: 0.5 });
  box(root, 0.95, 0.34, 0.4, 0, 1.66, -0.28, MAT.black());
  for (const s of [1, -1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.3), parts.signMat);
    p.position.set(0, 1.66, -0.28 + s * 0.205);
    if (s < 0) p.rotation.y = Math.PI;
    root.add(p);
  }
  addExhaust(root, parts, 0.5, 0.3, -2.48);
}

function buildSwat(root, ctx) {
  const { paint, glass, parts, dims } = ctx;
  // kabin depan
  extrudeProfile(root, [[0.55, 0.45], [0.55, 1.62], [1.45, 1.68], [2.35, 1.22], [3.18, 1.12], [3.22, 0.45], [0.6, 0.4]], 2.3, paint, 0.06);
  box(root, 1.95, 0.62, 0.07, 0, 1.42, 1.92, glass, -0.62, 0, 0); // kaca depan miring
  for (const s of [1, -1]) {
    box(root, 0.06, 0.5, 0.95, s * 1.16, 1.32, 1.05, glass);
    box(root, 0.05, 0.85, 0.04, s * 1.17, 0.95, 0.62, MAT.black());
    tube(root, s * 1.15, 1.55, 1.72, s * 1.38, 1.5, 1.78, 0.025, MAT.black());
    box(root, 0.07, 0.34, 0.2, s * 1.4, 1.42, 1.78, MAT.black());
    box(root, 0.34, 0.08, 0.7, s * 1.22, 0.42, 1.0, MAT.darkMetal()); // pijakan
  }
  box(root, 2.0, 0.34, 0.1, 0, 0.82, 3.24, MAT.black()); // grill besar
  // boks pasukan belakang
  box(root, 2.46, 2.05, 3.85, 0, 1.72, -1.28, paint);
  box(root, 2.56, 0.14, 3.95, 0, 2.8, -1.28, MAT.trim());
  box(root, 2.56, 0.3, 3.95, 0, 0.62, -1.28, MAT.trim());
  for (const s of [1, -1]) {
    box(root, 0.05, 0.34, 2.6, s * 1.24, 2.28, -1.28, glass); // jendela slit lapis baja
    box(root, 0.05, 1.15, 0.05, s * 1.24, 1.45, -0.35, MAT.black());
    box(root, 0.3, 0.5, 0.06, s * 0.95, 0.42, -3.24, MAT.black()); // mudflap
  }
  sideLabel(root, 'SWAT', '#0d2b33', '#f4ecd8', 1.26, 1.62, -1.5, 2.3, 0.52);
  box(root, 0.05, 1.8, 0.06, 0, 1.7, -3.22, MAT.black()); // seam pintu belakang
  box(root, 0.5, 0.4, 0.06, -0.6, 2.25, -3.22, glass);
  box(root, 0.5, 0.4, 0.06, 0.6, 2.25, -3.22, glass);
  box(root, 0.9, 0.12, 0.9, 0, 2.93, -1.5, MAT.trim()); // hatch atap
  cyl(root, 0.07, 0.07, 1.7, 1.28, 1.7, 0.42, MAT.darkMetal(), 0, 0, 0, 10); // knalpot vertikal
  lightbar(root, parts, 2.92, 0.35, 1.5);
  // bull bar berat
  tube(root, -0.85, 0.3, 3.42, -0.85, 1.05, 3.42, 0.055, MAT.black());
  tube(root, 0.85, 0.3, 3.42, 0.85, 1.05, 3.42, 0.055, MAT.black());
  tube(root, -0.85, 1.05, 3.42, 0.85, 1.05, 3.42, 0.055, MAT.black());
  tube(root, -0.85, 0.65, 3.45, 0.85, 0.65, 3.45, 0.05, MAT.black());
  wheelArches(root, dims, dims.wheelR);
  parts.wheels = addWheels(root, dims, 0.44);
  carLights(root, parts, dims, 0.95, 0.85);
  box(root, 0.55, 0.16, 0.04, 0, 0.5, -3.26, MAT.plate());
  addExhaust(root, parts, 1.28, 2.58, 0.42);
}

function buildMoto(root, ctx) {
  const { paint, glass, parts, dims } = ctx;
  const front = makeWheel(root, 0, dims.wheelbase / 2, dims.wheelR, 0.17, true, false);
  const rear = makeWheel(root, 0, -dims.wheelbase / 2, dims.wheelR, 0.23, false, true);
  parts.wheels = [front, rear];
  // fork + setang ikut berbelok (anak pivot roda depan)
  for (const s of [1, -1]) {
    tube(front.pivot, s * 0.09, 0, 0, s * 0.09, 0.78, -0.3, 0.032, MAT.chrome());
    tube(front.pivot, s * 0.09, 0.1, -0.04, s * 0.09, 0.55, -0.22, 0.05, paint);
    tube(front.pivot, s * 0.3, 0.86, -0.36, s * 0.42, 1.02, -0.4, 0.018, MAT.black());
    box(front.pivot, 0.05, 0.11, 0.19, s * 0.45, 1.05, -0.4, MAT.black()); // spion
  }
  tube(front.pivot, -0.34, 0.84, -0.34, 0.34, 0.84, -0.34, 0.028, MAT.darkMetal());
  for (const s of [1, -1]) cyl(front.pivot, 0.04, 0.04, 0.17, s * 0.36, 0.84, -0.34, MAT.black(), 0, 0, Math.PI / 2, 10);
  cyl(front.pivot, 0.11, 0.13, 0.16, 0, 0.52, 0.1, MAT.black(), Math.PI / 2 - 0.35, 0, 0, 16); // batok lampu
  cyl(front.pivot, 0.095, 0.095, 0.04, 0, 0.55, 0.18, parts.headMat, Math.PI / 2 - 0.35, 0, 0, 16);
  // rangka, mesin, tangki, jok, fairing
  tube(root, 0, 0.98, 0.38, 0, 0.55, -0.15, 0.05, MAT.darkMetal());
  tube(root, 0, 0.55, -0.15, 0, 0.42, -0.72, 0.045, MAT.darkMetal());
  box(root, 0.42, 0.42, 0.62, 0, 0.42, 0.02, MAT.darkMetal());
  cyl(root, 0.17, 0.17, 0.46, 0, 0.42, 0.05, MAT.chrome(), 0, 0, Math.PI / 2, 16);
  sph(root, 0.5, 0.42, 0.95, 0, 0.86, 0.08, paint); // tangki
  box(root, 0.36, 0.13, 0.72, 0, 0.88, -0.48, MAT.black(), -0.06, 0, 0); // jok
  extrudeProfile(root, [[-1.12, 0.78], [-0.78, 0.98], [-0.45, 0.92], [-0.5, 0.72], [-1.05, 0.66]], 0.34, paint, 0.04); // tail cowl
  extrudeProfile(root, [[0.28, 0.5], [0.72, 0.98], [1.02, 0.88], [0.98, 0.48], [0.45, 0.4]], 0.46, paint, 0.05); // fairing depan
  const shield = box(root, 0.44, 0.42, 0.03, 0, 1.12, 0.62, glass, -0.55, 0, 0);
  shield.castShadow = false;
  for (const s of [1, -1]) {
    box(root, 0.07, 0.12, 0.75, s * 0.14, 0.36, -0.55, MAT.darkMetal(), 0.08, 0, 0); // swingarm
    tube(root, s * 0.16, 0.82, -0.42, s * 0.15, 0.4, -0.7, 0.03, MAT.chrome()); // shock
    box(root, 0.2, 0.04, 0.12, s * 0.3, 0.34, -0.08, MAT.black()); // footpeg
    box(root, 0.05, 0.34, 0.5, s * 0.24, 0.62, 0.32, MAT.black()); // panel samping
  }
  // knalpot samping naik
  tube(root, 0.2, 0.34, 0.25, 0.26, 0.5, -0.55, 0.045, MAT.chrome());
  cyl(root, 0.085, 0.07, 0.55, 0.27, 0.58, -0.82, MAT.chrome(), Math.PI / 2 - 0.22, 0, 0, 14);
  parts.exhausts.push(V3(0.27, 0.64, -1.1));
  const flame = new THREE.Group(); flame.position.set(0.27, 0.64, -1.1);
  const fo = new THREE.Mesh(new THREE.ConeGeometry(0.13, 1.0, 12), _flameMat);
  fo.rotation.x = -Math.PI / 2; fo.position.z = -0.5;
  flame.add(fo); flame.visible = false; root.add(flame); parts.flames.push(flame);
  box(root, 0.3, 0.1, 0.05, 0, 0.82, -1.14, parts.tailMat);
  box(root, 0.34, 0.17, 0.03, 0, 0.62, -1.16, MAT.plate(), 0.25, 0, 0);
  box(root, 0.2, 0.05, 0.55, 0, 0.72, 0.78, paint, 0.35, 0, 0); // spakbor depan
}

function buildHeli(root, ctx) {
  const { paint, glass, parts, opts } = ctx;
  const police = !!opts.police;
  // badan kapsul + kokpit kaca
  const bodyGeo = new THREE.CapsuleGeometry(0.98, 2.1, 6, 18);
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, paint);
  body.scale.set(0.94, 0.95, 1);
  body.position.set(0, 1.58, 0.55);
  body.castShadow = true; body.receiveShadow = true;
  root.add(body);
  const cockpit = sph(root, 1.62, 1.5, 1.75, 0, 1.68, 1.85, glass);
  cockpit.castShadow = false;
  box(root, 1.15, 0.34, 1.7, 0, 2.52, 0.35, MAT.trim()); // dek mesin
  for (const s of [1, -1]) {
    cyl(root, 0.14, 0.17, 0.62, s * 0.68, 2.42, -0.25, MAT.darkMetal(), Math.PI / 2, 0, 0, 12); // exhaust turbin
    box(root, 0.05, 0.62, 0.95, s * 0.93, 1.72, 0.75, glass); // jendela samping
    box(root, 0.04, 1.0, 0.04, s * 0.94, 1.5, 0.18, MAT.black()); // seam pintu
    box(root, 0.05, 0.3, 2.6, s * 0.9, 1.18, 0.45, police ? stdMat(0xd9481c, 0.5, 0.2) : MAT.cream()); // stripe
    // skid + strut
    tube(root, s * 0.88, 0.16, 2.05, s * 0.88, 0.16, -1.15, 0.055, MAT.darkMetal());
    tube(root, s * 0.88, 0.16, 2.05, s * 0.88, 0.34, 2.42, 0.05, MAT.darkMetal());
    tube(root, s * 0.88, 0.16, 1.35, s * 0.62, 0.85, 1.15, 0.04, MAT.darkMetal());
    tube(root, s * 0.88, 0.16, -0.7, s * 0.62, 0.85, -0.55, 0.04, MAT.darkMetal());
  }
  if (police) {
    sideLabel(root, 'POLICE', '#f4ecd8', '#0d2b33', 0.97, 1.55, 0.35, 1.7, 0.36);
    lightbar(root, parts, 2.78, 0.9, 0.95);
  }
  sph(root, 0.42, 0.42, 0.42, 0, 0.92, 2.15, MAT.black()); // sensor chin
  cyl(root, 0.16, 0.2, 0.3, 0, 0.98, 2.45, MAT.darkMetal(), Math.PI / 2, 0, 0, 14); // rumah searchlight
  cyl(root, 0.14, 0.14, 0.04, 0, 0.98, 2.61, parts.headMat, Math.PI / 2, 0, 0, 14);
  // rotor utama 4 bilah
  cyl(root, 0.09, 0.11, 0.42, 0, 2.82, 0.35, MAT.darkMetal(), 0, 0, 0, 12);
  const rotor = new THREE.Group();
  rotor.position.set(0, 3.05, 0.35);
  sph(rotor, 0.42, 0.3, 0.42, 0, 0, 0, MAT.darkMetal());
  for (let i = 0; i < 4; i++) {
    const blade = box(rotor, 4.5, 0.035, 0.3, 2.35, 0, 0, MAT.trim());
    blade.rotation.y = 0;
    const holder = new THREE.Group();
    holder.rotation.y = (i * Math.PI) / 2;
    rotor.remove(blade); holder.add(blade); rotor.add(holder);
    box(holder, 0.5, 0.045, 0.32, 4.42, 0, 0, MAT.orange()); // ujung bilah
  }
  root.add(rotor);
  parts.rotor = rotor;
  // ekor: boom, fin, stabilizer, rotor ekor
  const boom = cyl(root, 0.13, 0.34, 3.7, 0, 1.86, -3.0, paint, Math.PI / 2, 0, 0, 14);
  boom.rotation.x = Math.PI / 2 - 0.045;
  extrudeProfile(root, [[-5.05, 1.55], [-4.95, 2.75], [-4.45, 2.8], [-4.3, 1.7], [-4.6, 1.5]], 0.14, paint, 0.03);
  box(root, 1.7, 0.06, 0.42, 0, 2.0, -4.35, paint); // stabilizer horizontal
  tube(root, 0, 1.6, -4.85, 0, 0.85, -5.15, 0.035, MAT.darkMetal()); // tail guard
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.16, 2.35, -4.72);
  for (let i = 0; i < 2; i++) box(tailRotor, 0.04, 1.5, 0.17, 0, 0, 0, MAT.trim(), (i * Math.PI) / 2, 0, 0);
  sph(tailRotor, 0.2, 0.2, 0.2, 0, 0, 0, MAT.darkMetal());
  root.add(tailRotor);
  parts.tailRotor = tailRotor;
  // lampu navigasi merah kiri / hijau kanan / putih ekor (berkedip)
  const navL = sph(root, 0.13, 0.13, 0.13, -0.98, 1.45, 0.9, parts.navRed);
  const navR = sph(root, 0.13, 0.13, 0.13, 0.98, 1.45, 0.9, parts.navGreen);
  navL.castShadow = navR.castShadow = false;
  parts.exhausts.push(V3(-0.68, 2.42, -0.6), V3(0.68, 2.42, -0.6));
}

function buildBoat(root, ctx) {
  const { paint, glass, parts, opts } = ctx;
  const police = !!opts.police;
  const hullOutline = [[0, 3.15], [0.78, 2.25], [1.14, 0.6], [1.16, -2.55], [0.96, -3.05], [-0.96, -3.05], [-1.16, -2.55], [-1.14, 0.6], [-0.78, 2.25]];
  extrudeTop(root, hullOutline, 0.82, -0.34, paint, 0.13); // lambung
  const deckOutline = hullOutline.map(([x, y]) => [x * 0.88, y * 0.96]);
  extrudeTop(root, deckOutline, 0.14, 0.42, MAT.cream(), 0.05); // dek
  box(root, 1.72, 0.16, 2.7, 0, 0.56, -0.85, MAT.trim()); // lantai kokpit
  for (const s of [1, -1]) {
    box(root, 0.06, 0.3, 4.6, s * 1.1, 0.34, -0.35, police ? stdMat(0xd9481c, 0.5, 0.2) : MAT.orange()); // stripe lambung
    // kursi depan + sandaran
    box(root, 0.58, 0.16, 0.55, s * 0.44, 0.78, -0.55, MAT.redSeat());
    box(root, 0.58, 0.62, 0.14, s * 0.44, 1.08, -0.86, MAT.redSeat(), -0.12, 0, 0);
    box(root, 0.4, 0.24, 0.4, s * 0.44, 0.6, -0.55, MAT.cream());
    // rel haluan
    tube(root, s * 0.95, 0.62, 0.7, s * 0.72, 0.98, 1.9, 0.03, MAT.chrome());
    tube(root, s * 0.72, 0.98, 1.9, s * 0.18, 1.0, 2.85, 0.03, MAT.chrome());
    tube(root, s * 0.95, 0.62, 0.7, s * 0.95, 0.95, 0.72, 0.03, MAT.chrome());
  }
  box(root, 1.6, 0.16, 0.55, 0, 0.78, -2.15, MAT.redSeat()); // bangku belakang
  box(root, 1.6, 0.55, 0.14, 0, 1.05, -2.45, MAT.redSeat(), -0.1, 0, 0);
  box(root, 0.72, 0.55, 0.5, 0.44, 0.9, 0.12, MAT.cream()); // konsol kemudi
  const wheelGeo = new THREE.TorusGeometry(0.21, 0.03, 10, 24);
  const wheel = new THREE.Mesh(wheelGeo, MAT.black());
  wheel.position.set(0.44, 1.22, -0.08); wheel.rotation.x = -0.7;
  wheel.castShadow = true;
  root.add(wheel);
  parts.steerWheel = wheel;
  const shield = box(root, 1.78, 0.55, 0.04, 0, 1.18, 0.62, glass, -0.48, 0, 0); // kaca depan
  shield.castShadow = false;
  tube(root, -0.9, 0.95, 0.78, -0.9, 1.42, 0.48, 0.03, MAT.chrome());
  tube(root, 0.9, 0.95, 0.78, 0.9, 1.42, 0.48, 0.03, MAT.chrome());
  tube(root, -0.9, 1.42, 0.48, 0.9, 1.42, 0.48, 0.03, MAT.chrome());
  if (police) {
    sideLabel(root, 'POLICE', '#f4ecd8', '#0d2b33', 1.17, 0.18, -0.6, 1.9, 0.34);
    lightbar(root, parts, 1.52, 0.5, 1.0);
  }
  // pelampung, tangki, cleat
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 10, 22), MAT.orange());
  ring.position.set(-0.82, 1.0, -1.7); ring.rotation.y = Math.PI / 2;
  ring.castShadow = true;
  root.add(ring);
  cyl(root, 0.17, 0.17, 0.42, -0.68, 0.82, -2.5, stdMat(0xd9481c, 0.6, 0.1), 0, 0, 0, 14);
  for (const s of [1, -1]) box(root, 0.22, 0.05, 0.07, s * 0.55, 0.6, 2.35, MAT.chrome());
  // mesin tempel + baling-baling
  box(root, 0.52, 0.72, 0.42, 0, 0.72, -3.28, MAT.black());
  box(root, 0.54, 0.2, 0.44, 0, 0.98, -3.28, paint);
  box(root, 0.14, 0.85, 0.3, 0, 0.05, -3.3, MAT.darkMetal());
  const prop = new THREE.Group();
  prop.position.set(0, -0.32, -3.5);
  for (let i = 0; i < 3; i++) box(prop, 0.3, 0.13, 0.03, 0.14, 0, 0, MAT.chrome(), 0, 0, (i * Math.PI * 2) / 3);
  root.add(prop);
  parts.prop = prop;
  box(root, 1.7, 0.08, 0.5, 0, 0.32, -3.22, MAT.cream()); // swim platform
  const navL = sph(root, 0.12, 0.12, 0.12, -0.95, 0.72, 1.55, parts.navRed);
  const navR = sph(root, 0.12, 0.12, 0.12, 0.95, 0.72, 1.55, parts.navGreen);
  navL.castShadow = navR.castShadow = false;
  cyl(root, 0.09, 0.11, 0.18, 0, 0.72, 2.95, parts.headMat, Math.PI / 2, 0, 0, 12); // lampu haluan
  parts.exhausts.push(V3(0, 0.45, -3.5));
}

// Material emissive unik + spotlight, lalu dispatch builder per tipe.
function buildModel(type, opts, paintMat, glassMat) {
  const parts = {
    wheels: [], exhausts: [], flames: [], rotor: null, tailRotor: null, prop: null,
    steerWheel: null, sirenLight: null, signMat: null, spot: null, searchCone: null,
    paint: paintMat,
    headMat: new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffedb5, emissiveIntensity: 0.5, roughness: 0.3 }),
    tailMat: new THREE.MeshStandardMaterial({ color: 0x7a0d16, emissive: 0xff1a2c, emissiveIntensity: 0.6, roughness: 0.35 }),
    revMat: new THREE.MeshStandardMaterial({ color: 0xe8e8e8, emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.35 }),
    indMat: new THREE.MeshStandardMaterial({ color: 0x8a4a00, emissive: 0xff9500, emissiveIntensity: 0.35, roughness: 0.4 }),
    sirenRed: new THREE.MeshStandardMaterial({ color: 0x8a2c10, emissive: 0xd9481c, emissiveIntensity: 0.5, roughness: 0.3 }),
    sirenBlue: new THREE.MeshStandardMaterial({ color: 0x0d3a44, emissive: 0x14707e, emissiveIntensity: 0.6, roughness: 0.3 }),
    navRed: new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff2222, emissiveIntensity: 0.8 }),
    navGreen: new THREE.MeshStandardMaterial({ color: 0x004400, emissive: 0x22ff66, emissiveIntensity: 0.8 }),
  };
  const root = new THREE.Group(); // grup tilt di dalam group kendaraan
  const ctx = { paint: paintMat, glass: glassMat, parts, opts, dims: DIMS[type] };
  const builders = {
    hypercar: buildHypercar, muscle: buildMuscle, suv: buildSuv, moto: buildMoto,
    police: buildPolice, swat: buildSwat, taxi: buildTaxi, heli: buildHeli, boat: buildBoat,
  };
  builders[type](root, ctx);
  // Spotlight: hanya dinyalakan untuk kendaraan pemain (atau searchlight heli).
  if (type !== 'boat') {
    const isHeli = type === 'heli';
    const spot = new THREE.SpotLight(0xfff2cf, 0, isHeli ? 110 : 58, isHeli ? 0.34 : 0.52, 0.6, 1.5);
    spot.position.set(0, isHeli ? 1.0 : 0.85, isHeli ? 2.4 : DIMS[type].L / 2);
    const target = new THREE.Object3D();
    target.position.set(0, isHeli ? -14 : -0.4, isHeli ? 12 : DIMS[type].L / 2 + 20);
    root.add(target);
    spot.target = target;
    spot.visible = false;
    root.add(spot);
    parts.spot = spot;
    if (isHeli) {
      const coneMat = new THREE.MeshBasicMaterial({ color: 0xfff2cf, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(4.2, 17, 20, 1, true), coneMat);
      cone.position.set(0, -6.4, 6.4);
      cone.rotation.x = 0.62;
      cone.visible = false;
      root.add(cone);
      parts.searchCone = cone;
    }
  }
  return { root, parts };
}

// ---------- pool partikel (asap / api / percikan / foam) ----------
let _spriteTex = null;
function spriteTexture() {
  if (_spriteTex) return _spriteTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  _spriteTex = new THREE.CanvasTexture(c);
  return _spriteTex;
}
class ParticlePool {
  constructor(scene, count, size, opacity, additive) {
    this.count = count;
    this.positions = new Float32Array(count * 3);
    this.colors = new Float32Array(count * 3);
    this.items = [];
    for (let i = 0; i < count; i++) {
      this.positions[i * 3 + 1] = -999;
      this.items.push({ life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1, drag: 0, buoy: 0, grav: 0 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    const mat = new THREE.PointsMaterial({
      size, map: spriteTexture(), vertexColors: true, transparent: true, opacity,
      depthWrite: false, sizeAttenuation: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 20;
    scene.add(this.points);
    this.cursor = 0;
    this._dirty = false;
    this._alive = 0;
  }
  spawn(x, y, z, vx, vy, vz, life, color, drag = 0.6, buoy = 0, grav = 0) {
    this._dirty = true;
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.count;
    const it = this.items[i];
    it.life = life; it.maxLife = life;
    it.vx = vx; it.vy = vy; it.vz = vz;
    it.r = color.r; it.g = color.g; it.b = color.b;
    it.drag = drag; it.buoy = buoy; it.grav = grav;
    this.positions[i * 3] = x; this.positions[i * 3 + 1] = y; this.positions[i * 3 + 2] = z;
  }
  update(dt) {
    if (!this._dirty && this._alive === 0) return; // pool kosong: nol kerja per frame
    let alive = 0;
    for (let i = 0; i < this.count; i++) {
      const it = this.items[i];
      if (it.life <= 0) continue;
      it.life -= dt;
      const j = i * 3;
      if (it.life <= 0) { this.positions[j + 1] = -999; this.colors[j] = this.colors[j + 1] = this.colors[j + 2] = 0; continue; }
      alive++;
      const d = Math.exp(-it.drag * dt);
      it.vx *= d; it.vz *= d;
      it.vy = it.vy * d + (it.buoy - it.grav) * dt;
      this.positions[j] += it.vx * dt;
      this.positions[j + 1] += it.vy * dt;
      this.positions[j + 2] += it.vz * dt;
      const f = clamp01(it.life / it.maxLife);
      const fade = f < 0.7 ? f / 0.7 : 1;
      this.colors[j] = it.r * fade; this.colors[j + 1] = it.g * fade; this.colors[j + 2] = it.b * fade;
    }
    this._alive = alive;
    this._dirty = false;
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

// ---------- pool jejak ban (skid mark memudar) ----------
class SkidPool {
  constructor(scene, count = 150) {
    this.items = [];
    const geo = new THREE.PlaneGeometry(0.3, 1);
    geo.rotateX(-Math.PI / 2); // panjang segmen sepanjang Z
    geo.userData.shared = true;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x0a0a0c, transparent: true, opacity: 0, depthWrite: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 2;
      scene.add(mesh);
      this.items.push({ mesh, life: 0, maxLife: 7 });
    }
    this.cursor = 0;
  }
  spawn(x, y, z, heading, length, width = 0.3) {
    const it = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    it.life = it.maxLife;
    it.mesh.visible = true;
    it.mesh.position.set(x, y, z);
    it.mesh.rotation.y = heading;
    it.mesh.scale.set(width / 0.3, 1, Math.max(0.5, length));
    it.mesh.material.opacity = 0.55;
  }
  update(dt) {
    for (const it of this.items) {
      if (it.life <= 0) continue;
      it.life -= dt;
      if (it.life <= 0) { it.mesh.visible = false; it.mesh.material.opacity = 0; continue; }
      it.mesh.material.opacity = 0.55 * clamp01(it.life / (it.maxLife * 0.55));
    }
  }
}

// ---------- VehicleManager ----------
const _tmpColor = new THREE.Color();
const _basisTmp = { fx: 0, fz: 1, sx: 1, sz: 0 };
const _resolveTmp = new THREE.Vector3();
const _samplesLong = [{ off: 0, r: 1 }, { off: 0, r: 1 }];
const _samplesShort = [{ off: 0, r: 1 }];
export class VehicleManager {
  constructor(scene, textures, world) {
    this.scene = scene;
    this.textures = textures || null;
    this.world = world || null;
    this.vehicles = [];
    this.time = 0;
    this._pendingDamage = []; // damage ledakan berantai tertunda
    this._crashCooldown = 0;
    this._lastCtx = null;
    this._smoke = new ParticlePool(scene, 380, 1.7, 0.34, false);
    this._sparks = new ParticlePool(scene, 260, 0.34, 0.95, true);
    this._skids = new SkidPool(scene, 150);
    this._flash = new THREE.PointLight(0xffa63d, 0, 42, 1.7);
    this._flash.position.set(0, -50, 0);
    this._flash.visible = false;
    scene.add(this._flash);
  }

  // ----- helper dunia -----
  _ground(x, z) {
    let g;
    try { g = this.world && this.world.groundHeight ? this.world.groundHeight(x, z) : undefined; }
    catch (e) { if (!this._worldErrLogged) { this._worldErrLogged = true; console.error('[vehicles] world.groundHeight error:', e); } }
    return (typeof g === 'number' && Number.isFinite(g)) ? g : (CONFIG ? CONFIG.groundY : 1);
  }
  _isWater(x, z) {
    try {
      if (this.world && this.world.isWater) return !!this.world.isWater(x, z);
    } catch (e) { if (!this._worldErrLogged) { this._worldErrLogged = true; console.error('[vehicles] world.isWater error:', e); } }
    return this._ground(x, z) < 0.3;
  }
  _damageProp(x, z, r) {
    if (!this.world || !this.world.damagePropAt) return;
    try { this.world.damagePropAt(x, z, r); }
    catch (e) { if (!this._worldErrLogged) { this._worldErrLogged = true; console.error('[vehicles] world.damagePropAt error:', e); } }
  }
  _nightFactor(ctx) {
    if (ctx && typeof ctx.nightFactor === 'number') return clamp01(ctx.nightFactor);
    const hour = (ctx && typeof ctx.hour === 'number') ? ctx.hour : (state ? state.hour : 12);
    if (hour >= 19 || hour <= 5.5) return 1;
    if (hour > 17.5) return (hour - 17.5) / 1.5;
    if (hour < 7) return 1 - (hour - 5.5) / 1.5;
    return 0;
  }
  _basis(veh) {
    const s = Math.sin(veh.heading), c = Math.cos(veh.heading);
    const b = _basisTmp; // objek bersama: pemanggil wajib destructure seketika
    b.fx = s; b.fz = c; b.sx = c; b.sz = -s; // forward & samping (+X lokal)
    return b;
  }
  _paintMaterial(colorHex) {
    let map = null;
    if (this.textures && typeof this.textures.carPaint === 'function') {
      try {
        const css = '#' + new THREE.Color(colorHex).getHexString();
        const tex = this.textures.carPaint(css);
        if (tex && tex.isTexture) { map = tex; _sharedTextures.add(tex); }
      } catch (e) { map = null; }
    }
    return new THREE.MeshStandardMaterial({
      color: map ? 0xffffff : colorHex, map, roughness: 0.34, metalness: 0.55,
    });
  }

  // ----- spawn / remove / nearest -----
  spawn(type, x, z, heading = 0, opts = {}) {
    if (!opts || typeof opts !== 'object') opts = {};
    if (!Number.isFinite(x)) x = 0;
    if (!Number.isFinite(z)) z = 0;
    if (!Number.isFinite(heading)) heading = 0;
    if (!DIMS[type]) type = 'muscle';
    const dims = DIMS[type];
    const norm = normalizeDef(type);
    let color = opts.color;
    if (color === undefined || color === null) {
      if (type === 'police' || (type === 'heli' && opts.police) || (type === 'boat' && opts.police)) color = 0xf4ecd8;
      else if (type === 'taxi') color = 0xf0b429;
      else if (type === 'swat') color = 0x0d2b33;
      else if (opts.parked && norm.raw.color !== undefined && Math.random() < 0.4) color = norm.raw.color;
      else color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    }
    const special = type === 'police' || type === 'taxi' || type === 'swat' || opts.police;
    const colorHex = special ? new THREE.Color(color).getHex() : classicColor(color);
    const paintMat = this._paintMaterial(colorHex);
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x14424e, roughness: 0.12, metalness: 0.85 });
    const { root, parts } = buildModel(type, opts, paintMat, glassMat);

    const group = new THREE.Group();
    group.add(root);
    const ground = this._ground(x, z);
    let y;
    if (typeof opts.y === 'number') y = opts.y;
    else if (norm.kind === 'boat') y = this._isWater(x, z) ? 0.32 : ground + 0.36;
    else y = ground;
    group.position.set(x, y, z);
    group.rotation.order = 'YXZ';
    group.rotation.y = heading;
    this.scene.add(group);

    const manager = this;
    const veh = {
      type, def: norm.raw, kind: norm.kind,
      group, pos: group.position, // alias persis kontrak
      heading, speed: 0, vel: V3(), velY: 0,
      health: norm.health, maxHealth: norm.health,
      occupied: !!opts.occupied, driver: opts.driver || null,
      controls: { ...ZERO_CTRL },
      color: colorHex, dead: false, exploded: false, dying: false,
      parked: !!opts.parked, police: !!opts.police || type === 'police' || type === 'swat',
      flatTires: false, fallen: false, airborne: false, inWater: false,
      nitroActive: false, nitroFuel: 100, drifting: false, skid: 0, rpm01: 0,
      sirenOn: opts.siren !== undefined ? !!opts.siren : null,
      engineOn: !!opts.driver,
      radius: dims.radius, length: dims.L, width: dims.W, height: dims.H, mass: dims.mass,
      maxSpeed: norm.maxSpeed,
      wheels: parts.wheels,
      setColor(c) { manager._setColor(veh, c); },
      repair() { manager._repair(veh); },
      damage(n, ctx) { manager._damage(veh, n, ctx); },
      // internal
      _norm: norm, _dims: dims, _parts: parts, _tilt: root,
      _paintMat: paintMat, _glassMat: glassMat,
      _paintBase: new THREE.Color(paintMat.map ? 0xffffff : colorHex),
      _steerVis: 0, _pitch: 0, _roll: 0, _rotorSpeed: 0,
      _emitAcc: 0, _wakeAcc: 0, _skidAcc: 0, _impactCooldown: 0, _lodAcc: 0, _stepDt: 0, _distP: 0, _wantSpot: false,
      _wreckTimer: 0, _prevGround: ground, _slopeVel: 0, _accelSm: 0,
    };
    this.vehicles.push(veh);
    return veh;
  }

  remove(veh) {
    const i = this.vehicles.indexOf(veh);
    if (i < 0) return;
    this.vehicles.splice(i, 1);
    this._pendingDamage = this._pendingDamage.filter((p) => p.veh !== veh);
    this.scene.remove(veh.group);
    veh.group.traverse((obj) => {
      if (obj.geometry && !obj.geometry.userData.shared) obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
      for (const m of mats) {
        if (m === _flameMat || m === _flameCoreMat) continue;
        if (_matCacheHas(m)) continue;
        if (m.map && m.map !== _checkerTex && !_sharedTextures.has(m.map)) m.map.dispose();
        m.dispose();
      }
    });
  }

  clear() {
    while (this.vehicles.length) this.remove(this.vehicles[0]);
  }

  nearest(pos, maxDist) {
    if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.z)) return null;
    let best = null, bestD = Number.isFinite(maxDist) ? maxDist : 1e9;
    for (const veh of this.vehicles) {
      if (veh.dead || veh.exploded) continue;
      const dx = veh.pos.x - pos.x, dz = veh.pos.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d < bestD) { bestD = d; best = veh; }
    }
    return best;
  }

  // ----- warna / perbaikan / kerusakan / ledakan -----
  _setColor(veh, c) {
    if (!veh || !veh._paintMat) return;
    const special = veh.type === 'police' || veh.type === 'taxi' || veh.type === 'swat' || veh.police;
    const hex = special ? new THREE.Color(c).getHex() : classicColor(c);
    veh.color = hex;
    const fresh = this._paintMaterial(hex);
    veh._paintMat.map = fresh.map;
    veh._paintMat.color.copy(fresh.color);
    veh._paintMat.needsUpdate = true;
    veh._paintBase = new THREE.Color(fresh.map ? 0xffffff : hex);
    fresh.dispose();
  }

  _repair(veh) {
    veh.health = veh.maxHealth;
    veh.dead = false; veh.exploded = false; veh.dying = false;
    veh.flatTires = false; veh.fallen = false;
    veh.nitroFuel = 100; veh._wreckTimer = 0;
    veh._glassMat.color.setHex(0x14424e);
    veh._tilt.rotation.set(0, 0, 0);
    this._setColor(veh, veh.color);
  }

  _damage(veh, n, ctx) {
    if (!veh || veh.exploded || !(n > 0)) return;
    if (veh.dying) return;
    veh.health -= n;
    if (n >= 26 && veh.kind !== 'heli' && veh.kind !== 'boat' && Math.random() < 0.3) {
      veh.flatTires = true; // hantaman keras bisa bikin ban kempis
    }
    if (veh.health <= 0) {
      veh.health = 0;
      const ground = this._ground(veh.pos.x, veh.pos.z);
      if (veh.kind === 'heli' && veh.pos.y > ground + 4) {
        veh.dying = true; veh.dead = true; // jatuh berputar dulu, meledak saat menyentuh tanah
        veh.velY = Math.min(veh.velY, -2);
      } else {
        this._explode(veh, ctx);
      }
    }
  }

  _explode(veh, ctx) {
    if (veh.exploded) return;
    veh.exploded = true; veh.dead = true; veh.dying = false; veh.health = 0;
    veh.nitroActive = false; veh.sirenOn = false; veh._wreckTimer = 0;
    const p = veh.pos;
    // bola api + asap + flash cahaya
    for (let i = 0; i < 48; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(3, 15), up = rand(1, 11);
      _tmpColor.setHSL(rand(0.02, 0.11), 1, rand(0.45, 0.68));
      this._sparks.spawn(p.x, p.y + 0.8, p.z, Math.cos(a) * sp, up, Math.sin(a) * sp,
        rand(0.35, 1.1), _tmpColor, 1.4, 0, 14);
    }
    for (let i = 0; i < 24; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(0.5, 4.5);
      const g = rand(0.08, 0.3);
      _tmpColor.setRGB(g, g, g);
      this._smoke.spawn(p.x + rand(-1, 1), p.y + rand(0.4, 1.6), p.z + rand(-1, 1),
        Math.cos(a) * sp, rand(2.5, 6), Math.sin(a) * sp, rand(1.6, 3.4), _tmpColor, 0.5, 1.6, 0);
    }
    this._flash.position.set(p.x, p.y + 2.2, p.z);
    this._flash.intensity = 420;
    this._flash.visible = true;
    // gelombang kejut: bus untuk pemain/properti + damage berantai tertunda
    const radius = 9.5, damage = 78;
    if (bus) bus.emit('explosion', { x: p.x, y: p.y + 1, z: p.z, radius, damage });
    this._damageProp(p.x, p.z, radius);
    for (const other of this.vehicles) {
      if (other === veh || other.exploded) continue;
      const d = Math.hypot(other.pos.x - p.x, other.pos.z - p.z);
      if (d < radius + other.radius) {
        const fall = clamp01(1 - d / (radius + other.radius));
        this._pendingDamage.push({ veh: other, amount: damage * (0.25 + 0.75 * fall), t: 0.12 + d * 0.035 });
        const push = 9 * fall / Math.sqrt(other.mass);
        const inv = d > 0.01 ? 1 / d : 0;
        other.vel.x += (other.pos.x - p.x) * inv * push;
        other.vel.z += (other.pos.z - p.z) * inv * push;
        if (other.kind !== 'heli') other.velY = Math.max(other.velY, 3.2 * fall);
      }
    }
    const cb = (ctx && ctx.onExplode) || (this._lastCtx && this._lastCtx.onExplode);
    if (cb) { try { cb(veh); } catch (e) { console.error('[vehicles] onExplode error:', e); } }
    // bangkai gosong, terlempar sedikit
    veh._glassMat.color.setHex(0x050505);
    veh.velY = Math.max(veh.velY, 3.4);
    veh.vel.x += rand(-2, 2); veh.vel.z += rand(-2, 2);
    veh._roll = rand(-0.1, 0.1);
    veh.speed *= 0.3;
  }

  // ----- emisi partikel bantu -----
  _smokePuff(x, y, z, spread, up, life, gray) {
    _tmpColor.setRGB(gray, gray, gray * 1.02);
    this._smoke.spawn(x + rand(-spread, spread), y + rand(-spread, spread) * 0.5, z + rand(-spread, spread),
      rand(-0.7, 0.7), up + rand(-0.4, 0.6), rand(-0.7, 0.7), life, _tmpColor, 0.7, 1.1, 0);
  }
  _firePuff(x, y, z, spread) {
    _tmpColor.setHSL(rand(0.03, 0.1), 1, rand(0.5, 0.65));
    this._sparks.spawn(x + rand(-spread, spread), y + rand(0, 0.4), z + rand(-spread, spread),
      rand(-1, 1), rand(2, 4.5), rand(-1, 1), rand(0.3, 0.7), _tmpColor, 0.8, 2.5, 0);
  }
  _sparksAt(x, y, z, count, power) {
    for (let i = 0; i < count; i++) {
      _tmpColor.setHSL(rand(0.08, 0.14), 1, rand(0.55, 0.75));
      const a = rand(0, Math.PI * 2);
      this._sparks.spawn(x, y, z, Math.cos(a) * rand(1, power), rand(1, power * 0.8), Math.sin(a) * rand(1, power),
        rand(0.25, 0.6), _tmpColor, 0.6, 0, 16);
    }
  }
  _splash(x, y, z, count, power) {
    for (let i = 0; i < count; i++) {
      const g = rand(0.75, 1);
      _tmpColor.setRGB(g * 0.85, g * 0.95, g);
      const a = rand(0, Math.PI * 2);
      this._smoke.spawn(x, y, z, Math.cos(a) * rand(0.5, power), rand(1.5, 4), Math.sin(a) * rand(0.5, power),
        rand(0.4, 0.9), _tmpColor, 0.8, 0, 12);
    }
  }
  _emitCrash(veh, impact) {
    if (this._crashCooldown > 0 || impact < 2.4) return;
    this._crashCooldown = 0.09;
    if (bus) bus.emit('crash', { speed: impact, x: veh.pos.x, z: veh.pos.z });
  }

  // ----- tabrakan vs collider dunia -----
  // Pakai world.resolveCollisions(pos, radius) sesuai kontrak; fallback manual
  // membaca world.colliders bila method tidak ada.
  _resolvePoint(x, y, z, radius) {
    const p = _resolveTmp.set(x, y, z); // pemanggil membaca x/z seketika
    if (this.world && this.world.resolveCollisions) {
      try { this.world.resolveCollisions(p, radius); }
      catch (e) { if (!this._worldErrLogged) { this._worldErrLogged = true; console.error('[vehicles] world.resolveCollisions error:', e); } }
      if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) p.set(x, y, z);
      return p;
    }
    if (this.world && Array.isArray(this.world.colliders)) {
      for (const c of this.world.colliders) {
        if (c.minX !== undefined) {
          const nx = clamp(p.x, c.minX, c.maxX), nz = clamp(p.z, c.minZ, c.maxZ);
          let dx = p.x - nx, dz = p.z - nz;
          const d2 = dx * dx + dz * dz;
          if (d2 < radius * radius) {
            if (d2 < 1e-6) { dx = 0; dz = -1; }
            const d = Math.max(0.001, Math.sqrt(d2));
            p.x = nx + (dx / d) * radius;
            p.z = nz + (dz / d) * radius;
          }
        } else if (c.r !== undefined) {
          const dx = p.x - c.x, dz = p.z - c.z;
          const rr = radius + c.r;
          const d = Math.hypot(dx, dz);
          if (d < rr && d > 0.001) {
            p.x = c.x + (dx / d) * rr;
            p.z = c.z + (dz / d) * rr;
          }
        }
      }
    }
    p.x = clamp(p.x, -895, 895);
    p.z = clamp(p.z, -895, 895);
    return p;
  }

  _collideWorld(veh, dt) {
    const dims = veh._dims;
    const { fx, fz } = this._basis(veh);
    // Kendaraan panjang: dua titik sampel (depan/belakang), sisanya satu lingkaran.
    const samples = dims.L > 5.4 ? _samplesLong : _samplesShort;
    if (dims.L > 5.4) {
      samples[0].off = dims.L / 2 - 1.15; samples[0].r = dims.W / 2 + 0.18;
      samples[1].off = -(dims.L / 2 - 1.15); samples[1].r = dims.W / 2 + 0.18;
    } else {
      samples[0].off = 0; samples[0].r = Math.min(veh.radius, dims.W / 2 + 0.55);
    }
    let corrX = 0, corrZ = 0; // total koreksi semua iterasi = arah normal tabrakan
    for (let iter = 0; iter < 2; iter++) {
      let stepX = 0, stepZ = 0;
      for (const s of samples) {
        const px = veh.pos.x + fx * s.off, pz = veh.pos.z + fz * s.off;
        const resolved = this._resolvePoint(px, veh.pos.y, pz, s.r);
        stepX += (resolved.x - px) / samples.length;
        stepZ += (resolved.z - pz) / samples.length;
      }
      if (Math.abs(stepX) < 0.001 && Math.abs(stepZ) < 0.001) break;
      veh.pos.x += stepX;
      veh.pos.z += stepZ;
      corrX += stepX;
      corrZ += stepZ;
    }
    const corrLen = Math.hypot(corrX, corrZ);
    if (corrLen < 0.01) return;
    const nx = corrX / corrLen, nz = corrZ / corrLen;
    const vn = veh.vel.x * nx + veh.vel.z * nz;
    if (vn >= 0) return; // sudah bergerak menjauh, cukup koreksi posisi
    const impact = -vn;
    // pantulan kecil + gesekan tangensial
    veh.vel.x -= nx * vn * 1.28;
    veh.vel.z -= nz * vn * 1.28;
    veh.vel.x *= 0.82; veh.vel.z *= 0.82;
    if (impact > 2.2) {
      this._emitCrash(veh, impact);
      const hitX = veh.pos.x - nx * veh.radius, hitZ = veh.pos.z - nz * veh.radius;
      this._sparksAt(hitX, veh.pos.y + 0.55, hitZ, Math.min(12, 3 + impact), 3 + impact * 0.45);
      if (impact > 5.5) this._damageProp(hitX, hitZ, 1.6);
    }
    if (impact > 4 && veh._impactCooldown <= 0) {
      veh._impactCooldown = 0.25;
      const dmg = (impact - 3) * 2.3 / Math.sqrt(veh.mass);
      if (veh.type === 'moto' && impact > 6.5) veh.fallen = true;
      if (impact > 9) veh.heading += rand(-0.06, 0.06) * (impact / 10);
      this._damage(veh, dmg, this._lastCtx);
    }
  }

  // ----- fisika darat (mobil + motor) -----
  _stepLand(veh, dt) {
    const norm = veh._norm, dims = veh._dims;
    const c = (veh.driver && !veh.dead && veh.controls) ? veh.controls : ZERO_CTRL;
    const throttle = clamp(c.throttle || 0, -1, 1);
    const steer = clamp(c.steer || 0, -1, 1);
    const brake = clamp(c.brake || 0, 0, 1);
    const handbrake = clamp(c.handbrake || 0, 0, 1);
    const ground = this._ground(veh.pos.x, veh.pos.z);
    const water = this._isWater(veh.pos.x, veh.pos.z) && ground < 0.35;
    veh.inWater = water;
    const onGround = veh.pos.y <= ground + 0.06 && veh.velY <= 0.01;
    veh.airborne = !onGround;

    let { fx, fz, sx, sz } = this._basis(veh);
    let vf = veh.vel.x * fx + veh.vel.z * fz;
    let vl = veh.vel.x * sx + veh.vel.z * sz;
    const prevVf = vf;

    // nitro: bahan bakar terbatas, regen pelan
    veh.nitroActive = false;
    if (c.nitro && throttle > 0.1 && onGround && !water && veh.nitroFuel > 1 && !veh.dead) {
      veh.nitroActive = true;
      veh.nitroFuel = Math.max(0, veh.nitroFuel - 34 * dt);
    } else {
      veh.nitroFuel = Math.min(100, veh.nitroFuel + 7 * dt);
    }
    const flatCap = veh.flatTires ? 0.62 : 1;
    const maxF = norm.maxSpeed * flatCap * (veh.nitroActive ? 1.42 : 1);
    const maxR = norm.maxSpeed * 0.34;

    if (onGround && !veh.fallen) {
      if (throttle > 0) {
        // tenaga penuh sampai ~70% top speed, lalu melunak mendekati batas
        const curve = clamp((maxF * 1.06 - vf) / (maxF * 0.35), 0.18, 1);
        vf += throttle * norm.accel * curve * dt;
        if (veh.nitroActive) vf += 15 * dt;
      } else if (throttle < 0) {
        if (vf > 0.6) vf -= norm.brake * 0.85 * dt; // mundur saat melaju = rem
        else vf += throttle * norm.accel * 0.55 * dt * clamp(1 + vf / maxR, 0.15, 1);
      }
      if (brake > 0) {
        const dec = norm.brake * brake * dt;
        vf = Math.abs(vf) <= dec ? 0 : vf - Math.sign(vf) * dec;
      }
      if (handbrake > 0) {
        const dec = 11 * handbrake * dt;
        vf = Math.abs(vf) <= dec ? 0 : vf - Math.sign(vf) * dec;
      }
      if (!veh.driver) { // parkir: rem tangan otomatis, meluncur berhenti
        const dec = 9 * dt;
        vf = Math.abs(vf) <= dec ? 0 : vf - Math.sign(vf) * dec;
      }
    }
    // hambatan udara + gelinding + air
    vf -= vf * 0.035 * dt + vf * Math.abs(vf) * 0.0006 * dt;
    if (Math.abs(vf) < 0.12 && throttle === 0) vf = 0;
    if (vf > maxF) vf = Math.max(maxF, vf - 16 * dt);
    if (vf < -maxR) vf = Math.min(-maxR, vf + 16 * dt);
    if (water && onGround) {
      vf -= vf * 1.7 * dt;
      if (Math.abs(vf) > 5) vf = Math.sign(vf) * Math.max(5, Math.abs(vf) - 22 * dt);
      if (Math.random() < dt * Math.abs(vf) * 1.6) {
        this._splash(veh.pos.x + fx * dims.L * 0.4, 0.25, veh.pos.z + fz * dims.L * 0.4, 3, 2);
      }
      // mesin kemasukan air: rusak pelan tapi tidak meledak di air
      if (veh.driver && veh.health > 6) veh.health = Math.max(6, veh.health - 2.2 * dt);
    }

    // kemudi: sudut roda mengecil di kecepatan tinggi, yaw dari model sepeda
    const maxSteer = veh.type === 'moto' ? 0.62 : 0.56;
    const steerAngle = (steer * maxSteer) / (1 + Math.abs(vf) * 0.042);
    veh._steerVis = lerp(veh._steerVis, steerAngle, 1 - Math.exp(-12 * dt));
    if (onGround && !veh.fallen && Math.abs(vf) > 0.05) {
      let yawRate = (Math.tan(steerAngle) * vf / Math.max(1.1, dims.wheelbase)) * norm.handling;
      if (handbrake > 0 && Math.abs(vf) > 3) yawRate *= 1.55; // drift: ekor membuang
      if (veh.flatTires) {
        yawRate *= 0.55;
        veh.heading += Math.sin(this.time * 6.5 + veh.pos.x) * 0.012 * clamp01(Math.abs(vf) / 18) * dt * 8;
      }
      if (water) yawRate *= 0.45;
      veh.heading += clamp(yawRate, -2.6, 2.6) * dt;
    }
    if (veh.fallen && throttle > 0.3) veh.fallen = false; // motor bangun lagi

    // grip lateral: handbrake/ban kempis/air = licin -> drift
    let gripRate = norm.gripRate;
    if (handbrake > 0) gripRate *= 0.16;
    if (veh.flatTires) gripRate *= 0.45;
    if (water) gripRate *= 0.35;
    if (!onGround) gripRate = 0.4;
    vl *= Math.exp(-gripRate * dt);
    veh.drifting = onGround && Math.abs(vl) > 2.6 && Math.abs(vf) > 5;
    veh.skid = onGround ? clamp01((Math.abs(vl) - 1.6) / 6) : 0;
    if (handbrake > 0 && Math.abs(vf) > 6) veh.skid = Math.max(veh.skid, 0.55);

    // susun ulang kecepatan pada basis heading baru, lalu gerak
    ({ fx, fz, sx, sz } = this._basis(veh));
    veh.vel.x = fx * vf + sx * vl;
    veh.vel.z = fz * vf + sz * vl;
    veh.pos.x += veh.vel.x * dt;
    veh.pos.z += veh.vel.z * dt;
    veh.speed = vf;
    veh._accelSm = lerp(veh._accelSm, dt > 0 ? (vf - prevVf) / dt : 0, 0.18);

    // vertikal: gravitasi, mendarat, lompatan ramp dari kemiringan tanah
    const gravity = (CONFIG && CONFIG.gravity) || 22;
    const newGround = this._ground(veh.pos.x, veh.pos.z);
    const slopeVel = dt > 0 ? clamp((newGround - veh._prevGround) / dt, -14, 14) : 0;
    veh._slopeVel = lerp(veh._slopeVel, slopeVel, 0.35);
    veh._prevGround = newGround;
    if (veh.pos.y > newGround + 0.02 || veh.velY > 0) {
      if (veh.velY === 0 && veh._slopeVel > 2.5 && Math.abs(vf) > 12) {
        veh.velY = veh._slopeVel * 0.72; // terlempar dari crest ramp
      }
      veh.velY -= gravity * dt;
      veh.pos.y += veh.velY * dt;
      veh.airborne = veh.pos.y > newGround + 0.25;
      if (veh.pos.y <= newGround) {
        const fall = -veh.velY;
        veh.pos.y = newGround;
        veh.velY = 0;
        veh.airborne = false;
        if (fall > 9) {
          this._emitCrash(veh, fall * 0.8);
          this._damage(veh, (fall - 7) * 2.4 / Math.sqrt(veh.mass), this._lastCtx);
          veh.vel.x *= 0.82; veh.vel.z *= 0.82;
        }
        if (water || newGround < 0.3) this._splash(veh.pos.x, 0.3, veh.pos.z, 16, 3.4);
      }
    } else {
      veh.pos.y = newGround;
      veh.velY = 0;
      veh.airborne = false;
    }
    veh.pos.x = clamp(veh.pos.x, -895, 895);
    veh.pos.z = clamp(veh.pos.z, -895, 895);
    this._collideWorld(veh, dt);
    // sinkron ulang speed setelah tabrakan
    const b = this._basis(veh);
    veh.speed = veh.vel.x * b.fx + veh.vel.z * b.fz;

    // visual roda + kemiringan bodi
    for (const w of veh._parts.wheels) {
      w.spin.rotation.x += (veh.speed / w.r) * dt;
      if (w.steerable) w.pivot.rotation.y = veh._steerVis;
    }
    const targetPitch = veh.airborne ? clamp(-veh.velY * 0.012, -0.16, 0.22) : clamp(-veh._accelSm * 0.0055, -0.07, 0.07);
    let targetRoll = clamp(vl * 0.011 + steer * clamp01(Math.abs(vf) / 26) * 0.035, -0.12, 0.12);
    if (veh.type === 'moto') {
      targetRoll = veh.fallen ? 1.28 : clamp(-steer * clamp01(Math.abs(vf) / 22) * 0.62 - vl * 0.02, -0.72, 0.72);
    }
    if (veh.flatTires && Math.abs(vf) > 2) targetRoll += Math.sin(this.time * 17) * 0.012;
    veh._pitch = lerp(veh._pitch, targetPitch, 1 - Math.exp(-7 * dt));
    veh._roll = lerp(veh._roll, targetRoll, 1 - Math.exp(-8 * dt));
    veh.rpm01 = veh.driver ? clamp01(0.13 + Math.abs(veh.speed) / norm.maxSpeed * 0.68 + Math.abs(throttle) * 0.3 + (veh.nitroActive ? 0.18 : 0)) : 0;

    // jejak ban + asap drift dari roda belakang
    const burnout = onGround && throttle > 0.7 && Math.abs(vf) < 3.5 && handbrake > 0;
    if ((veh.drifting || burnout || (handbrake > 0 && Math.abs(vf) > 7)) && !water) {
      veh._skidAcc += dt;
      if (veh._skidAcc > 0.034) {
        veh._skidAcc = 0;
        for (const w of veh._parts.wheels) {
          if (!w.rear && veh.type !== 'moto') continue;
          const wx = veh.pos.x + b.fx * w.z + b.sx * w.x;
          const wz = veh.pos.z + b.fz * w.z + b.sz * w.x;
          this._skids.spawn(wx, newGround + 0.035, wz, veh.heading, Math.abs(vf) * dt * 2.4 + 0.55, veh.type === 'moto' ? 0.17 : 0.3);
          if (Math.random() < 0.4) this._smokePuff(wx, newGround + 0.3, wz, 0.25, 1.1, rand(0.7, 1.3), rand(0.72, 0.9));
        }
      }
    }
  }

  // ----- fisika heli -----
  _stepHeli(veh, dt, ctx) {
    const norm = veh._norm;
    const c = (veh.driver && !veh.dead && veh.controls) ? veh.controls : ZERO_CTRL;
    const throttle = clamp(c.throttle || 0, -1, 1); // pitch maju/mundur
    const steer = clamp(c.steer || 0, -1, 1); // roll / strafe
    const yawIn = clamp(c.yaw || 0, -1, 1);
    const up = clamp(c.up || 0, 0, 1), down = clamp(c.down || 0, 0, 1);
    const ground = Math.max(this._ground(veh.pos.x, veh.pos.z), this._isWater(veh.pos.x, veh.pos.z) ? 0.25 : -10);
    const altitude = veh.pos.y - ground;
    veh.inWater = false;
    veh.airborne = altitude > 0.4;
    veh.engineOn = !!veh.driver && !veh.exploded;

    if (veh.dying) {
      veh.heading += 3.1 * dt;
      veh.velY -= 15 * dt;
      veh.vel.x *= Math.exp(-0.7 * dt);
      veh.vel.z *= Math.exp(-0.7 * dt);
      veh._roll = lerp(veh._roll, 0.55, dt * 2);
      veh._pitch = lerp(veh._pitch, 0.4, dt * 2);
    } else if (veh.driver && !veh.dead) {
      veh.heading += yawIn * 1.45 * dt;
      const { fx, fz, sx, sz } = this._basis(veh);
      const boost = c.nitro ? 1.35 : 1;
      veh.nitroActive = !!c.nitro && veh.nitroFuel > 1;
      if (veh.nitroActive) veh.nitroFuel = Math.max(0, veh.nitroFuel - 26 * dt);
      else veh.nitroFuel = Math.min(100, veh.nitroFuel + 7 * dt);
      veh.vel.x += (fx * throttle + sx * steer * 0.82) * norm.accel * boost * dt;
      veh.vel.z += (fz * throttle + sz * steer * 0.82) * norm.accel * boost * dt;
      const drag = Math.exp(-0.52 * dt);
      veh.vel.x *= drag; veh.vel.z *= drag;
      const hSpeed = Math.hypot(veh.vel.x, veh.vel.z);
      const cap = norm.maxSpeed * boost;
      if (hSpeed > cap) {
        veh.vel.x *= cap / hSpeed;
        veh.vel.z *= cap / hSpeed;
      }
      // collective: naik/turun, tanpa input hover stabil
      const targetVy = up * 10.5 - down * 8;
      veh.velY = lerp(veh.velY, targetVy, 1 - Math.exp(-2.6 * dt));
      const { fx: nfx, fz: nfz, sx: nsx, sz: nsz } = this._basis(veh);
      const vf = veh.vel.x * nfx + veh.vel.z * nfz;
      const vl = veh.vel.x * nsx + veh.vel.z * nsz;
      veh._pitch = lerp(veh._pitch, clamp(throttle * 0.36 + vf * 0.0045, -0.42, 0.5), 1 - Math.exp(-4.5 * dt));
      veh._roll = lerp(veh._roll, clamp(-steer * 0.4 - vl * 0.008, -0.5, 0.5), 1 - Math.exp(-4.5 * dt));
      veh.speed = vf;
      veh.rpm01 = clamp01(0.55 + Math.abs(throttle) * 0.25 + up * 0.2);
    } else {
      // tanpa pilot: turun pelan & diam di tanah
      veh.vel.x *= Math.exp(-1.6 * dt);
      veh.vel.z *= Math.exp(-1.6 * dt);
      veh.velY = altitude > 0.05 ? Math.max(veh.velY - 9 * dt, -5.5) : 0;
      veh._pitch = lerp(veh._pitch, 0, dt * 3);
      veh._roll = lerp(veh._roll, 0, dt * 3);
      veh.speed = 0; veh.rpm01 = 0; veh.nitroActive = false;
    }

    veh.pos.x = clamp(veh.pos.x + veh.vel.x * dt, -895, 895);
    veh.pos.z = clamp(veh.pos.z + veh.vel.z * dt, -895, 895);
    veh.pos.y += veh.velY * dt;
    const floorY = Math.max(this._ground(veh.pos.x, veh.pos.z), this._isWater(veh.pos.x, veh.pos.z) ? 0.25 : -10);
    if (veh.pos.y <= floorY) {
      const fall = -veh.velY;
      veh.pos.y = floorY;
      veh.velY = 0;
      veh.airborne = false;
      if (veh.dying) {
        this._explode(veh, ctx);
      } else if (fall > 7.5) {
        this._emitCrash(veh, fall);
        this._sparksAt(veh.pos.x, veh.pos.y + 0.4, veh.pos.z, 18, 5);
        this._damage(veh, (fall - 5) * 4.2, ctx);
      } else if (fall > 3.2) {
        this._emitCrash(veh, fall * 0.7);
        this._damage(veh, (fall - 3) * 2.2, ctx);
      }
    }
    veh.pos.y = Math.min(veh.pos.y, 185);
    // collider gedung hanya saat terbang rendah (di atas itu bebas melintas)
    if (veh.pos.y - floorY < 11 && !veh.exploded) this._collideWorld(veh, dt);

    // rotor berputar mengikuti mesin; wash debu saat rendah
    const rotorTarget = veh.exploded ? 0 : (veh.engineOn || veh.dying ? 30 : 0);
    veh._rotorSpeed = lerp(veh._rotorSpeed, rotorTarget, 1 - Math.exp(-1.1 * dt));
    if (veh._parts.rotor) veh._parts.rotor.rotation.y += veh._rotorSpeed * dt;
    if (veh._parts.tailRotor) veh._parts.tailRotor.rotation.x += veh._rotorSpeed * 3.4 * dt;
    if (veh._rotorSpeed > 14 && altitude < 9 && !veh.exploded) {
      veh._wakeAcc += dt * (9 - altitude) * 1.2;
      while (veh._wakeAcc > 1) {
        veh._wakeAcc -= 1;
        const a = rand(0, Math.PI * 2), r = rand(1.5, 4.6);
        const wx = veh.pos.x + Math.cos(a) * r, wz = veh.pos.z + Math.sin(a) * r;
        if (this._isWater(wx, wz)) this._splash(wx, 0.25, wz, 1, 1.6);
        else this._smokePuff(wx, floorY + 0.3, wz, 0.4, 0.35, rand(0.6, 1.1), rand(0.62, 0.8));
      }
    }
    veh.skid = 0; veh.drifting = false;
  }

  // ----- fisika boat -----
  _stepBoat(veh, dt, ctx) {
    const norm = veh._norm, dims = veh._dims;
    const c = (veh.driver && !veh.dead && veh.controls) ? veh.controls : ZERO_CTRL;
    const throttle = clamp(c.throttle || 0, -1, 1);
    const steer = clamp(c.steer || 0, -1, 1);
    const ground = this._ground(veh.pos.x, veh.pos.z);
    const waveH = (ctx && typeof ctx.waveHeight === 'function')
      ? (x, z) => ctx.waveHeight(x, z, this.time)
      : () => 0;
    const waterHere = this._isWater(veh.pos.x, veh.pos.z) && ground < 0.55;
    veh.inWater = waterHere;
    veh.airborne = false;

    let { fx, fz, sx, sz } = this._basis(veh);
    let vf = veh.vel.x * fx + veh.vel.z * fz;
    let vl = veh.vel.x * sx + veh.vel.z * sz;
    veh.nitroActive = false;
    if (waterHere && !veh.dead) {
      if (throttle > 0) {
        const boost = c.nitro && veh.nitroFuel > 1;
        veh.nitroActive = !!boost;
        if (boost) veh.nitroFuel = Math.max(0, veh.nitroFuel - 30 * dt);
        const capB = norm.maxSpeed * (boost ? 1.35 : 1);
        vf += throttle * norm.accel * clamp((capB * 1.06 - vf) / (capB * 0.35), 0.2, 1) * (boost ? 1.5 : 1) * dt;
      } else if (throttle < 0) {
        vf += throttle * norm.accel * 0.5 * dt * clamp(1 + vf / (norm.maxSpeed * 0.3), 0.15, 1);
      }
      if (c.brake) {
        const dec = norm.brake * dt;
        vf = Math.abs(vf) <= dec ? 0 : vf - Math.sign(vf) * dec;
      }
      vf -= vf * 0.14 * dt + vf * Math.abs(vf) * 0.0018 * dt;
      const cap = norm.maxSpeed * (veh.nitroActive ? 1.35 : 1);
      if (vf > cap) vf = Math.max(cap, vf - 12 * dt);
      if (!veh.driver) vf -= vf * 0.8 * dt;
      // kemudi hanya efektif saat bergerak; mundur membalik arah belok
      const yawRate = steer * 0.72 * norm.handling * clamp(vf / 9, -1, 1);
      veh.heading += yawRate * dt;
      vl *= Math.exp(-2.4 * dt);
    } else {
      // kandas di darat: gesekan keras, goresan, miring
      const dec = 15 * dt;
      vf = Math.abs(vf) <= dec ? 0 : vf - Math.sign(vf) * dec;
      vl *= Math.exp(-6 * dt);
      if (Math.abs(vf) > 4 && Math.random() < dt * 8) {
        this._sparksAt(veh.pos.x, veh.pos.y + 0.2, veh.pos.z, 5, 3);
        veh.health = Math.max(5, veh.health - 3 * dt);
      }
      veh.nitroFuel = Math.min(100, veh.nitroFuel + 7 * dt);
    }
    if (!veh.nitroActive) veh.nitroFuel = Math.min(100, veh.nitroFuel + 6 * dt);

    ({ fx, fz, sx, sz } = this._basis(veh));
    veh.vel.x = fx * vf + sx * vl;
    veh.vel.z = fz * vf + sz * vl;
    veh.pos.x = clamp(veh.pos.x + veh.vel.x * dt, -895, 895);
    veh.pos.z = clamp(veh.pos.z + veh.vel.z * dt, -895, 895);
    veh.speed = vf;
    veh.rpm01 = veh.driver ? clamp01(0.12 + Math.abs(vf) / norm.maxSpeed * 0.7 + Math.abs(throttle) * 0.3) : 0;
    veh.skid = 0; veh.drifting = false;

    // mengapung mengikuti gelombang / duduk di tanah saat kandas
    if (waterHere) {
      const floatY = waveH(veh.pos.x, veh.pos.z) + 0.34 + clamp01(Math.abs(vf) / norm.maxSpeed) * 0.14;
      veh.pos.y = lerp(veh.pos.y, floatY, 1 - Math.exp(-5.5 * dt));
      const hBow = waveH(veh.pos.x + fx * 2.6, veh.pos.z + fz * 2.6);
      const hStern = waveH(veh.pos.x - fx * 2.6, veh.pos.z - fz * 2.6);
      const hSide = waveH(veh.pos.x + sx * 1.4, veh.pos.z + sz * 1.4);
      const hSide2 = waveH(veh.pos.x - sx * 1.4, veh.pos.z - sz * 1.4);
      const planing = clamp01(Math.abs(vf) / norm.maxSpeed) * -0.055; // haluan naik saat melaju kencang
      veh._pitch = lerp(veh._pitch, Math.atan2(hStern - hBow, 5.2) * 0.8 + planing - throttle * 0.02, 1 - Math.exp(-4 * dt));
      veh._roll = lerp(veh._roll, Math.atan2(hSide - hSide2, 2.8) * 0.7 - steer * clamp01(Math.abs(vf) / 20) * 0.16, 1 - Math.exp(-4 * dt));
    } else {
      veh.pos.y = lerp(veh.pos.y, ground + 0.36, 1 - Math.exp(-8 * dt));
      veh._pitch = lerp(veh._pitch, 0.03, dt * 3);
      veh._roll = lerp(veh._roll, 0.14, dt * 3);
    }
    veh.velY = 0;
    this._collideWorld(veh, dt);
    const b = this._basis(veh);
    veh.speed = veh.vel.x * b.fx + veh.vel.z * b.fz;

    if (veh._parts.prop) veh._parts.prop.rotation.z += (veh.speed * 2.6 + throttle * 9) * dt;
    if (veh._parts.steerWheel) veh._parts.steerWheel.rotation.z = -steer * 1.6;

    // wake foam di buritan + cipratan haluan
    if (waterHere && Math.abs(vf) > 2.5) {
      veh._wakeAcc += dt * Math.abs(vf) * 1.5;
      while (veh._wakeAcc > 1) {
        veh._wakeAcc -= 1;
        const sideOff = rand(-0.85, 0.85);
        const wx = veh.pos.x - b.fx * (dims.L / 2 - 0.2) + b.sx * sideOff;
        const wz = veh.pos.z - b.fz * (dims.L / 2 - 0.2) + b.sz * sideOff;
        const g = rand(0.82, 1);
        _tmpColor.setRGB(g * 0.88, g * 0.96, g);
        this._smoke.spawn(wx, 0.16, wz,
          -b.fx * rand(0.5, 2) + b.sx * sideOff * 1.4, rand(0.2, 0.9), -b.fz * rand(0.5, 2) + b.sz * sideOff * 1.4,
          rand(0.9, 1.9), _tmpColor, 1.1, 0, 1.5);
        if (Math.abs(vf) > 11 && Math.random() < 0.5) {
          this._splash(veh.pos.x + b.fx * 2.7 + b.sx * rand(-0.7, 0.7), 0.3,
            veh.pos.z + b.fz * 2.7 + b.sz * rand(-0.7, 0.7), 2, 2.2);
        }
      }
    }
  }

  // ----- tabrakan antar kendaraan (lingkaran + impuls massa) -----
  _collidePairs() {
    const list = this.vehicles;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!a._stepDt && !b._stepDt) continue; // dua-duanya LOD diam
        if (a.exploded && b.exploded) continue;
        if (Math.abs(a.pos.y - b.pos.y) > 3.4) continue; // heli melintas di atas mobil
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const rr = (a.radius + b.radius) * 0.92;
        if (dx > rr || dx < -rr || dz > rr || dz < -rr) continue;
        const d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr || d2 < 1e-6) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d, nz = dz / d;
        const ma = a.mass * (a.exploded ? 3 : 1);
        const mb = b.mass * (b.exploded ? 3 : 1);
        const invA = 1 / ma, invB = 1 / mb, invSum = invA + invB;
        const overlap = rr - d;
        a.pos.x -= nx * overlap * (invA / invSum);
        a.pos.z -= nz * overlap * (invA / invSum);
        b.pos.x += nx * overlap * (invB / invSum);
        b.pos.z += nz * overlap * (invB / invSum);
        const rvx = b.vel.x - a.vel.x, rvz = b.vel.z - a.vel.z;
        const vn = rvx * nx + rvz * nz;
        if (vn >= 0) continue;
        const closing = -vn;
        const impulse = (-(1.32) * vn) / invSum; // restitusi ~0.32
        a.vel.x -= impulse * invA * nx;
        a.vel.z -= impulse * invA * nz;
        b.vel.x += impulse * invB * nx;
        b.vel.z += impulse * invB * nz;
        if (closing > 2.4) {
          const faster = Math.abs(a.speed) > Math.abs(b.speed) ? a : b;
          this._emitCrash(faster, closing);
          this._sparksAt((a.pos.x + b.pos.x) / 2, Math.max(a.pos.y, b.pos.y) + 0.6,
            (a.pos.z + b.pos.z) / 2, Math.min(12, 3 + closing), 2.5 + closing * 0.4);
        }
        if (closing > 5) {
          const base = (closing - 4) * 1.9;
          if (a._impactCooldown <= 0) { a._impactCooldown = 0.25; this._damage(a, base * clamp(mb / ma, 0.45, 2.2), this._lastCtx); }
          if (b._impactCooldown <= 0) { b._impactCooldown = 0.25; this._damage(b, base * clamp(ma / mb, 0.45, 2.2), this._lastCtx); }
          if (a.type === 'moto' && closing > 7) a.fallen = true;
          if (b.type === 'moto' && closing > 7) b.fallen = true;
          const light = ma < mb ? a : b;
          light.heading += rand(-0.05, 0.05) * clamp01(closing / 14);
        }
      }
    }
  }

  // ----- visual per frame: lampu, sirine, asap/api kerusakan, api nitro -----
  _visuals(veh, dt, night) {
    const parts = veh._parts;
    veh.group.rotation.y = veh.heading;
    veh._tilt.rotation.x = veh._pitch;
    veh._tilt.rotation.z = veh._roll;
    veh.engineOn = !!veh.driver && !veh.exploded;

    // cat menggelap seiring kerusakan, gosong total saat meledak
    const frac = veh.maxHealth > 0 ? veh.health / veh.maxHealth : 0;
    const darken = veh.exploded ? 0.1 : lerp(0.42, 1, clamp01(frac));
    veh._paintMat.color.copy(veh._paintBase).multiplyScalar(darken);

    const c = (veh.driver && veh.controls) ? veh.controls : ZERO_CTRL;
    const braking = veh.driver && ((c.brake || 0) > 0.05 || (c.handbrake || 0) > 0.05);
    parts.headMat.emissiveIntensity = veh.exploded ? 0 : 0.45 + night * 2.5;
    parts.tailMat.emissiveIntensity = veh.exploded ? 0 : 0.55 + night * 0.8 + (braking ? 2.8 : 0);
    parts.revMat.emissiveIntensity = (veh.driver && (c.throttle || 0) < -0.1 && !veh.exploded) ? 3 : 0.05;
    parts.indMat.emissiveIntensity = veh.dead && !veh.exploded
      ? (Math.sin(this.time * 7) > 0 ? 2.4 : 0.2) // hazard saat mogok/mati
      : 0.35 + night * 0.5;
    if (parts.signMat) parts.signMat.emissiveIntensity = 0.35 + night * 1.6;
    const navBlink = Math.sin(this.time * 4.2) > 0.55 ? 3.2 : 0.55;
    parts.navRed.emissiveIntensity = veh.exploded ? 0 : navBlink;
    parts.navGreen.emissiveIntensity = veh.exploded ? 0 : navBlink;

    // spotlight: kendaraan pemain di malam hari; searchlight heli polisi AI juga.
    // Di sini hanya mencatat permintaan; update() memberlakukan budget maks 2 spotlight.
    veh._wantSpot = !!parts.spot && !veh.exploded && night > 0.12 &&
      (veh.driver === 'player' || (veh.kind === 'heli' && veh.police && veh.driver === 'ai'));
    veh._spotNight = night;

    // sirine bergantian merah/biru (PointLight diatur di update: hanya terdekat)
    const sirenActive = !veh.exploded && !veh.dead &&
      (veh.sirenOn !== null ? veh.sirenOn : (veh.police && veh.driver === 'ai'));
    veh._sirenActive = sirenActive;
    if (parts.sirenLight || veh.police) {
      const phase = Math.sin(this.time * 11 + veh.pos.x * 0.013) > 0;
      parts.sirenRed.emissiveIntensity = sirenActive ? (phase ? 3.6 : 0.25) : 0.35;
      parts.sirenBlue.emissiveIntensity = sirenActive ? (phase ? 0.25 : 3.6) : 0.35;
      veh._sirenPhase = phase;
    }

    // api knalpot nitro berkedip
    for (const flame of parts.flames) {
      flame.visible = veh.nitroActive && !veh.exploded;
      if (flame.visible) flame.scale.set(1, 1, rand(0.75, 1.45));
    }

    // ban kempis: roda gepeng & lebih rendah
    for (const w of parts.wheels) {
      const flat = veh.flatTires && !veh.exploded;
      w.pivot.position.y = w.baseY * (flat ? 0.8 : 1);
      w.spin.scale.y = flat ? 0.8 : 1;
    }

    // asap kerusakan <50%, api <25%, bangkai terbakar sebentar
    const { fx, fz, sx, sz } = this._basis(veh);
    const engineX = veh.pos.x + fx * veh.length * 0.3;
    const engineZ = veh.pos.z + fz * veh.length * 0.3;
    const engineY = veh.pos.y + veh.height * 0.72;
    let smokeRate = 0, fireRate = 0;
    if (veh.exploded) {
      if (veh._wreckTimer < 11) { smokeRate = 8; fireRate = 9 * (1 - veh._wreckTimer / 11); }
      else smokeRate = 1.5;
    } else if (veh.dying || frac < 0.25) {
      smokeRate = 12; fireRate = 10;
    } else if (frac < 0.5) {
      smokeRate = 3 + (0.5 - frac) * 20;
    }
    veh._emitAcc += dt * (smokeRate + fireRate);
    while (veh._emitAcc > 1) {
      veh._emitAcc -= 1;
      const total = smokeRate + fireRate;
      if (total > 0 && Math.random() < fireRate / total) {
        this._firePuff(engineX, engineY, engineZ, 0.45);
      } else {
        this._smokePuff(engineX, engineY, engineZ, 0.4, 2.1, rand(1.1, 2.2), rand(0.1, 0.32));
      }
    }
    // asap knalpot tipis saat akselerasi kecepatan rendah + percikan nitro
    if (veh.driver && !veh.exploded && veh.kind !== 'heli' && (c.throttle || 0) > 0.35 && Math.abs(veh.speed) < 9) {
      if (Math.random() < dt * 5) {
        for (const e of parts.exhausts) {
          this._smokePuff(veh.pos.x + fx * e.z + sx * e.x, veh.pos.y + e.y, veh.pos.z + fz * e.z + sz * e.x,
            0.08, 0.7, rand(0.5, 0.9), rand(0.45, 0.62));
        }
      }
    }
    if (veh.nitroActive && Math.random() < dt * 14) {
      for (const e of parts.exhausts) {
        _tmpColor.setRGB(1, 0.62, 0.2);
        this._sparks.spawn(veh.pos.x + fx * e.z + sx * e.x, veh.pos.y + e.y, veh.pos.z + fz * e.z + sz * e.x,
          -fx * rand(6, 11), rand(-0.4, 0.4), -fz * rand(6, 11), rand(0.18, 0.34), _tmpColor, 1.2, 0, 0);
      }
    }
  }

  // ctx: {playerPos, onExplode(veh), waveHeight(x,z,t)?, hour?, nightFactor?}
  // LOD: kendaraan dekat/pemain di-step tiap frame; yang jauh di-akumulasi
  // (10 Hz di 170-340m, 4 Hz di atasnya); parkir diam jauh tidak di-step sama
  // sekali. Budget lampu: maks 2 spotlight + 1 pointlight sirine + flash ledakan.
  update(dt, ctx) {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    dt = Math.min(dt, 0.05);
    this.time += dt;
    this._lastCtx = ctx || this._lastCtx;
    this._crashCooldown = Math.max(0, this._crashCooldown - dt);
    const night = this._nightFactor(ctx);
    const playerPos = (ctx && ctx.playerPos) ||
      (state && state.inVehicle && state.inVehicle.pos) || null;

    // damage ledakan berantai yang tertunda
    for (let i = this._pendingDamage.length - 1; i >= 0; i--) {
      const p = this._pendingDamage[i];
      p.t -= dt;
      if (p.t <= 0) {
        this._pendingDamage.splice(i, 1);
        this._damage(p.veh, p.amount, ctx);
      }
    }

    // Tentukan jatah step per kendaraan (LOD jarak).
    for (const veh of this.vehicles) {
      if (!Number.isFinite(veh.pos.x) || !Number.isFinite(veh.pos.z) || !Number.isFinite(veh.heading)) {
        veh._stepDt = 0; veh._distP = 1e9; continue; // posisi rusak: jangan racuni fisika lain
      }
      const dist = playerPos
        ? Math.hypot(veh.pos.x - playerPos.x, veh.pos.z - playerPos.z) : 0;
      veh._distP = dist;
      const isPlayerVeh = veh.driver === 'player' || (state && state.inVehicle === veh);
      if (isPlayerVeh || dist < 170) {
        veh._lodAcc = 0;
        veh._stepDt = dt;
      } else {
        const still = Math.abs(veh.speed || 0) < 0.05 && veh.vel.lengthSq() < 0.01 &&
          !veh.dying && Math.abs(veh.velY || 0) < 0.01;
        if (still && !veh.driver) {
          veh._stepDt = 0; veh._lodAcc = 0; // parkir jauh: diam total
        } else {
          veh._lodAcc += dt;
          const interval = dist < 340 ? 0.1 : 0.25;
          if (veh._lodAcc >= interval) { veh._stepDt = Math.min(veh._lodAcc, 0.25); veh._lodAcc = 0; }
          else veh._stepDt = 0;
        }
      }
      veh.group.visible = dist < 540 || isPlayerVeh; // cull gambar yang sangat jauh
    }

    // Fisika per kendaraan dengan substep <= 1/30 agar tabrakan stabil.
    for (const veh of this.vehicles) {
      const stepDt = veh._stepDt;
      if (!stepDt) continue;
      veh._impactCooldown = Math.max(0, veh._impactCooldown - stepDt);
      const steps = Math.min(8, Math.max(1, Math.ceil(stepDt / (1 / 30))));
      const sdt = stepDt / steps;
      for (let k = 0; k < steps; k++) {
        if (veh.kind === 'heli') this._stepHeli(veh, sdt, ctx);
        else if (veh.kind === 'boat') this._stepBoat(veh, sdt, ctx);
        else this._stepLand(veh, sdt);
      }
    }
    this._collidePairs();

    // Visual hanya yang cukup dekat; sirine terdekat + budget spotlight.
    let nearestSiren = null, nearestSirenD = 78;
    const spotCandidates = [];
    const wrecks = [];
    for (const veh of this.vehicles) {
      const isPlayerVeh = veh.driver === 'player' || (state && state.inVehicle === veh);
      if (veh._distP <= 360 || isPlayerVeh) {
        this._visuals(veh, dt, night);
        if (veh._wantSpot) spotCandidates.push(veh);
        if (veh._sirenActive && veh._parts.sirenLight && playerPos && veh._distP < nearestSirenD) {
          nearestSirenD = veh._distP; nearestSiren = veh;
        }
      } else {
        veh._wantSpot = false;
        veh._sirenActive = false;
        if (veh._parts.spot) veh._parts.spot.visible = false;
        if (veh._parts.searchCone) veh._parts.searchCone.visible = false;
      }
      if (veh.exploded && !veh.occupied) {
        veh._wreckTimer += dt;
        if (veh._wreckTimer > 28) wrecks.push(veh);
      }
    }
    // Budget spotlight: maks 2 aktif, kendaraan pemain prioritas.
    spotCandidates.sort((a, b) => (b.driver === 'player') - (a.driver === 'player') || a._distP - b._distP);
    for (let i = 0; i < spotCandidates.length; i++) {
      const veh = spotCandidates[i];
      const on = i < 2;
      veh._parts.spot.visible = on;
      veh._parts.spot.intensity = on
        ? (veh.kind === 'heli' ? 340 : 175) * (0.35 + (veh._spotNight || 0) * 0.65) : 0;
      if (veh._parts.searchCone) veh._parts.searchCone.visible = on;
    }
    // Hanya sirine terdekat yang menyalakan PointLight (hemat performa).
    for (const veh of this.vehicles) {
      const light = veh._parts.sirenLight;
      if (!light) continue;
      if (veh === nearestSiren) {
        light.visible = true;
        light.intensity = 52;
        light.color.setHex(veh._sirenPhase ? 0xd9481c : 0x14707e);
      } else {
        light.intensity = 0;
        light.visible = false;
      }
    }
    for (const veh of wrecks) this.remove(veh);

    if (this._flash.visible) {
      this._flash.intensity *= Math.exp(-9 * dt);
      if (this._flash.intensity < 1) { this._flash.intensity = 0; this._flash.visible = false; }
    }
    this._smoke.update(dt);
    this._sparks.update(dt);
    this._skids.update(dt);
  }
}

function _matCacheHas(m) {
  for (const v of _matCache.values()) if (v === m) return true;
  return false;
}
