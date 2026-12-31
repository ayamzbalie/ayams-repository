// VICE AYAM 3D — world.js
// Pulau utama + Pantai Timur + Perumahan Elit + jembatan, grid jalan,
// gedung merged per varian tekstur, palem/lampu instanced, properti destructible.
// Kota pesisir: tinta teal, krem kertas, merah karang, kuning marka,
// hijau daun, langit pucat, laut teal. Papan nama cat, lampu hangat.
// Konvensi kontrak: X timur, Z selatan, Y atas, forward=(sin h,0,cos h), model hadap +Z.
import * as THREE from 'three';
import { STUNT_JUMPS, bus, clamp } from './config.js';

const AVENUES = [-360, -240, -120, 0, 120, 240, 360];
const STREETS = [-360, -240, -120, 0, 120, 240, 360];
const BLOCKS = [-300, -180, -60, 60, 180, 300];
// Tint vertex nyaris putih dengan condong rona tipis: warna utama gedung
// datang dari tekstur fasad per distrik (lihat DISTRICT_VARIANTS), tint
// hanya memberi variasi antar bangunan tanpa menggelapkan map.
const COASTAL_TINT = [0xffffff, 0xfdf3e0, 0xe8f4f6, 0xfdeee6, 0xeef6ec, 0xfff6da, 0xffffff, 0xf3f7ea];
const OFFICE_TINT = [0xffffff, 0xeaf4f6, 0xfdf6e4, 0xeef6ec, 0xfdeee6, 0xffffff];
// Indeks varian fasad (textures.js): 0 krem, 1 biru pudar, 2 teal muda,
// 3 karang pudar, 4 kuning pasir, 5 sage. Tiap distrik punya campuran
// dominan sendiri supaya identitasnya terbaca dari jauh.
const DISTRICT_VARIANTS = {
  downtown: [1, 1, 2, 0, 5, 4],   // biru pudar + teal muda
  midtown: [3, 4, 0, 2, 5, 1],    // karang pudar + kuning pasir
  residential: [0, 3, 5, 4, 0, 2], // krem + sage
};
const TRAFFIC_ON = [0xd9481c, 0xf0b429, 0x2e7d5b], TRAFFIC_OFF = [0x3a1a10, 0x3a2c11, 0x123527];
const TRAFFIC_IDX = { red: 0, yellow: 1, green: 2 };

// RNG deterministik biar layout kota stabil tiap load
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- util geometri merged (tanpa addons) ----------
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

function part(geo, x, y, z, opts = {}) {
  _e.set(opts.rx || 0, opts.ry || 0, opts.rz || 0);
  _q.setFromEuler(_e);
  _v.set(x, y, z);
  _s.set(opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1);
  const m = new THREE.Matrix4().compose(_v.clone(), _q.clone(), _s.clone());
  return { geo, m, x, z, color: opts.color ?? 0xffffff, uv: opts.uv || null, uvBox: opts.uvBox || null };
}
function boxPart(w, h, d, x, y, z, opts = {}) {
  return part(new THREE.BoxGeometry(w, h, d), x, y, z, opts);
}
// Gabung banyak part jadi 1 BufferGeometry (posisi/normal/uv/warna vertex)
function mergeParts(parts) {
  let vCount = 0, iCount = 0;
  for (const p of parts) {
    vCount += p.geo.attributes.position.count;
    iCount += p.geo.index ? p.geo.index.count : p.geo.attributes.position.count;
  }
  const pos = new Float32Array(vCount * 3), nor = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2), col = new Float32Array(vCount * 3);
  const idx = new Uint32Array(iCount);
  const nm = new THREE.Matrix3();
  let vo = 0, io = 0;
  for (const p of parts) {
    const g = p.geo, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
    nm.getNormalMatrix(p.m);
    _c.set(p.color);
    for (let i = 0; i < pa.count; i++) {
      _v.fromBufferAttribute(pa, i).applyMatrix4(p.m);
      pos.set([_v.x, _v.y, _v.z], (vo + i) * 3);
      _v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize();
      nor.set([_v.x, _v.y, _v.z], (vo + i) * 3);
      let u = ua ? ua.getX(i) : 0, vv = ua ? ua.getY(i) : 0;
      if (p.uvBox) { // skala UV per muka box: muka 0,1=(d,h) 2,3=(w,d) 4,5=(w,h)
        const f = Math.floor(i / 4), [w, h, d] = p.uvBox, s = 1 / 26;
        if (f < 2) { u *= d * s; vv *= h * s; }
        else if (f < 4) { u *= w * s; vv *= d * s; }
        else { u *= w * s; vv *= h * s; }
      } else if (p.uv) { u *= p.uv[0]; vv *= p.uv[1]; }
      uv.set([u, vv], (vo + i) * 2);
      col.set([_c.r, _c.g, _c.b], (vo + i) * 3);
    }
    if (g.index) { for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.getX(i) + vo; }
    else { for (let i = 0; i < pa.count; i++) idx[io++] = i + vo; }
    vo += pa.count;
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

// Wedge ramp: naik ke arah +Z lokal, alas y=0
function wedgeGeo(w, len, h) {
  const x = w / 2, z = len / 2;
  const verts = [
    // muka miring (atas)
    -x, 0, -z, x, 0, -z, x, h, z, -x, 0, -z, x, h, z, -x, h, z,
    // belakang vertikal
    -x, h, z, x, h, z, x, 0, z, -x, h, z, x, 0, z, -x, 0, z,
    // kiri
    -x, 0, -z, -x, h, z, -x, 0, z,
    // kanan
    x, 0, -z, x, 0, z, x, h, z,
    // bawah
    -x, 0, -z, -x, 0, z, x, 0, z, -x, 0, -z, x, 0, z, x, 0, -z,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts), 3));
  const uvs = new Float32Array((verts.length / 3) * 2);
  for (let i = 0; i < verts.length / 3; i++) { uvs[i * 2] = (verts[i * 3] + x) / w; uvs[i * 2 + 1] = (verts[i * 3 + 2] + z) / len; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

// Prisma atap segitiga: ridge sepanjang Z
function roofGeo(w, h, d) {
  const x = w / 2, z = d / 2;
  const verts = [
    -x, 0, -z, 0, h, -z, 0, h, z, -x, 0, -z, 0, h, z, -x, 0, z,       // kiri
    x, 0, -z, x, 0, z, 0, h, z, x, 0, -z, 0, h, z, 0, h, -z,          // kanan
    -x, 0, -z, x, 0, -z, 0, h, -z,                                      // depan
    x, 0, z, -x, 0, z, 0, h, z,                                         // belakang
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts), 3));
  const ruv = new Float32Array((verts.length / 3) * 2);
  for (let i = 0; i < verts.length / 3; i++) {
    ruv[i * 2] = (verts[i * 3] + x) / 7;
    ruv[i * 2 + 1] = (verts[i * 3 + 2] + z) / 7;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(ruv, 2));
  geo.computeVertexNormals();
  return geo;
}

// ---------- tekstur fallback prosedural (kalau textures.js belum ngasih) ----------
function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 2;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const FALLBACK_FACADES = ['#f4ecd8', '#7fb3c8', '#5e9c8f', '#e08a6d', '#e8c877', '#9db38a'];
function fallbackBuildingTex(hue, lit) {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = lit ? '#000000' : FALLBACK_FACADES[Math.abs(hue) % FALLBACK_FACADES.length];
    g.fillRect(0, 0, 128, 128);
    const r = mulberry(hue * 7 + (lit ? 3 : 0));
    for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) {
      const on = r() < 0.45;
      if (lit) g.fillStyle = on ? '#ffd9a0' : '#050505'; // kuning hangat saja
      else g.fillStyle = on ? '#ffe9b8' : 'rgba(20,66,78,0.9)'; // kaca teal gelap
      g.fillRect(6 + x * 21, 6 + y * 16, 13, 9);
    }
  });
}
function fallbackNeon(text, color) {
  // Papan nama cat: papan tinta teal, huruf berwarna.
  return canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#0d2b33'; g.fillRect(0, 0, w, h);
    g.strokeStyle = color; g.lineWidth = 5;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = color; g.font = `900 ${Math.min(30, 430 / Math.max(6, text.length))}px Arial`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 2);
  });
}

export class World {
  constructor(scene, textures) {
    this.scene = scene;
    this.tex = textures || {};
    this.rng = mulberry(1337);
    this.colliders = [];
    this.destructibles = [];
    this.parkedSpots = [];
    this.ramps = [];
    this._grid = new Map(); this._qStamp = 0;
    this._lod = [];            // {obj,x,z,dist}
    this._neonMats = [];       // {mat, base:Color}
    this._buildingMats = [];
    this._glowMats = [];       // material emissive jendela/lampu toko
    this._palmSpots = []; this._treeSpots = []; this._lampSpots = [];
    this._hydrantSpots = []; this._crateSpots = []; this._barrelSpots = [];
    this._bParts = [[], [], [], [], [], []]; // gedung per varian tekstur
    this._shopSignCount = 0;
    this._roofParts = [];
    this._sprays = [];
    this.time = 0; this.night = 0;
    this._trafficPhase = -1;
    this.root = new THREE.Group();
    scene.add(this.root);

    this._initMaterials();
    this._initParticles();
    this._buildGround();
    this._buildRoads();
    this._buildBlocks();       // gedung generik + taman + bangunan spesial kota
    this._buildBeach();        // hotel art-deco, boardwalk, dermaga, mercusuar
    this._buildPort();
    this._buildAirport();
    this._buildStarfish();
    this._finalizeBuildings();
    this._buildPalmsAndTrees();
    this._buildStreetLights();
    this._buildTrafficLights();
    this._buildProps();
    this._buildRamps();
    this._buildParkedSpots();

    if (bus && bus.on) {
      bus.on('explosion', (e) => { if (e) this.damagePropAt(e.x, e.z, e.radius || 6, e.damage || 90); });
      bus.on('crash', (e) => { if (e && e.speed > 11) this.damagePropAt(e.x, e.z, 2.4, 60); });
    }
  }

  // ================= material & tekstur =================
  _tex(name, rx = 1, ry = 1) {
    const t = this.tex[name];
    if (!t || !t.clone) return null;
    const c = t.clone();
    c.wrapS = c.wrapT = THREE.RepeatWrapping;
    c.repeat.set(rx, ry); c.anisotropy = 2; c.needsUpdate = true;
    return c;
  }
  _std(opts) {
    // Material sejenis dipakai bersama: ratusan _box tidak lagi membuat
    // material baru satu per satu (program & state GPU lebih sedikit).
    if (!this._stdCache) this._stdCache = new Map();
    const key = [opts.color ?? '', opts.roughness ?? '', opts.metalness ?? '',
      opts.emissive ?? '', opts.emissiveIntensity ?? '', opts.vertexColors ? 1 : 0,
      opts.side ?? '', opts.flatShading ? 1 : 0,
      opts.map ? opts.map.uuid + ':' + (opts.map.repeat ? opts.map.repeat.x + 'x' + opts.map.repeat.y : '') : '',
    ].join('|');
    let m = this._stdCache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.88, metalness: 0.02 }, opts));
      this._stdCache.set(key, m);
    }
    return m;
  }

  _initMaterials() {
    const T = this.tex;
    // PENTING: material ber-map color-nya putih/terang. Warna gelap di sini
    // mengalikan tekstur (map x color x vertexColor) -> blok polos kehitaman.
    this.matGround = this._std({ map: this._tex('grass', 90, 90) });
    this.matCitySlab = this._std({ map: this._tex('sidewalk', 1, 1) });
    this.matSand = this._std({ map: this._tex('sand', 8, 90) });
    this.matSeawall = this._std({ map: this._tex('concrete', 60, 2), color: 0xd8e2da });
    // Repeat U=1 supaya garis tepi aspal tepat di tepi jalan (bukan di tengah).
    this.matAsphalt = this._std({ map: this._tex('asphalt', 1, 60) });
    this.matAsphaltH = this._std({ map: this._tex('asphalt', 1, 60) }); // UV ditukar di _plane
    this.matSidewalk = this._std({ map: this._tex('sidewalk', 1, 140) });
    this.matSidewalkH = this._std({ map: this._tex('sidewalk', 1, 140) });
    this.matMarking = new THREE.MeshBasicMaterial({ color: 0xf4ecd8 });
    this.matMarkingYellow = new THREE.MeshBasicMaterial({ color: 0xf0b429 });
    this.matRoof = this._std({ map: this._tex('roof', 2, 2), vertexColors: true });
    // Varian tanpa vertexColors untuk box/prisma biasa (geometri tanpa atribut
    // color + vertexColors:true = hitam di WebGL, itu akar atap hitam flat).
    this.matRoofPlain = this._std({ map: this._tex('roof', 1, 1), color: 0x33565f }); // atap tinta teal
    this.matConcrete = this._std({ map: this._tex('concrete', 4, 4), color: 0xe6e0d0 });
    this.matDark = this._std({ color: 0x0d2b33, roughness: 0.6, metalness: 0.35 });
    this.matWhite = this._std({ color: 0xfbf7ec });
    this.matGlass = this._std({ color: 0x1d5563, roughness: 0.18, metalness: 0.45, emissive: 0xffc98a, emissiveIntensity: 0.1 }); // kaca teal gelap
    this._glowMats.push(this.matGlass);
    this.matPool = this._std({ color: 0x14707e, roughness: 0.12, metalness: 0.1, emissive: 0x0d3a44, emissiveIntensity: 0.35 });
    this._glowMats.push(this.matPool);
    this.matWood = this._std({ color: 0x9a6b48, roughness: 0.95 });
    this.matTrunk = this._std({ color: 0x7a5c40, roughness: 1 });
    this.matFrond = this._std({ color: 0x2e7d5b, roughness: 0.9, side: THREE.DoubleSide, vertexColors: true });
    this.matCanopy = this._std({ color: 0x35785a, roughness: 0.95, flatShading: true, vertexColors: true });
    this.matLampPole = this._std({ color: 0x0d2b33, roughness: 0.5, metalness: 0.6 }); // tiang tinta
    this.matLampHead = this._std({ color: 0xfff2cc, emissive: 0xffd98a, emissiveIntensity: 0.15 });
    this.matLightPool = new THREE.MeshBasicMaterial({
      color: 0xffc98a, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    // material gedung per varian: jendela menyala malam via emissiveMap
    const bTex = Array.isArray(T.building) && T.building.length ? T.building : null;
    const eTex = Array.isArray(T.buildingEmissive) && T.buildingEmissive.length ? T.buildingEmissive : null;
    for (let i = 0; i < 6; i++) {
      const map = bTex ? this._cloneRaw(bTex[i % bTex.length]) : fallbackBuildingTex(20 + i * 55, false);
      const emissiveMap = eTex ? this._cloneRaw(eTex[i % eTex.length]) : fallbackBuildingTex(20 + i * 55, true);
      const m = this._std({
        map, emissiveMap, emissive: 0xffdfae, emissiveIntensity: 0.06,
        vertexColors: true, roughness: 0.85,
      });
      this._buildingMats.push(m);
    }
  }
  _cloneRaw(t) {
    if (!t || !t.clone) return null;
    const c = t.clone();
    c.wrapS = c.wrapT = THREE.RepeatWrapping; c.anisotropy = 2; c.needsUpdate = true;
    return c;
  }
  _neonMat(text, color = '#f0b429') { // papan nama cat, nama method dipertahankan
    let map = null;
    if (typeof this.tex.neon === 'function') { try { map = this.tex.neon(text, color); } catch (e) { map = null; } }
    if (!map) map = fallbackNeon(text, color);
    const mat = new THREE.MeshBasicMaterial({ map, toneMapped: false, side: THREE.DoubleSide, transparent: true });
    this._neonMats.push({ mat, base: new THREE.Color(0xffffff) });
    return mat;
  }
  _sign(text, color, w, h, x, y, z, ry = 0, parent = this.root) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this._neonMat(text, color));
    mesh.position.set(x, y, z); mesh.rotation.y = ry;
    parent.add(mesh);
    return mesh;
  }
  _box(w, h, d, mat, x, y, z, parent = this.root, ry = 0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z); mesh.rotation.y = ry;
    mesh.castShadow = Math.max(w, h, d) > 7 && h > 2.2; mesh.receiveShadow = true; // hanya struktur besar
    parent.add(mesh);
    return mesh;
  }
  _plane(w, d, mat, x, y, z, parent = this.root, ry = 0, swapUV = false) {
    const geo = new THREE.PlaneGeometry(w, d);
    if (swapUV) { // tekstur jalan vertikal dipakai untuk jalan horizontal
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) { const u = uv.getX(i); uv.setXY(i, uv.getY(i), u); }
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2; mesh.rotation.z = ry;
    mesh.position.set(x, y, z); mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  // Box bangunan spesial bertekstur fasad di SEMUA sisi + slab atap
  // bertekstur. Pengganti _box warna polos (penyebab blok besar polos).
  // Atribut color wajib ada karena material gedung vertexColors:true.
  _facadeBox(w, h, d, x, y, z, parent = this.root, variant = 0, tint = 0xffffff, roof = true) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv, s = 1 / 26;
    for (let i = 0; i < uv.count; i++) {
      const f = Math.floor(i / 4);
      if (f < 2) uv.setXY(i, uv.getX(i) * d * s, uv.getY(i) * h * s);
      else if (f < 4) uv.setXY(i, uv.getX(i) * w * s, uv.getY(i) * d * s);
      else uv.setXY(i, uv.getX(i) * w * s, uv.getY(i) * h * s);
    }
    _c.set(tint);
    const col = new Float32Array(uv.count * 3);
    for (let i = 0; i < uv.count; i++) col.set([_c.r, _c.g, _c.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mesh = new THREE.Mesh(geo, this._buildingMats[variant % 6]);
    mesh.position.set(x, y, z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    parent.add(mesh);
    if (roof) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.7, d + 0.8), this.matRoofPlain);
      slab.position.set(x, y + h / 2 + 0.32, z);
      slab.castShadow = false; slab.receiveShadow = true; // bayangan cukup dari badan gedung
      parent.add(slab);
    }
    return mesh;
  }
  _addCollider(c) {
    this.colliders.push(c);
    const minX = c.minX ?? (c.x - c.r), maxX = c.maxX ?? (c.x + c.r);
    const minZ = c.minZ ?? (c.z - c.r), maxZ = c.maxZ ?? (c.z + c.r);
    const cell = 48;
    for (let cx = Math.floor(minX / cell); cx <= Math.floor(maxX / cell); cx++)
      for (let cz = Math.floor(minZ / cell); cz <= Math.floor(maxZ / cell); cz++) {
        const k = cx + ',' + cz;
        let arr = this._grid.get(k);
        if (!arr) { arr = []; this._grid.set(k, arr); }
        arr.push(c);
      }
    return c;
  }
  _colliderBox(x, z, w, d, yTop = 30) {
    return this._addCollider({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, yTop });
  }
  _lodGroup(x, z, dist = 470) {
    const g = new THREE.Group();
    this.root.add(g);
    this._lod.push({ obj: g, x, z, dist });
    return g;
  }
  // Daftarkan subgrup yang sudah ada (hotel, vila, derek, bangunan spesial)
  // untuk culling jarak sendiri, tanpa mengubah hierarki/collision.
  _lodRegister(obj, x, z, dist = 420) {
    this._lod.push({ obj, x, z, dist });
    return obj;
  }

  // ================= partikel (semburan hidran + air mancur) =================
  _initParticles() {
    const N = 500; // cukup untuk hidran + air mancur, hemat update CPU
    this._pN = N; this._pHead = 0;
    this._pPos = new Float32Array(N * 3).fill(-999);
    this._pVel = new Float32Array(N * 3);
    this._pLife = new Float32Array(N);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this._pPos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xbfe3ea, size: 0.42, transparent: true, opacity: 0.85, depthWrite: false,
    });
    this._points = new THREE.Points(geo, mat);
    this._points.frustumCulled = false;
    this.root.add(this._points);
  }
  _spawnParticle(x, y, z, vx, vy, vz, life) {
    const i = this._pHead; this._pHead = (this._pHead + 1) % this._pN;
    this._pPos.set([x, y, z], i * 3);
    this._pVel.set([vx, vy, vz], i * 3);
    this._pLife[i] = life;
  }
  _updateParticles(dt) {
    for (let i = 0; i < this._pN; i++) {
      if (this._pLife[i] <= 0) continue;
      this._pLife[i] -= dt;
      const j = i * 3;
      this._pVel[j + 1] -= 13 * dt;
      this._pPos[j] += this._pVel[j] * dt;
      this._pPos[j + 1] += this._pVel[j + 1] * dt;
      this._pPos[j + 2] += this._pVel[j + 2] * dt;
      if (this._pLife[i] <= 0 || this._pPos[j + 1] < 0.15) {
        this._pLife[i] = 0; this._pPos[j + 1] = -999;
      }
    }
    this._points.geometry.attributes.position.needsUpdate = true;
  }

  // ================= tanah pulau =================
  _buildGround() {
    const g = this.root;
    // dasar laut dangkal (kelihatan di air jernih)
    const seabed = this._plane(2600, 2600, this._std({ color: 0x7fb3a8 }), 150, -2.6, 0, g);
    seabed.receiveShadow = false;
    // badan pulau utama: atas y=1, sisi seawall turun ke air
    const island = this._box(884, 4, 884, this.matSeawall, 0, -1.18, 0, g);
    island.castShadow = false;
    this._plane(880, 880, this.matGround, 0, 0.99, 0, g);
    // slab kota per blok (atas pas y=1.0)
    const slabParts = [];
    for (const bx of BLOCKS) for (const bz of BLOCKS)
      slabParts.push(boxPart(97, 0.3, 97, bx, 0.85, bz, { uv: [10, 10], color: 0xffffff }));
    const slabs = new THREE.Mesh(mergeParts(slabParts), this.matCitySlab);
    slabs.receiveShadow = true; g.add(slabs);
    // pantai timur: lereng pasir x 392..462 turun ke air
    const beachLen = Math.hypot(70, 2.6);
    const beach = new THREE.Mesh(new THREE.PlaneGeometry(beachLen, 884), this.matSand);
    beach.rotation.order = 'ZYX';
    beach.rotation.x = -Math.PI / 2;
    beach.rotation.z = -Math.atan2(2.6, 70); // miring turun ke timur (+X)
    beach.position.set(427, -0.25, 0);
    beach.receiveShadow = true; g.add(beach);
    // Perumahan Elit: silinder tanah + rumput + bibir pasir
    const star = new THREE.Mesh(new THREE.CylinderGeometry(112, 122, 4.4, 28), this.matSand);
    star.position.set(640, -1.38, -80); star.receiveShadow = true; g.add(star);
    const starTop = new THREE.Mesh(new THREE.CircleGeometry(111, 28), this.matGround);
    starTop.rotation.x = -Math.PI / 2; starTop.position.set(640, 1.0, -80);
    starTop.receiveShadow = true; g.add(starTop);
    // jembatan ke Perumahan Elit: dek y=2, lebar 24, z=-80
    const bridge = this._lodGroup(500, -80, 470);
    const deckMat = this._std({ map: this._tex('bridge', 1, 9) || this._tex('asphalt', 1, 9) });
    const deck = this._box(126, 1.2, 24, this.matConcrete, 505, 1.4, -80, bridge);
    deck.castShadow = false;
    this._plane(126, 24, deckMat, 505, 2.02, -80, bridge, 0, true); // dek bertekstur arah benar
    // ramp naik/turun ujung jembatan (visual miring)
    const rampW = wedgeGeo(24, 22, 1);
    for (const [rx, ry] of [[437, Math.PI / 2], [567, -Math.PI / 2]]) {
      const rm = new THREE.Mesh(rampW, deckMat);
      rm.position.set(rx, 1.0, -80); rm.rotation.y = ry; rm.receiveShadow = true;
      bridge.add(rm);
    }
    // pagar + tiang jembatan + lampu hias
    const railMat = this._std({ color: 0xf4ecd8, roughness: 0.4, metalness: 0.5 });
    for (const rz of [-91.6, -68.4]) {
      this._box(130, 0.28, 0.28, railMat, 503, 3.15, rz, bridge);
      this._box(130, 0.9, 0.18, this._std({ color: 0x5e9c8f, roughness: 0.6, metalness: 0.3 }), 503, 2.55, rz, bridge);
      this._addCollider({ minX: 438, maxX: 566, minZ: rz - 0.5, maxZ: rz + 0.5, yTop: 3.4 });
    }
    const pierParts = [];
    for (let x = 452; x <= 556; x += 26) for (const pz of [-88, -72])
      pierParts.push(part(new THREE.CylinderGeometry(1.4, 1.7, 5, 8), x, -0.6, pz, { color: 0xaeb6ae }));
    const piers = new THREE.Mesh(mergeParts(pierParts), this.matConcrete);
    bridge.add(piers);
    for (let x = 448; x <= 560; x += 28) {
      this._lampSpots.push({ x, z: -90.5, ry: Math.PI, y: 2 });
      this._lampSpots.push({ x: x + 14, z: -69.5, ry: 0, y: 2 });
    }
    // lengkung gerbang Perumahan Elit
    this._box(1.2, 9, 1.2, this.matWhite, 566, 5.5, -91, bridge);
    this._box(1.2, 9, 1.2, this.matWhite, 566, 5.5, -69, bridge);
    this._sign('PERUMAHAN ELIT', '#f0b429', 24, 3.4, 566, 9.6, -80, -Math.PI / 2, bridge);
    // trim seawall utara/selatan/barat + tiang promenade
    const trimMat = this._std({ color: 0xb5502e, roughness: 0.8 }); // bibir seawall terakota
    this._box(884, 0.5, 1.4, trimMat, 0, 1.1, -441, g);
    this._box(884, 0.5, 1.4, trimMat, 0, 1.1, 441, g);
    this._box(1.4, 0.5, 884, trimMat, -441, 1.1, 0, g);
    for (let t = -420; t <= 420; t += 84) { // palem promenade lebih renggang
      this._palmSpots.push({ x: t, z: -432 }); this._palmSpots.push({ x: t + 30, z: 432 });
      this._palmSpots.push({ x: -432, z: t });
    }
  }

  // ================= jalan grid + trotoar + marka =================
  _buildRoads() {
    const g = this.root;
    for (const ax of AVENUES) {
      this._plane(22, 880, this.matAsphalt, ax, 1.02, 0, g);
      this._plane(3.6, 880, this.matSidewalk, ax - 12.8, 1.05, 0, g);
      this._plane(3.6, 880, this.matSidewalk, ax + 12.8, 1.05, 0, g);
    }
    for (const sz of STREETS) {
      this._plane(880, 22, this.matAsphaltH, 0, 1.03, sz, g, 0, true);
      this._plane(880, 3.6, this.matSidewalkH, 0, 1.06, sz - 12.8, g, 0, true);
      this._plane(880, 3.6, this.matSidewalkH, 0, 1.06, sz + 12.8, g, 0, true);
    }
    // jalan konektor ke jembatan (z=-80) + jalan di Perumahan Elit
    this._plane(300, 22, this.matAsphaltH, 290, 1.04, -80, g, 0, true);
    const starRoad = this._plane(210, 18, this.matAsphaltH, 640, 1.04, -80, g, 0, true);
    starRoad.receiveShadow = true;
    this._plane(18, 190, this.matAsphalt, 640, 1.045, -80, g);
    // marka putus-putus tengah jalan (1 InstancedMesh)
    const dashGeo = new THREE.PlaneGeometry(0.45, 4.2);
    dashGeo.rotateX(-Math.PI / 2);
    const spots = [];
    const nearCross = (v) => STREETS.some((s) => Math.abs(v - s) < 16);
    for (const ax of AVENUES) for (let z = -432; z <= 432; z += 12)
      if (!nearCross(z)) spots.push({ x: ax, z, ry: 0 });
    for (const sz of STREETS) for (let x = -432; x <= 432; x += 12)
      if (!AVENUES.some((a) => Math.abs(x - a) < 16)) spots.push({ x, z: sz, ry: Math.PI / 2 });
    for (let x = 150; x <= 740; x += 12) if (Math.abs(x - 360) > 16 && Math.abs(x - 640) > 14)
      spots.push({ x, z: -80, ry: Math.PI / 2, y: x > 448 && x < 556 ? 2.06 : 1.09 });
    const dashes = new THREE.InstancedMesh(dashGeo, this.matMarkingYellow, spots.length);
    spots.forEach((s, i) => {
      _e.set(0, s.ry, 0); _q.setFromEuler(_e);
      _m4.compose(_v.set(s.x, s.y || 1.08, s.z), _q, _s.set(1, 1, 1));
      dashes.setMatrixAt(i, _m4);
    });
    dashes.instanceMatrix.needsUpdate = true;
    g.add(dashes);
    // zebra cross di persimpangan (instanced strip)
    const zebraGeo = new THREE.PlaneGeometry(3.2, 0.9); zebraGeo.rotateX(-Math.PI / 2);
    const zSpots = [];
    for (const ax of AVENUES) for (const sz of STREETS) {
      for (let k = -2; k <= 2; k++) {
        zSpots.push({ x: ax + k * 4.2, z: sz - 13.5, ry: Math.PI / 2 });
        zSpots.push({ x: ax + k * 4.2, z: sz + 13.5, ry: Math.PI / 2 });
        zSpots.push({ x: ax - 13.5, z: sz + k * 4.2, ry: 0 });
        zSpots.push({ x: ax + 13.5, z: sz + k * 4.2, ry: 0 });
      }
    }
    const zebra = new THREE.InstancedMesh(zebraGeo, this.matMarking, zSpots.length);
    zSpots.forEach((s, i) => {
      _e.set(0, s.ry, 0); _q.setFromEuler(_e);
      _m4.compose(_v.set(s.x, 1.09, s.z), _q, _s.set(1, 1, 1));
      zebra.setMatrixAt(i, _m4);
    });
    zebra.instanceMatrix.needsUpdate = true;
    g.add(zebra);
    // lampu jalan + hidran di sepanjang avenue
    for (const ax of AVENUES) for (let z = -420; z <= 420; z += 75) {
      if (nearCross(z)) continue;
      const side = ((Math.round(z / 75)) % 2 === 0) ? 1 : -1;
      this._lampSpots.push({ x: ax + side * 12.4, z, ry: side > 0 ? Math.PI / 2 : -Math.PI / 2, y: 1 });
      if (this.rng() < 0.55) this._hydrantSpots.push({ x: ax - side * 13.4, z: z + 18 });
      if (this.rng() < 0.3) this._palmSpots.push({ x: ax - side * 14.6, z: z - 22 });
    }
    for (const sz of STREETS) for (let x = -390; x <= 390; x += 120) {
      if (AVENUES.some((a) => Math.abs(x - a) < 20)) continue;
      const side = ((Math.round(x / 120)) % 2 === 0) ? 1 : -1;
      this._lampSpots.push({ x, z: sz + side * 12.4, ry: side > 0 ? Math.PI : 0, y: 1 });
    }
  }

  // ================= gedung blok + bangunan spesial =================
  _addBuilding(x, z, w, d, h, variant, color) {
    const v = variant % 6;
    this._bParts[v].push(boxPart(w, h, d, x, 1 + h / 2, z, { color, uvBox: [w, h, d] }));
    this._roofParts.push(boxPart(w + 0.6, 0.7, d + 0.6, x, 1 + h + 0.3, z,
      { color: [0x2a5a68, 0xd96a44, 0x3d6b74, 0xc25438][Math.floor(this.rng() * 4)] })); // atap tinta / terakota
    if (h > 34 && this.rng() < 0.7) // kotak AC / penthouse atap
      this._roofParts.push(boxPart(w * 0.34, 2.6, d * 0.34, x + (this.rng() - 0.5) * w * 0.3,
        1 + h + 1.9, z + (this.rng() - 0.5) * d * 0.3, { color: 0xb9beb4 }));
    if (h > 62 && this.rng() < 0.55) // antena + lampu merah
      this._roofParts.push(part(new THREE.CylinderGeometry(0.14, 0.3, 11, 5), x, 1 + h + 6, z, { color: 0x0d2b33 }));
    this._colliderBox(x, z, w, d, 1 + h - 0.6);
  }

  _buildBlocks() {
    const rng = this.rng;
    // titik spesial: gedung generik jangan nabrak
    const specials = [
      [42, -300, 46], [158, -272, 42], [-155, -300, 44], [158, 34, 40],
      [-206, 150, 44], [274, 272, 44], [274, -92, 44], [-206, -272, 44], [34, 152, 44],
      [318, -212, 40], [-88, -88, 40], [60, -180, 60],
    ];
    const blocked = (x, z) => specials.some(([sx, sz, r]) => Math.hypot(x - sx, z - sz) < r)
      || (x > 125 && Math.abs(z + 80) < 36); // koridor ke jembatan
    for (const bx of BLOCKS) for (const bz of BLOCKS) {
      const isBeach = bx === 300 && bz < 180;
      const isPort = bx >= 180 && bz >= 180;
      const isAirport = bx <= -180 && bz >= 180;
      const isPark = bx === 60 && bz === -180;
      if (isBeach || isPort || isAirport || isPark) continue;
      const downtown = bz < -120;
      const midtown = !downtown && bz < 180;
      if (downtown) {
        for (const ox of [-24, 24]) for (const oz of [-24, 24]) {
          const x = bx + ox + (rng() - 0.5) * 6, z = bz + oz + (rng() - 0.5) * 6;
          if (blocked(x, z)) continue;
          const h = 42 + rng() * 58 + (bx === 60 || bx === -60 ? 14 : 0);
          const dv = DISTRICT_VARIANTS.downtown;
          this._addBuilding(x, z, 27 + rng() * 9, 27 + rng() * 9, h,
            dv[Math.floor(rng() * dv.length)], OFFICE_TINT[Math.floor(rng() * OFFICE_TINT.length)]);
        }
      } else if (midtown) {
        for (const ox of [-30, 0, 30]) for (const oz of [-26, 26]) {
          const x = bx + ox + (rng() - 0.5) * 5, z = bz + oz + (rng() - 0.5) * 5;
          if (blocked(x, z) || rng() < 0.2) { if (!blocked(x, z)) this._treeSpots.push({ x, z }); continue; }
          const h = 11 + rng() * 26;
          const bw = 21 + rng() * 7, bd = 24 + rng() * 8;
          const mv = DISTRICT_VARIANTS.midtown;
          this._addBuilding(x, z, bw, bd, h,
            mv[Math.floor(rng() * mv.length)], COASTAL_TINT[Math.floor(rng() * COASTAL_TINT.length)]);
          // Papan nama usaha generik di lantai dasar (maks ~16, tekstur ter-cache)
          if (this._shopSignCount < 16 && rng() < 0.34) {
            const shops = [['TOKO AYAM', '#f0b429'], ['DINER KOTA', '#d9481c'],
              ['BENGKEL JAYA', '#f4ecd8'], ['MOTEL PALEM', '#e08a6d'],
              ['WARUNG KOPI', '#9db38a'], ['TOKO BAJU', '#f4ecd8'],
              ['BENGKEL BAN', '#f0b429'], ['DINER SENTRAL', '#d9481c']];
            const [label, col] = shops[this._shopSignCount % shops.length];
            this._sign(label, col, Math.min(17, bw - 3), 2.6, x, 5.4, z + bd / 2 + 0.18, 0);
            this._shopSignCount++;
          }
          if (rng() < 0.32) this._treeSpots.push({ x: x + 15, z: z + 14 });
        }
      } else { // perumahan barat/tengah-selatan: rumah rendah beratap
        for (const ox of [-32, 0, 32]) for (const oz of [-30, 0, 30]) {
          const x = bx + ox + (rng() - 0.5) * 4, z = bz + oz + (rng() - 0.5) * 4;
          if (blocked(x, z) || rng() < 0.26) { if (!blocked(x, z)) this._treeSpots.push({ x, z }); continue; }
          const w = 17 + rng() * 6, d = 15 + rng() * 6, h = 6 + rng() * 5;
          const rv = DISTRICT_VARIANTS.residential;
          this._addBuilding(x, z, w, d, h, rv[Math.floor(rng() * rv.length)],
            COASTAL_TINT[Math.floor(rng() * COASTAL_TINT.length)]);
          this._roofParts.push(part(roofGeo(w + 1.6, 3.4, d + 1.6), x, 1 + h + 0.55, z,
            { color: [0xd96a44, 0xc25438, 0xe08a6d, 0x2a5a68][Math.floor(rng() * 4)] })); // atap rumah terakota / tinta
          if (rng() < 0.6) this._treeSpots.push({ x: x + 13, z: z - 11 });
          if (rng() < 0.35) this._palmSpots.push({ x: x - 13, z: z + 12 });
        }
      }
    }
    this._buildPark(60, -180);
    this._buildSpecials();
  }

  _buildPark(cx, cz) {
    const park = this._lodGroup(cx, cz, 350);
    this._plane(96, 96, this._std({ map: this._tex('grass', 18, 18) }), cx, 1.07, cz, park);
    this._plane(96, 7, this.matSidewalkH, cx, 1.1, cz, park, 0, true);
    this._plane(7, 96, this.matSidewalk, cx, 1.1, cz, park);
    // air mancur
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(9, 10, 1.4, 20), this.matConcrete);
    basin.position.set(cx, 1.7, cz); park.add(basin);
    const water = new THREE.Mesh(new THREE.CircleGeometry(8.4, 20), this.matPool);
    water.rotation.x = -Math.PI / 2; water.position.set(cx, 2.35, cz); park.add(water);
    this._box(1.4, 4.6, 1.4, this.matConcrete, cx, 3.4, cz, park);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.6, 0.7, 14), this.matConcrete);
    top.position.set(cx, 5.6, cz); park.add(top);
    this._addCollider({ x: cx, z: cz, r: 10.2, yTop: 3 });
    this._fountain = { x: cx, z: cz };
    // patung ayam taman (bukan Golden Ayam koleksi)
    const gold = this._std({ color: 0xf0b429, roughness: 0.3, metalness: 0.75, emissive: 0x664400, emissiveIntensity: 0.35 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(2.2, 14, 12), gold);
    body.scale.set(1, 0.92, 1.25); body.position.set(cx - 30, 4.4, cz - 30); body.castShadow = true; park.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 10), gold);
    head.position.set(cx - 30, 6.9, cz - 27.6); park.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.5, 8), this._std({ color: 0xd9481c }));
    beak.rotation.x = Math.PI / 2; beak.position.set(cx - 30, 6.8, cz - 26.2); park.add(beak);
    this._box(5, 2.4, 5, this.matConcrete, cx - 30, 2.2, cz - 30, park);
    this._addCollider({ x: cx - 30, z: cz - 30, r: 3.4, yTop: 8 });
    this._sign('TAMAN AYAM', '#9db38a', 17, 3, cx, 7.5, cz - 47, 0, park);
    this._box(0.5, 7, 0.5, this.matLampPole, cx - 8, 4.5, cz - 47, park);
    this._box(0.5, 7, 0.5, this.matLampPole, cx + 8, 4.5, cz - 47, park);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      this._treeSpots.push({ x: cx + Math.cos(a) * 38, z: cz + Math.sin(a) * 38 });
      if (i % 2 === 0) this._palmSpots.push({ x: cx + Math.cos(a + 0.2) * 24, z: cz + Math.sin(a + 0.2) * 24 });
    }
    for (const [ox, oz] of [[-20, 14], [20, 14], [-20, -14], [20, -14], [14, 34], [-14, 34]]) {
      this._box(4.4, 0.5, 1.4, this.matWood, cx + ox, 1.65, cz + oz, park); // bangku
      this._lampSpots.push({ x: cx + ox + 5, z: cz + oz, ry: -Math.PI / 2, y: 1 });
    }
  }

  _doorPad(x, z, color = 0xf0b429) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(2.6, 20),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.38, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 1.14, z);
    this.root.add(m);
    return m;
  }

  _buildSpecials() {
    const g = this._lodGroup(0, -160, 420);
    // ---- Rumah Sakit (respawn 0,-300), gedung di timur avenue 0 ----
    const hosp = new THREE.Group(); g.add(hosp); this._lodRegister(hosp, 44, -300, 420);
    this._facadeBox(44, 30, 34, 44, 16, -300, hosp, 0, 0xffffff); // rumah sakit krem kertas
    this._box(46, 1.6, 36, this._std({ color: 0xd9481c }), 44, 31.6, -300, hosp);
    this._facadeBox(20, 12, 24, 44, 38, -300, hosp, 0, 0xfdf3e0);
    const hospWin = [];
    for (let f = 0; f < 5; f++) for (let wI = 0; wI < 6; wI++)
      hospWin.push(boxPart(0.3, 2.6, 4, 21.8, 6 + f * 5.4, -314 + wI * 5.6));
    hosp.add(new THREE.Mesh(mergeParts(hospWin), this.matGlass));
    const crossMat = this._std({ color: 0xfbf7ec, emissive: 0xd9481c, emissiveIntensity: 1.4 });
    this._glowMats.push(crossMat);
    this._box(0.5, 9, 3, crossMat, 21.6, 36, -300, hosp);
    this._box(0.5, 3, 9, crossMat, 21.6, 36, -300, hosp);
    this._box(10, 1, 16, this._std({ color: 0xd9481c }), 17, 6.4, -300, hosp); // kanopi UGD
    this._sign('RUMAH SAKIT AYAM', '#f4ecd8', 30, 4.2, 21.5, 27, -300, -Math.PI / 2, hosp);
    this._colliderBox(44, -300, 44, 34, 46);
    this._doorPad(10, -300, 0xd9481c);
    // ---- Kantor Polisi (120,-240), gedung di tenggara persimpangan ----
    const pol = new THREE.Group(); g.add(pol); this._lodRegister(pol, 158, -272, 420);
    this._facadeBox(40, 24, 36, 158, 13, -272, pol, 1, 0xffffff); // kantor polisi biru pudar
    this._box(42, 1.6, 38, this._std({ color: 0x0d2b33 }), 158, 25.6, -272, pol);
    const polWin = [];
    for (let f = 0; f < 4; f++) for (let wI = 0; wI < 5; wI++)
      polWin.push(boxPart(0.3, 2.8, 4.4, 137.8, 5.5 + f * 5.2, -284 + wI * 6));
    pol.add(new THREE.Mesh(mergeParts(polWin), this.matGlass));
    this._sign('KANTOR POLISI', '#f4ecd8', 30, 4.4, 137.6, 21, -272, -Math.PI / 2, pol);
    this._sign('POLISI KOTA', '#f0b429', 15, 3, 158, 21, -253.6, 0, pol);
    this._box(12, 1, 18, this._std({ color: 0x0d2b33 }), 132, 6, -272, pol);
    this._colliderBox(158, -272, 40, 36, 28);
    this._doorPad(128, -262, 0x14707e);
    for (let i = 0; i < 3; i++) this._lampSpots.push({ x: 130, z: -290 + i * 18, ry: -Math.PI / 2, y: 1 });
    // ---- Menara helipad (-120,-300): atap y=62 ----
    const towerH = 61;
    this._addBuilding(-155, -300, 34, 34, towerH, 2, 0xffffff); // menara teal muda
    const padTex = this.tex.helipad && this.tex.helipad.clone ? this._cloneRaw(this.tex.helipad) : null;
    const pad = new THREE.Mesh(new THREE.CircleGeometry(11, 28),
      padTex ? this._std({ map: padTex }) : this._std({ color: 0x33393f }));
    pad.rotation.x = -Math.PI / 2; pad.position.set(-155, 62.12, -300); g.add(pad);
    if (!padTex) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(9.6, 10.6, 28),
        new THREE.MeshBasicMaterial({ color: 0xf0b429, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(-155, 62.16, -300); g.add(ring);
      this._box(1.6, 0.12, 8, this.matMarking, -158.4, 62.16, -300, g);
      this._box(1.6, 0.12, 8, this.matMarking, -151.6, 62.16, -300, g);
      this._box(5.2, 0.12, 1.6, this.matMarking, -155, 62.16, -300, g);
    }
    const edgeMat = this._std({ color: 0xffc98a, emissive: 0xffb35c, emissiveIntensity: 1.1 });
    this._glowMats.push(edgeMat);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), edgeMat);
      s.position.set(-155 + Math.cos(a) * 11.4, 62.5, -300 + Math.sin(a) * 11.4); g.add(s);
    }
    this._sign('MENARA AYAM', '#f0b429', 24, 3.6, -137.6, 52, -300, Math.PI / 2, g);
    this._doorPad(-132, -300, 0xf0b429);
    // ---- Ammu-Nation (120,0) ----
    this._shopBuilding(g, 158, 36, 34, 13, 30, 2, 'TOKO SENJATA', '#f0b429', -Math.PI / 2, 0xd97b3f);
    // ---- Pay'n'Spray x2 ----
    this._sprayGarage(g, -206, 152, 'BENGKEL CAT AYAM', Math.PI / 2);
    this._sprayGarage(g, 276, 274, 'BENGKEL CAT AYAM', -Math.PI / 2);
    // ---- Bisnis: Klub Musik (240,-120), Dealer (-240,-240), Studio (0,120) ----
    const club = new THREE.Group(); g.add(club); this._lodRegister(club, 276, -92, 420);
    this._facadeBox(38, 15, 32, 276, 8.5, -92, club, 3, 0xffffff); // klub karang pudar
    this._box(39, 1.2, 33, this._std({ color: 0x0d2b33 }), 276, 16.2, -92, club);
    this._sign('KLUB MUSIK AYAM', '#f0b429', 32, 5, 256.6, 12, -92, -Math.PI / 2, club);
    this._sign('MUSIK 24 JAM', '#f4ecd8', 20, 3.2, 276, 12, -75.6, 0, club);
    this._colliderBox(276, -92, 38, 32, 18);
    this._doorPad(250, -92, 0xf0b429);
    const dealer = new THREE.Group(); g.add(dealer); this._lodRegister(dealer, -206, -272, 420);
    this._facadeBox(42, 11, 34, -206, 6.5, -272, dealer, 1, 0xffffff); // dealer biru pudar
    this._box(1.2, 6.5, 32, this.matGlass, -184.6, 4.6, -272, dealer); // etalase kaca depan
    this._sign('DEALER AYAM MOTOR', '#f0b429', 34, 4.6, -184.6, 10, -272, Math.PI / 2, dealer);
    for (let i = 0; i < 3; i++) { // mobil pajangan siluet di dalam showroom
      this._box(7.5, 1.5, 3.4, this._std({ color: [0xd9481c, 0x14707e, 0xf0b429][i], roughness: 0.3, metalness: 0.5 }),
        -196, 2.2, -284 + i * 12, dealer);
      this._box(4, 1.2, 3, this.matDark, -196.4, 3.5, -284 + i * 12, dealer);
    }
    this._colliderBox(-206, -272, 42, 34, 14);
    this._doorPad(-180, -272, 0xf0b429);
    this._shopBuilding(g, 36, 154, 36, 17, 30, 4, 'STUDIO GAME AYAM', '#f4ecd8', -Math.PI / 2, 0xf0b429);
    // ---- Safehouse downtown (-120,-120) ----
    this._shopBuilding(g, -88, -88, 30, 26, 28, 5, 'SAFEHOUSE', '#f0b429', Math.PI / 2, 0x2e7d5b);
    // papan nama distrik besar di persimpangan utama
    this._districtArch(g, 0, -128, 'DOWNTOWN', '#f0b429', 0);
    this._districtArch(g, -128, 120, 'KOTA TENGAH', '#f4ecd8', Math.PI / 2);
  }

  _shopBuilding(parent, x, z, w, h, d, variant, signText, signColor, signRy, padColor) {
    const grp = new THREE.Group(); parent.add(grp); this._lodRegister(grp, x, z, 420);
    this._facadeBox(w, h, d, x, 1 + h / 2, z, grp, variant, 0xffffff);
    const fx = signRy < 0 ? x - w / 2 - 0.3 : x + w / 2 + 0.3;
    for (let i = 0; i < 4; i++)
      this._box(0.3, 3.4, 4.6, this.matGlass, fx, 4.2, z - d / 2 + 5 + i * ((d - 10) / 3), grp);
    this._sign(signText, signColor, Math.min(32, d + 4), 4.4, fx + (signRy < 0 ? -0.2 : 0.2), h - 1.5, z, signRy, grp);
    this._colliderBox(x, z, w, d, 1 + h + 2);
    this._doorPad(fx + (signRy < 0 ? -7 : 7), z, padColor);
    return grp;
  }

  _sprayGarage(parent, x, z, signText, signRy) {
    const grp = new THREE.Group(); parent.add(grp); this._lodRegister(grp, x, z, 420);
    this._facadeBox(36, 12, 34, x, 7, z, grp, 2, 0xffffff); // bengkel teal muda
    this._box(38, 1.2, 36, this._std({ color: 0xd9481c }), x, 13.6, z, grp);
    const fx = signRy > 0 ? x + 18.3 : x - 18.3;
    // pintu garasi gelap besar
    this._box(0.4, 8.5, 15, this._std({ color: 0x0d2b33, roughness: 0.4, metalness: 0.4 }), fx, 5.2, z, grp);
    for (let i = 0; i < 4; i++)
      this._box(0.5, 0.35, 15, this.matLampPole, fx, 2.4 + i * 2, z, grp);
    this._sign(signText, '#f0b429', 30, 4.6, fx + (signRy > 0 ? 0.3 : -0.3), 11.4, z, signRy, grp);
    this._sign('CAT + MODIF', '#f4ecd8', 17, 2.8, fx + (signRy > 0 ? 0.3 : -0.3), 8.6, z + 11.5, signRy, grp);
    this._colliderBox(x, z, 36, 34, 15);
    this._doorPad(fx + (signRy > 0 ? 8 : -8), z, 0xd9481c);
    this._barrelSpots.push({ x: x + 14, z: z + 20 }, { x: x - 14, z: z - 20 });
    this._crateSpots.push({ x: x + 16, z: z - 19 }, { x: x - 16, z: z + 19 });
  }

  _districtArch(parent, x, z, text, color, ry) {
    const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = ry; parent.add(grp);
    this._box(0.9, 13, 0.9, this.matLampPole, -13, 7.5, 0, grp);
    this._box(0.9, 13, 0.9, this.matLampPole, 13, 7.5, 0, grp);
    this._box(28, 0.8, 0.8, this.matLampPole, 0, 13.6, 0, grp);
    this._sign(text, color, 25, 3.6, 0, 11.4, 0, 0, grp);
  }

  // ================= Pantai Timur: motel/hotel klasik, boardwalk, dermaga =================
  _buildBeach() {
    const beach = this._lodGroup(340, -80, 470);
    // boardwalk kayu sepanjang pantai
    const bwMat = this._std({ map: this._tex('sidewalk', 3, 90), color: 0xf0dcb0, roughness: 0.95 });
    this._plane(17, 760, bwMat, 378, 1.09, -60, beach);
    this._box(1, 0.7, 760, this.matWood, 387, 1.2, -60, beach);
    for (let z = -420; z <= 300; z += 60) {
      this._palmSpots.push({ x: 384, z: z + 10 });
      this._lampSpots.push({ x: 371, z, ry: Math.PI / 2, y: 1 });
      if (z % 90 === 0) this._hydrantSpots.push({ x: 370, z: z + 22 });
    }
    // payung + kursi pantai di pasir
    const umbParts = [], poleParts = [];
    const umbColors = [0xd9481c, 0xf4ecd8, 0xf0b429, 0x2e7d5b, 0x7fb3c8];
    for (let i = 0; i < 30; i++) {
      const x = 402 + this.rng() * 26, z = -400 + this.rng() * 680;
      if (Math.abs(z + 40) < 16) continue;
      const gy = this._groundNoRamp(x, z);
      poleParts.push(part(new THREE.CylinderGeometry(0.09, 0.09, 3.2, 5), x, gy + 1.6, z, { color: 0xf4f1ea }));
      umbParts.push(part(new THREE.ConeGeometry(2.6, 1.1, 8), x, gy + 3.3, z,
        { color: umbColors[i % umbColors.length] }));
      umbParts.push(boxPart(0.9, 0.25, 2.4, x + 1.8, gy + 0.35, z + 0.6, { color: 0xffffff, ry: this.rng() * 3 }));
    }
    beach.add(new THREE.Mesh(mergeParts(poleParts), this.matWhite));
    const umb = new THREE.Mesh(mergeParts(umbParts),
      this._std({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }));
    beach.add(umb); // payung detail kecil, tanpa bayangan
    // motel/hotel klasik bertingkat, fasad bertekstur semua sisi
    const hotels = [
      ['HOTEL AYAM', '#f0b429', 2], ['MOTEL PALEM', '#d9481c', 3],
      ['HOTEL KOTA', '#f4ecd8', 0], ['PENGINAPAN AYAM', '#e08a6d', 1],
      ['MOTEL PANTAI', '#f0b429', 4], ['HOTEL SENTRAL', '#f4ecd8', 5],
      ['MOTEL BINTANG', '#d9481c', 3], ['HOTEL TAMAN', '#9db38a', 2],
    ]; // tiap hotel identitas warna sendiri sepanjang pantai
    hotels.forEach(([name, signCol, variant], i) => {
      const z = -392 + i * 74, x = 316;
      if (Math.abs(z + 240) < 30 || Math.abs(z + 80) < 42) return; // safehouse + jalan jembatan
      const h = 24 + (i % 3) * 7;
      const grp = new THREE.Group(); beach.add(grp); this._lodRegister(grp, x, z, 400);
      this._facadeBox(38, h, 46, x, 1 + h / 2, z, grp, variant, 0xffffff);
      this._facadeBox(30, 6, 36, x - 2, 1 + h + 3.4, z, grp, variant, 0xfdf3e0);
      this._facadeBox(18, 5, 24, x - 3, 1 + h + 9.2, z, grp, variant, 0xfdeee6);
      // garis trim klasik, hangat lembut di malam hari
      const trim = this._std({ color: 0xf4ecd8, emissive: 0xffc98a, emissiveIntensity: 0.25 });
      this._glowMats.push(trim);
      for (let f = 0; f < 3; f++)
        this._box(0.4, 0.5, 46.4, trim, x + 19.1, 6 + f * (h / 3), z, grp);
      this._box(0.4, h, 0.6, trim, x + 19.1, 1 + h / 2, z - 23.1, grp);
      this._box(0.4, h, 0.6, trim, x + 19.1, 1 + h / 2, z + 23.1, grp);
      // jendela balkon menghadap laut (merged, 1 draw call)
      const winParts = [];
      for (let f = 0; f < Math.floor(h / 5); f++) for (let wI = 0; wI < 6; wI++)
        winParts.push(boxPart(0.3, 2.7, 4.2, x + 19.15, 5 + f * 5, z - 18 + wI * 7.2));
      grp.add(new THREE.Mesh(mergeParts(winParts), this.matGlass));
      // kanopi pintu + papan nama (menghadap avenue 360 / timur)
      this._box(9, 0.8, 18, trim, x + 23, 5.6, z, grp);
      this._sign(name, signCol, 34, 4.6, x + 19.5, h - 2.5, z, Math.PI / 2, grp);
      this._colliderBox(x, z, 38, 46, 1 + h + 11);
      this._palmSpots.push({ x: x + 30, z: z - 20 }, { x: x + 30, z: z + 20 });
    });
    // safehouse beach (380,-240): apartemen kecil di boardwalk
    const sh = new THREE.Group(); beach.add(sh); this._lodRegister(sh, 322, -240, 400);
    this._facadeBox(30, 17, 34, 322, 9.5, -240, sh, 0, 0xffffff); // apartemen pantai krem
    this._box(32, 1.2, 36, this._std({ color: 0xd9481c }), 322, 18.6, -240, sh);
    const shWin = [];
    for (let f = 0; f < 3; f++) for (let wI = 0; wI < 4; wI++)
      shWin.push(boxPart(0.3, 2.8, 4.6, 337.2, 5 + f * 5, -252 + wI * 8));
    sh.add(new THREE.Mesh(mergeParts(shWin), this.matGlass));
    this._sign('SAFEHOUSE PANTAI', '#f0b429', 28, 4, 337.6, 15.5, -240, Math.PI / 2, sh);
    this._colliderBox(322, -240, 30, 34, 20);
    this._doorPad(352, -240, 0xf0b429);
    this._districtArch(beach, 360, -168, 'PANTAI TIMUR', '#f0b429', 0);
    this._buildPier(beach);
    this._buildLighthouse(beach);
  }

  _buildPier(parent) {
    const pier = new THREE.Group(); parent.add(pier);
    const deckMat = this._std({ color: 0xa87a52, roughness: 0.95 });
    this._box(122, 0.8, 14, deckMat, 449, 2.2, -40, pier);            // dek y atas 2.6
    const end = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 0.8, 22), deckMat);
    end.position.set(498, 2.2, -40); end.receiveShadow = true; pier.add(end);
    const postParts = [];
    for (let x = 396; x <= 504; x += 18) for (const pz of [-46, -34])
      postParts.push(part(new THREE.CylinderGeometry(0.55, 0.7, 5.4, 7), x, -0.4, pz, { color: 0x6e5238 }));
    pier.add(new THREE.Mesh(mergeParts(postParts), this.matWood));
    for (const rz of [-46.8, -33.2]) {
      this._box(96, 0.22, 0.22, this.matWhite, 456, 3.7, rz, pier);
      this._addCollider({ minX: 408, maxX: 504, minZ: rz - 0.4, maxZ: rz + 0.4, yTop: 3.9 });
    }
    for (let x = 404; x <= 492; x += 22) {
      this._lampSpots.push({ x, z: -45.8, ry: 0, y: 2.6 });
      this._lampSpots.push({ x: x + 11, z: -34.2, ry: Math.PI, y: 2.6 });
    }
    this._sign('DERMAGA AYAM', '#f0b429', 24, 3.4, 392, 8.6, -40, Math.PI / 2, pier);
    this._box(0.7, 8, 0.7, this.matLampPole, 392, 5, -48, pier);
    this._box(0.7, 8, 0.7, this.matLampPole, 392, 5, -32, pier);
    // kios dermaga
    for (const [kx, kz, label, col] of [[430, -44.5, 'ES KELAPA', '#9db38a'], [462, -35.5, 'SATE AYAM', '#e08a6d']]) {
      this._facadeBox(7, 4.4, 5, kx, 4.8, kz, pier, 4, 0xffffff); // kios kuning pasir
      this._box(8, 0.5, 6, this._std({ color: 0xd9481c }), kx, 7.2, kz, pier);
      this._sign(label, col, 8.5, 2, kx, 6.2, kz + (kz < -40 ? 2.7 : -2.7), kz < -40 ? 0 : Math.PI, pier);
      this._colliderBox(kx, kz, 7, 5, 7.6);
    }
    // bianglala kecil di ujung dermaga (berputar di update)
    const wheelMount = new THREE.Group();
    wheelMount.position.set(498, 15.5, -40); wheelMount.rotation.y = Math.PI / 2; pier.add(wheelMount);
    const wheel = new THREE.Group(); wheelMount.add(wheel);
    const rimMat = this._std({ color: 0xd9481c, emissive: 0xffc98a, emissiveIntensity: 0.3, roughness: 0.45 });
    this._glowMats.push(rimMat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(12, 0.42, 6, 28), rimMat);
    wheel.add(rim);
    const spokeParts = [];
    for (let i = 0; i < 6; i++)
      spokeParts.push(part(new THREE.CylinderGeometry(0.16, 0.16, 23.6, 5), 0, 0, 0, { rz: (i * Math.PI) / 6, color: 0xf4f1ea }));
    wheel.add(new THREE.Mesh(mergeParts(spokeParts), this.matWhite));
    this._cabins = [];
    const cabinColors = [0xf0b429, 0xf4ecd8, 0xd9481c, 0x14707e];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const cab = this._box(2.6, 2.6, 2.6, this._std({ color: cabinColors[i % 4], emissive: cabinColors[i % 4], emissiveIntensity: 0.25 }),
        Math.cos(a) * 12, Math.sin(a) * 12, 0, wheel);
      this._cabins.push(cab);
    }
    const legL = this._box(0.8, 15, 0.8, this.matLampPole, 498, 9.5, -45.5, pier); legL.rotation.x = -0.36;
    const legR = this._box(0.8, 15, 0.8, this.matLampPole, 498, 9.5, -34.5, pier); legR.rotation.x = 0.36;
    this._addCollider({ x: 498, z: -40, r: 3.2, yTop: 16 });
    this._ferris = wheel;
  }

  _buildLighthouse(parent) {
    const lh = new THREE.Group(); lh.position.set(424, 0, 318); parent.add(lh);
    const stripeParts = [];
    for (let i = 0; i < 5; i++)
      stripeParts.push(part(new THREE.CylinderGeometry(3.4 - i * 0.28, 3.7 - i * 0.28, 5.4, 14),
        0, 3 + i * 5.4, 0, { color: i % 2 ? 0xd9481c : 0xf4ecd8 }));
    const tower = new THREE.Mesh(mergeParts(stripeParts), this._std({ vertexColors: true }));
    tower.castShadow = true; lh.add(tower);
    this._box(5.4, 3.4, 5.4, this.matGlass, 0, 31.6, 0, lh);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(4.4, 3.6, 12), this._std({ color: 0x0d2b33 }));
    cap.position.y = 35.2; lh.add(cap);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff2b8, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(new THREE.ConeGeometry(7, 90, 14, 1, true), beamMat);
    beam.rotation.z = Math.PI / 2; beam.position.x = 45;
    const beamPivot = new THREE.Group(); beamPivot.position.y = 31.6;
    beamPivot.add(beam); lh.add(beamPivot);
    this._lighthouseBeam = beamPivot; this._beamMat = beamMat; this._beamMesh = beam; beam.visible = false;
    this._addCollider({ x: 424, z: 318, r: 4.6, yTop: 34 });
    this._sign('MERCUSUAR', '#f0b429', 14, 2.6, 424, 7, 313.2, Math.PI, parent);
  }

  // ================= Pelabuhan =================
  _buildPort() {
    const port = this._lodGroup(300, 300, 430);
    // dermaga beton menjorok ke timur
    this._box(46, 2.6, 210, this.matConcrete, 452, -0.1, 300, port);
    this._box(1.2, 0.8, 210, this._std({ color: 0xf0b429 }), 474, 1.5, 300, port);
    this._plane(250, 250, this._std({ map: this._tex('concrete', 26, 26) }), 300, 1.08, 300, port);
    // kontainer bertumpuk (instanced, warna per instance)
    const contTex = typeof this.tex.container === 'function'
      ? (() => { try { return this.tex.container('#ffffff'); } catch (e) { return null; } })() : null;
    const contMat = this._std({ map: contTex, roughness: 0.62, metalness: 0.25 });
    const contGeo = new THREE.BoxGeometry(12.2, 2.9, 2.7);
    const stacks = [];
    const contColors = [0xd9481c, 0x14707e, 0x2e7d5b, 0xe8c877, 0x7fb3c8, 0x5e9c8f, 0xf4ecd8]; // kontainer palet pesisir
    for (let row = 0; row < 5; row++) for (let colI = 0; colI < 6; colI++) {
      const x = 196 + colI * 26 + (row % 2) * 6, z = 212 + row * 34;
      if (Math.hypot(x - 276, z - 274) < 34) continue; // area Pay'n'Spray
      const levels = 1 + Math.floor(this.rng() * 3);
      const ry = this.rng() < 0.3 ? Math.PI / 2 : 0;
      for (let lv = 0; lv < levels; lv++)
        stacks.push({ x, z, y: 2.55 + lv * 2.95, ry, c: contColors[Math.floor(this.rng() * contColors.length)] });
      this._colliderBox(x, z, ry ? 3.4 : 12.8, ry ? 12.8 : 3.4, 1 + levels * 2.95);
      if (this.rng() < 0.5) this._barrelSpots.push({ x: x + 9, z: z + 6 });
      if (this.rng() < 0.5) this._crateSpots.push({ x: x - 9, z: z - 5 });
    }
    const contMesh = new THREE.InstancedMesh(contGeo, contMat, stacks.length);
    stacks.forEach((s, i) => {
      _e.set(0, s.ry, 0); _q.setFromEuler(_e);
      _m4.compose(_v.set(s.x, s.y, s.z), _q, _s.set(1, 1, 1));
      contMesh.setMatrixAt(i, _m4);
      contMesh.setColorAt(i, _c.set(s.c));
    });
    contMesh.castShadow = true; contMesh.receiveShadow = true;
    contMesh.instanceMatrix.needsUpdate = true;
    if (contMesh.instanceColor) contMesh.instanceColor.needsUpdate = true;
    port.add(contMesh);
    // gudang besar
    for (const [wx, wz, label] of [[212, 392, 'GUDANG 1'], [330, 392, 'GUDANG AYAM'], [212, 196, 'LOGISTIK KOTA']]) {
      this._facadeBox(64, 15, 40, wx, 8.5, wz, port, 5, 0xffffff, false); // gudang sage
      const roof = new THREE.Mesh(roofGeo(66, 6, 42), this.matRoofPlain);
      roof.position.set(wx, 16, wz); roof.castShadow = true; port.add(roof);
      for (let i = 0; i < 4; i++)
        this._box(10, 9, 0.4, this.matDark, wx - 24 + i * 16, 5.5, wz - 20.2, port);
      this._sign(label, '#f4ecd8', 30, 4, wx, 13.5, wz - 20.6, Math.PI, port);
      this._colliderBox(wx, wz, 64, 40, 23);
    }
    // derek kontainer raksasa di dermaga
    this._cranes = [];
    for (const cz of [228, 300, 372]) {
      const crane = new THREE.Group(); crane.position.set(448, 1.2, cz); port.add(crane); this._lodRegister(crane, 448, cz, 430);
      const craneMat = this._std({ color: 0xf0b429, roughness: 0.55, metalness: 0.4 }); // derek kuning marka
      for (const [lx, lz] of [[-9, -8], [9, -8], [-9, 8], [9, 8]]) {
        this._box(1.6, 34, 1.6, craneMat, lx, 17, lz, crane);
        this._addCollider({ x: 448 + lx, z: cz + lz, r: 1.6, yTop: 36 });
      }
      this._box(21, 2.4, 19, craneMat, 0, 34.5, 0, crane);
      const boom = new THREE.Group(); boom.position.y = 36; crane.add(boom);
      this._box(52, 2, 2.6, craneMat, 16, 1.5, 0, boom);
      this._box(7, 5, 7, this.matGlass, 30, -2.5, 0, boom);
      this._box(0.25, 17, 0.25, this.matDark, 38, -8, 0, boom);
      this._box(12.2, 2.9, 2.7, this._std({ color: 0x7fb3c8, roughness: 0.6 }), 38, -18, 0, boom);
      this._cranes.push(boom);
      this._lampSpots.push({ x: 434, z: cz - 14, ry: Math.PI / 2, y: 1.2 });
    }
    // kapal kargo sandar
    const ship = new THREE.Group(); ship.position.set(512, 0, 300); port.add(ship);
    this._box(26, 9, 150, this._std({ map: this._tex('concrete', 8, 3), color: 0x0d2b33, roughness: 0.55, metalness: 0.35 }), 0, 2.5, 0, ship);
    this._box(27, 2, 152, this._std({ color: 0xd9481c }), 0, 7.6, 0, ship);
    const shipCont = [];
    for (let i = 0; i < 26; i++)
      shipCont.push(boxPart(12.2, 2.9, 2.7, (i % 2 ? 6.4 : -6.4), 10 + Math.floor(i / 10) * 3,
        -58 + (i % 10) * 12.5, { ry: Math.PI / 2, color: contColors[i % contColors.length] }));
    ship.add(new THREE.Mesh(mergeParts(shipCont), this._std({ vertexColors: true, roughness: 0.62 })));
    this._facadeBox(20, 17, 16, 0, 15, 62, ship, 0, 0xffffff);
    this._box(21, 3, 17, this.matGlass, 0, 22, 62, ship);
    this._addCollider({ minX: 498, maxX: 526, minZ: 224, maxZ: 376, yTop: 24 });
    this._districtArch(port, 240, 196, 'PELABUHAN', '#f4ecd8', 0);
    for (let i = 0; i < 10; i++) {
      this._barrelSpots.push({ x: 410 + this.rng() * 30, z: 210 + this.rng() * 180 });
      this._crateSpots.push({ x: 380 + this.rng() * 40, z: 205 + this.rng() * 190 });
    }
  }

  // ================= Bandara =================
  _buildAirport() {
    const air = this._lodGroup(-260, 300, 450);
    // landasan z=330, x -420..-60
    const rwMat = this._std({ map: this._tex('runway', 1, 22) || this._tex('asphalt', 1, 22) });
    this._plane(372, 38, rwMat, -240, 1.1, 330, air, 0, true);
    this._plane(372, 16, this.matAsphaltH, -240, 1.09, 292, air, 0, true); // taxiway
    this._plane(120, 70, this.matConcrete, -110, 1.09, 252, air); // apron
    // marka landasan: garis tengah + threshold
    const markParts = [];
    for (let x = -414; x <= -66; x += 18)
      markParts.push(boxPart(9, 0.06, 0.9, x, 1.16, 330, { color: 0xffffff }));
    for (const tx of [-418, -62]) for (let k = -3; k <= 3; k++)
      markParts.push(boxPart(14, 0.06, 1.6, tx, 1.16, 330 + k * 4.6, { color: 0xffffff }));
    for (let x = -420; x <= -60; x += 30) {
      markParts.push(boxPart(2.2, 0.06, 0.8, x, 1.16, 312.5, { color: 0xf0b429 }));
      markParts.push(boxPart(2.2, 0.06, 0.8, x, 1.16, 347.5, { color: 0xf0b429 }));
    }
    air.add(new THREE.Mesh(mergeParts(markParts), this._std({ vertexColors: true, roughness: 0.7 })));
    // lampu tepi landasan (emissive malam)
    const edgeMat = this._std({ color: 0xffd9a0, emissive: 0xffb35c, emissiveIntensity: 0.8 }); // lampu tepi landasan amber
    this._glowMats.push(edgeMat);
    const edgeParts = [];
    for (let x = -420; x <= -60; x += 24) for (const ez of [310, 350])
      edgeParts.push(part(new THREE.SphereGeometry(0.5, 7, 6), x, 1.7, ez, { color: 0xffffff }));
    air.add(new THREE.Mesh(mergeParts(edgeParts), edgeMat));
    // hanggar setengah silinder
    for (const hx of [-380, -300, -220]) {
      const hangar = new THREE.Mesh(
        new THREE.CylinderGeometry(19, 19, 52, 14, 1, true, 0, Math.PI),
        this._std({ map: this._tex('concrete', 10, 3), color: 0x9fc4cc, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide }));
      hangar.rotation.z = Math.PI / 2; hangar.rotation.y = Math.PI / 2;
      hangar.position.set(hx, 1, 232); hangar.castShadow = true; air.add(hangar);
      this._box(38, 13, 0.6, this.matDark, hx, 7.5, 258.2, air);
      this._sign('HANGAR', '#f0b429', 18, 3, hx, 15.5, 258.8, 0, air);
      this._colliderBox(hx, 232, 40, 52, 21);
      this._crateSpots.push({ x: hx + 24, z: 262 }, { x: hx - 24, z: 262 });
      this._barrelSpots.push({ x: hx + 27, z: 252 });
    }
    // terminal + menara kontrol
    this._facadeBox(84, 14, 34, -120, 8, 196, air, 1, 0xffffff); // terminal biru pudar
    this._box(80, 5.5, 1.2, this.matGlass, -120, 5.6, 213.4, air); // kaca terminal lantai dasar
    this._sign('BANDARA AYAM', '#f4ecd8', 52, 5.4, -120, 13, 213.6, 0, air);
    this._colliderBox(-120, 196, 84, 34, 18);
    this._doorPad(-120, 222, 0xf0b429);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 6, 34, 10), this._std({ map: this._tex('concrete', 4, 6) }));
    tower.position.set(-196, 18, 206); tower.castShadow = true; air.add(tower);
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(7.4, 5.6, 5.4, 12), this.matGlass);
    cab.position.set(-196, 37.5, 206); air.add(cab);
    this._box(11, 1.2, 11, this.matDark, -196, 40.8, 206, air);
    this._radar = this._box(7.5, 0.5, 1.1, this.matWhite, -196, 41.9, 206, air);
    this._addCollider({ x: -196, z: 206, r: 6.4, yTop: 42 });
    // pesawat parkir prosedural
    const plane = new THREE.Group(); plane.position.set(-96, 0, 262); plane.rotation.y = 0.5; air.add(plane);
    const fus = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.2, 34, 14), this.matWhite);
    fus.rotation.x = Math.PI / 2; fus.position.y = 4.6; fus.castShadow = true; plane.add(fus);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(2.6, 14, 10), this.matWhite);
    nose.scale.set(1, 1, 1.5); nose.position.set(0, 4.6, 17.5); plane.add(nose);
    this._box(30, 0.5, 5.4, this._std({ color: 0xd9481c }), 0, 4.2, 1, plane);
    this._box(11, 0.45, 3.4, this._std({ color: 0xd9481c }), 0, 7.4, -16, plane);
    this._box(0.5, 6.4, 4.6, this._std({ color: 0xd9481c }), 0, 9.2, -16, plane);
    for (const ex of [-8.5, 8.5]) {
      const eng = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 4.4, 10), this.matDark);
      eng.rotation.x = Math.PI / 2; eng.position.set(ex, 2.9, 2.4); plane.add(eng);
    }
    this._sign('AYAM AIR', '#d9481c', 15, 2.2, 2.75, 6.2, 6, Math.PI / 2, plane);
    this._addCollider({ x: -96, z: 262, r: 13, yTop: 13 });
    // windsock
    this._box(0.35, 8, 0.35, this.matLampPole, -170, 5, 306, air);
    const sock = new THREE.Mesh(new THREE.ConeGeometry(1.05, 4.6, 9),
      this._std({ color: 0xd9481c, emissive: 0x662200, emissiveIntensity: 0.4 }));
    sock.rotation.z = Math.PI / 2; sock.position.set(2.4, 0, 0);
    this._windsock = new THREE.Group(); this._windsock.position.set(-170, 8.8, 306);
    this._windsock.add(sock); air.add(this._windsock);
    this._districtArch(air, -240, 196, 'BANDARA', '#f4ecd8', 0);
    for (let x = -400; x <= -80; x += 80) this._lampSpots.push({ x, z: 284, ry: 0, y: 1 });
    for (let i = 0; i < 8; i++) {
      this._crateSpots.push({ x: -160 + this.rng() * 90, z: 228 + this.rng() * 30 });
      this._barrelSpots.push({ x: -150 + this.rng() * 80, z: 276 + this.rng() * 12 });
    }
  }

  // ================= Perumahan Elit: vila + kolam =================
  _buildStarfish() {
    const star = this._lodGroup(640, -80, 470);
    const villaVariants = [0, 5, 2, 3, 0, 4];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.39;
      const x = 640 + Math.cos(a) * 76, z = -80 + Math.sin(a) * 76;
      const ry = Math.atan2(640 - x, -80 - z); // hadap tengah pulau
      const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = ry; star.add(grp); this._lodRegister(grp, x, z, 400);
      const vv = villaVariants[i % villaVariants.length];
      this._facadeBox(24, 9, 19, 0, 5.5, 0, grp, vv, 0xffffff, false);
      this._facadeBox(15, 6.5, 14, -3, 13.2, -1, grp, vv, 0xfdf3e0, false);
      const roof = new THREE.Mesh(roofGeo(26, 4.6, 21), this.matRoofPlain);
      roof.position.y = 10; roof.castShadow = true; grp.add(roof);
      const roof2 = new THREE.Mesh(roofGeo(17, 3.6, 16), this.matRoofPlain);
      roof2.position.set(-3, 16.5, -1); grp.add(roof2);
      const villaWin = [];
      for (let wI = 0; wI < 4; wI++)
        villaWin.push(boxPart(3.6, 3.2, 0.3, -8.4 + wI * 5.6, 5.6, 9.65));
      grp.add(new THREE.Mesh(mergeParts(villaWin), this.matGlass));
      this._box(4.6, 0.7, 7, this.matWhite, 0, 8.6, 12.4, grp); // teras
      for (const px of [-2, 2]) this._box(0.45, 7.6, 0.45, this.matWhite, px, 4.8, 15.4, grp);
      // kolam renang + dek
      this._plane(17, 10, this.matConcrete, 1, 1.12, 24, grp);
      this._plane(14.5, 7.6, this.matPool, 1, 1.3, 24, grp);
      this._box(1, 0.5, 4.4, this.matWhite, 1, 2.6, 19.4, grp); // papan loncat
      // pagar tanaman + gerbang
      this._box(27, 1.7, 1.1, this._std({ color: 0x2e7d5b, roughness: 1 }), 0, 1.85, 31, grp);
      this._box(1.1, 1.7, 40, this._std({ color: 0x2e7d5b, roughness: 1 }), -13.5, 1.85, 11, grp);
      this._box(1.1, 1.7, 40, this._std({ color: 0x2e7d5b, roughness: 1 }), 13.5, 1.85, 11, grp);
      this._colliderBox(x, z, 25, 25, 18);
      const px = x + Math.sin(ry) * 20, pz = z + Math.cos(ry) * 20;
      this._palmSpots.push({ x: x + 15, z: z + 12 }, { x: x - 15, z: z - 10 }, { x: px + 9, z: pz });
      this._lampSpots.push({ x: px - 8, z: pz, ry: ry + Math.PI / 2, y: 1 });
    }
    // mansion tengah = safehouse Perumahan Elit (640,-80)
    const man = new THREE.Group(); star.add(man);
    this._facadeBox(42, 13, 30, 640, 7.5, -104, man, 0, 0xffffff, false); // mansion krem kertas
    this._facadeBox(26, 9, 22, 640, 18.5, -106, man, 0, 0xfdf3e0, false);
    const mRoof = new THREE.Mesh(roofGeo(44, 6, 32), this.matRoofPlain);
    mRoof.position.set(640, 14, -104); mRoof.castShadow = true; man.add(mRoof);
    const manWin = [];
    for (let wI = 0; wI < 6; wI++)
      manWin.push(boxPart(4.2, 4, 0.3, 624 + wI * 6.4, 7.6, -88.8));
    man.add(new THREE.Mesh(mergeParts(manWin), this.matGlass));
    this._sign('MANSION AYAM', '#f0b429', 30, 4.4, 640, 12.4, -88.6, 0, man);
    this._plane(24, 34, this.matConcrete, 676, 1.12, -104, man);
    this._plane(20, 30, this.matPool, 676, 1.32, -104, man);
    this._box(5, 0.5, 1.2, this.matWhite, 668, 3, -104, man);
    this._colliderBox(640, -104, 42, 30, 24);
    this._doorPad(640, -84, 0xf0b429);
    for (const [px, pz] of [[612, -60], [668, -60], [612, -118], [668, -118], [640, -34], [586, -80], [694, -80]])
      this._palmSpots.push({ x: px, z: pz });
    for (let x = 566; x <= 714; x += 50) {
      this._lampSpots.push({ x, z: -92.5, ry: Math.PI, y: 1 });
      this._lampSpots.push({ x, z: -67.5, ry: 0, y: 1 });
    }
    this._hydrantSpots.push({ x: 600, z: -66 }, { x: 682, z: -94 });
  }

  _finalizeBuildings() {
    // Split merged per kuadran kota: dulu 1 mesh raksasa per varian selalu
    // digambar penuh (termasuk shadow pass) walau kamera di ujung lain kota.
    // Sekarang frustum/shadow culling membuang kuadran di luar pandangan.
    const quad = (part) => (part.x >= 0 ? 1 : 0) + (part.z >= 0 ? 2 : 0);
    for (let v = 0; v < 6; v++) {
      const groups = [[], [], [], []];
      for (const part of this._bParts[v]) groups[quad(part)].push(part);
      for (const grp of groups) {
        if (!grp.length) continue;
        const mesh = new THREE.Mesh(mergeParts(grp), this._buildingMats[v]);
        mesh.castShadow = true; mesh.receiveShadow = true;
        this.root.add(mesh);
      }
    }
    this._bParts = [[], [], [], [], [], []];
    if (this._roofParts.length) {
      const groups = [[], [], [], []];
      for (const part of this._roofParts) groups[quad(part)].push(part);
      for (const grp of groups) {
        if (!grp.length) continue;
        const roofs = new THREE.Mesh(mergeParts(grp), this.matRoof);
        roofs.castShadow = false; roofs.receiveShadow = true; // badan gedung sudah mengecor bayangan
        this.root.add(roofs);
      }
      this._roofParts = [];
    }
  }

  // ================= palem bergoyang + pohon (instanced) =================
  _swayMaterial(mat, amount, heightRef) {
    mat.customProgramCacheKey = () => 'sway' + amount;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this._swayUniform || (this._swayUniform = { value: 0 });
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         #ifdef USE_INSTANCING
           float swayPhase = instanceMatrix[3][0] * 0.31 + instanceMatrix[3][2] * 0.23;
         #else
           float swayPhase = 0.0;
         #endif
         float swayAmt = ${amount.toFixed(3)} * clamp(length(position.xz) / ${heightRef.toFixed(2)} + max(position.y, 0.0) / 9.0, 0.0, 1.2);
         transformed.x += sin(uTime * 1.7 + swayPhase) * swayAmt;
         transformed.z += cos(uTime * 1.3 + swayPhase * 1.7) * swayAmt * 0.6;`);
    };
    return mat;
  }

  _buildPalmsAndTrees() {
    const rng = this.rng;
    // buang palem yang jatuh di tengah jalan / air dalam
    const palms = this._palmSpots.filter((p) => {
      if (AVENUES.some((a) => Math.abs(p.x - a) < 12.5) && Math.abs(p.z) < 445) return false;
      if (STREETS.some((s) => Math.abs(p.z - s) < 12.5) && Math.abs(p.x) < 445) return false;
      return this._groundNoRamp(p.x, p.z) > 0.25;
    });
    // batang melengkung: 3 segmen silinder miring makin ke atas
    const trunkParts = [];
    let tx = 0;
    for (let i = 0; i < 3; i++) {
      trunkParts.push(part(new THREE.CylinderGeometry(0.24 - i * 0.045, 0.32 - i * 0.045, 2.9, 6),
        tx, 1.45 + i * 2.75, 0, { rz: -0.09 - i * 0.05, color: 0xffffff }));
      tx += 0.42 + i * 0.16;
    }
    const trunkGeo = mergeParts(trunkParts);
    const trunks = new THREE.InstancedMesh(trunkGeo, this._swayMaterial(this.matTrunk, 0.1, 9), palms.length);
    // mahkota: 8 daun memanjang melengkung turun (geometri kustom merged)
    const frondParts = [];
    for (let i = 0; i < 7; i++) {
      const leaf = new THREE.ConeGeometry(0.55, 4.6, 4);
      leaf.scale(1, 1, 0.16); leaf.translate(0, 2.3, 0);
      frondParts.push(part(leaf, 1.35, 8.35, 0, {
        ry: (i / 7) * Math.PI * 2, rz: 1.15 + (i % 3) * 0.14,
        color: [0xffffff, 0xd8ffd8, 0xb8f0c0][i % 3],
      }));
    }
    for (let i = 0; i < 3; i++) // kelapa
      frondParts.push(part(new THREE.SphereGeometry(0.34, 7, 6),
        1.35 + Math.cos(i * 2.1) * 0.45, 8.05, Math.sin(i * 2.1) * 0.45, { color: 0x8a6a3a }));
    const fronds = new THREE.InstancedMesh(mergeParts(frondParts),
      this._swayMaterial(this.matFrond, 0.34, 3.2), palms.length);
    palms.forEach((p, i) => {
      const s = 0.85 + rng() * 0.5, ry = rng() * Math.PI * 2;
      const gy = Math.max(this._groundNoRamp(p.x, p.z), 0.4);
      _e.set(0, ry, 0); _q.setFromEuler(_e);
      _m4.compose(_v.set(p.x, gy - 0.15, p.z), _q, _s.set(s, s * (0.9 + rng() * 0.35), s));
      trunks.setMatrixAt(i, _m4);
      fronds.setMatrixAt(i, _m4);
      this._addCollider({ x: p.x, z: p.z, r: 0.55, yTop: gy + 8.5 });
    });
    trunks.castShadow = true;
    trunks.instanceMatrix.needsUpdate = true;
    fronds.instanceMatrix.needsUpdate = true;
    this.root.add(trunks, fronds);
    this._palmCount = palms.length;
    // pohon kota/taman
    const trees = this._treeSpots.filter((p) => this._groundNoRamp(p.x, p.z) > 0.5);
    const tTrunk = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.22, 0.36, 3.4, 6), this.matTrunk, Math.max(trees.length, 1));
    const canopyParts = [
      part(new THREE.IcosahedronGeometry(2.5, 0), 0, 5.2, 0, { color: 0xffffff }),
      part(new THREE.IcosahedronGeometry(1.8, 0), 1.5, 4.1, 0.7, { color: 0xd8e8c0 }),
      part(new THREE.IcosahedronGeometry(1.6, 0), -1.5, 4.4, -0.6, { color: 0xc0d8a8 }),
    ];
    const canopies = new THREE.InstancedMesh(mergeParts(canopyParts), this.matCanopy, Math.max(trees.length, 1));
    trees.forEach((p, i) => {
      const s = 0.85 + rng() * 0.55;
      _e.set(0, rng() * Math.PI * 2, 0); _q.setFromEuler(_e);
      _m4.compose(_v.set(p.x, 2.6, p.z), _q, _s.set(s, s, s));
      tTrunk.setMatrixAt(i, _m4);
      _m4.compose(_v.set(p.x, 1, p.z), _q, _s.set(s, s, s));
      canopies.setMatrixAt(i, _m4);
      this._addCollider({ x: p.x, z: p.z, r: 0.5, yTop: 7 });
    });
    tTrunk.count = trees.length; canopies.count = trees.length;
    canopies.castShadow = true;
    tTrunk.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    this.root.add(tTrunk, canopies);
  }

  // ================= lampu jalan (emissive + genangan cahaya, tanpa PointLight) =================
  _buildStreetLights() {
    const spots = this._lampSpots;
    const poleParts = [
      part(new THREE.CylinderGeometry(0.14, 0.2, 7.6, 6), 0, 3.8, 0, { color: 0xffffff }),
      part(new THREE.CylinderGeometry(0.1, 0.1, 2.6, 5), 0, 7.55, 1.2, { rx: Math.PI / 2.25, color: 0xffffff }),
    ];
    const poles = new THREE.InstancedMesh(mergeParts(poleParts), this.matLampPole, spots.length);
    const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.28, 1.5), this.matLampHead, spots.length);
    const poolGeo = new THREE.CircleGeometry(6.2, 12); poolGeo.rotateX(-Math.PI / 2);
    const pools = new THREE.InstancedMesh(poolGeo, this.matLightPool, spots.length);
    spots.forEach((p, i) => {
      const y = p.y ?? 1;
      _e.set(0, p.ry || 0, 0); _q.setFromEuler(_e);
      _m4.compose(_v.set(p.x, y, p.z), _q, _s.set(1, 1, 1));
      poles.setMatrixAt(i, _m4);
      const hx = p.x + Math.sin(p.ry || 0) * 2.3, hz = p.z + Math.cos(p.ry || 0) * 2.3;
      _m4.compose(_v.set(hx, y + 7.75, hz), _q, _s.set(1, 1, 1));
      heads.setMatrixAt(i, _m4);
      _m4.compose(_v.set(hx, y + 0.16, hz), _q, _s.set(1, 1, 1));
      pools.setMatrixAt(i, _m4);
      this._addCollider({ x: p.x, z: p.z, r: 0.38, yTop: y + 7.6 });
    });
    poles.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    pools.instanceMatrix.needsUpdate = true;
    pools.renderOrder = 2;
    pools.visible = false; // genangan cahaya hanya malam, dihidupkan di update
    this._lightPools = pools;
    this.root.add(poles, heads, pools);
  }

  // ================= lampu lalu lintas berganti =================
  _buildTrafficLights() {
    this._traffic = [];
    const poleGeo = new THREE.CylinderGeometry(0.16, 0.22, 6.4, 6);
    const headGeo = new THREE.BoxGeometry(0.85, 2.3, 0.7);
    const dotGeo = new THREE.SphereGeometry(0.3, 9, 7);
    const units = [];
    AVENUES.forEach((ax, i) => STREETS.forEach((sz, j) => {
      // unit NS di sudut timur-laut, unit EW di sudut barat-daya
      units.push({ x: ax + 13.2, z: sz - 13.2, ry: Math.PI, axis: 'ns', off: ((i + j) % 2) * 8 });
      units.push({ x: ax - 13.2, z: sz + 13.2, ry: -Math.PI / 2, axis: 'ew', off: ((i + j) % 2) * 8 });
    }));
    const poles = new THREE.InstancedMesh(poleGeo, this.matLampPole, units.length);
    const heads = new THREE.InstancedMesh(headGeo, this.matDark, units.length);
    const dots = new THREE.InstancedMesh(dotGeo,
      new THREE.MeshBasicMaterial({ toneMapped: false }), units.length * 3);
    units.forEach((u, i) => {
      _e.set(0, u.ry, 0); _q.setFromEuler(_e);
      _m4.compose(_v.set(u.x, 4.2, u.z), _q, _s.set(1, 1, 1));
      poles.setMatrixAt(i, _m4);
      _m4.compose(_v.set(u.x, 7.6, u.z), _q, _s.set(1, 1, 1));
      heads.setMatrixAt(i, _m4);
      const fx = Math.sin(u.ry) * 0.45, fz = Math.cos(u.ry) * 0.45;
      for (let k = 0; k < 3; k++) {
        _m4.compose(_v.set(u.x + fx, 8.35 - k * 0.75, u.z + fz), _q, _s.set(1, 1, 1));
        dots.setMatrixAt(i * 3 + k, _m4);
        dots.setColorAt(i * 3 + k, _c.set(0x222222));
      }
      this._addCollider({ x: u.x, z: u.z, r: 0.42, yTop: 8.8 });
    });
    poles.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    dots.instanceMatrix.needsUpdate = true;
    if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
    this.root.add(poles, heads, dots);
    this._trafficUnits = units;
    this._trafficDots = dots;
  }
  _trafficState(axis, t) {
    // siklus 16 dtk: NS hijau -> kuning -> EW hijau -> kuning -> merah semua
    const c = ((t % 16) + 16) % 16;
    if (axis === 'ns') return c < 6 ? 'green' : c < 7.5 ? 'yellow' : 'red';
    return c >= 7.5 && c < 13.5 ? 'green' : c >= 13.5 && c < 15 ? 'yellow' : 'red';
  }
  _updateTraffic() {
    const phase = Math.floor(this.time * 2);
    if (phase === this._trafficPhase) return;
    this._trafficPhase = phase;
    const ON = TRAFFIC_ON, OFF = TRAFFIC_OFF, idx = TRAFFIC_IDX;
    this._trafficUnits.forEach((u, i) => {
      const st = idx[this._trafficState(u.axis, this.time + u.off)];
      for (let k = 0; k < 3; k++)
        this._trafficDots.setColorAt(i * 3 + k, _c.set(k === st ? ON[k] : OFF[k]));
    });
    if (this._trafficDots.instanceColor) this._trafficDots.instanceColor.needsUpdate = true;
  }

  // ================= properti destructible =================
  _buildProps() {
    const mk = (spots, geo, mat, type, health, yBase, colors) => {
      if (!spots.length) return;
      const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
      mesh.castShadow = false; // properti kecil: hemat shadow pass
      spots.forEach((p, i) => {
        const gy = Math.max(this._groundNoRamp(p.x, p.z), 0.6);
        const ry = this.rng() * Math.PI * 2;
        _e.set(0, ry, 0); _q.setFromEuler(_e);
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(p.x, gy + yBase, p.z), _q.clone(), new THREE.Vector3(1, 1, 1));
        mesh.setMatrixAt(i, m);
        if (colors) mesh.setColorAt(i, _c.set(colors[i % colors.length]));
        this.destructibles.push({
          x: p.x, z: p.z, r: type === 'crate' ? 1.1 : 0.7, type,
          health, maxHealth: health, alive: true, mesh, index: i, matrix: m, respawnT: 0,
        });
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.root.add(mesh);
    };
    // hidran merah: badan + tutup + mulut samping
    const hydrantGeo = mergeParts([
      part(new THREE.CylinderGeometry(0.34, 0.42, 1.05, 9), 0, 0.52, 0, { color: 0xffffff }),
      part(new THREE.SphereGeometry(0.34, 9, 7), 0, 1.08, 0, { color: 0xf0b429 }),
      part(new THREE.CylinderGeometry(0.16, 0.16, 0.85, 7), 0, 0.72, 0, { rz: Math.PI / 2, color: 0xf4ecd8 }),
      part(new THREE.CylinderGeometry(0.5, 0.55, 0.22, 9), 0, 0.11, 0, { color: 0x0d2b33 }),
    ]);
    mk(this._hydrantSpots, hydrantGeo,
      this._std({ color: 0xd9481c, roughness: 0.45, metalness: 0.3, vertexColors: true }),
      'hydrant', 30, 0);
    // peti kayu
    const crateGeo = mergeParts([
      boxPart(1.7, 1.7, 1.7, 0, 0.85, 0, { color: 0xffffff }),
      boxPart(1.82, 0.28, 1.82, 0, 1.55, 0, { color: 0x0d2b33 }),
      boxPart(1.82, 0.28, 1.82, 0, 0.18, 0, { color: 0x0d2b33 }),
    ]);
    mk(this._crateSpots, crateGeo,
      this._std({ color: 0xa87a52, roughness: 0.95, vertexColors: true }), 'crate', 40, 0);
    // tong peledak
    const barrelGeo = mergeParts([
      part(new THREE.CylinderGeometry(0.62, 0.62, 1.75, 12), 0, 0.88, 0, { color: 0xffffff }),
      part(new THREE.CylinderGeometry(0.66, 0.66, 0.22, 12), 0, 1.3, 0, { color: 0x0d2b33 }),
      part(new THREE.CylinderGeometry(0.66, 0.66, 0.22, 12), 0, 0.45, 0, { color: 0x0d2b33 }),
    ]);
    mk(this._barrelSpots, barrelGeo,
      this._std({ roughness: 0.5, metalness: 0.35, vertexColors: true }),
      'barrel', 25, 0, [0xd9481c, 0xf0b429, 0x14707e, 0x2e7d5b]);
  }

  // Rusak/hancurkan properti di radius; hidran menyembur, tong meledak berantai
  damagePropAt(x, z, radius = 3, damage = 100) {
    let destroyed = 0;
    for (const p of this.destructibles) {
      if (!p.alive) continue;
      if (Math.hypot(p.x - x, p.z - z) > radius + p.r) continue;
      p.health -= damage;
      if (p.health > 0) continue;
      p.alive = false; p.respawnT = 90; destroyed++;
      _m4.makeScale(0, 0, 0); _m4.setPosition(p.x, -50, p.z);
      p.mesh.setMatrixAt(p.index, _m4);
      p.mesh.instanceMatrix.needsUpdate = true;
      if (p.type === 'hydrant') {
        this._sprays.push({ x: p.x, z: p.z, t: 22, acc: 0 });
        for (let i = 0; i < 26; i++)
          this._spawnParticle(p.x, 1.6, p.z,
            (this.rng() - 0.5) * 3.4, 7.5 + this.rng() * 4.5, (this.rng() - 0.5) * 3.4, 1.5);
      } else if (p.type === 'barrel') {
        for (let i = 0; i < 20; i++)
          this._spawnParticle(p.x, 1.8, p.z,
            (this.rng() - 0.5) * 7, 3 + this.rng() * 6, (this.rng() - 0.5) * 7, 0.9);
        if (bus && bus.emit) bus.emit('explosion', { x: p.x, y: 1.6, z: p.z, radius: 7.5, damage: 70 });
      } else {
        for (let i = 0; i < 12; i++)
          this._spawnParticle(p.x, 1.2, p.z,
            (this.rng() - 0.5) * 5, 2.5 + this.rng() * 4, (this.rng() - 0.5) * 5, 0.8);
      }
    }
    return destroyed;
  }

  // ================= stunt ramps =================
  _buildRamps() {
    const jumps = Array.isArray(STUNT_JUMPS) ? STUNT_JUMPS : [];
    const rampMat = this._std({ color: 0xf0b429, roughness: 0.65 });
    const stripeMat = this._std({ color: 0x0d2b33, roughness: 0.6 });
    const edgeMat = this._std({ color: 0xd9481c, emissive: 0xffc98a, emissiveIntensity: 0.35 });
    this._glowMats.push(edgeMat);
    const geo = wedgeGeo(7.5, 15, 4.2);
    for (const j of jumps) {
      const base = Math.max(this._groundNoRamp(j.x, j.z), 0.8);
      const grp = new THREE.Group();
      grp.position.set(j.x, base, j.z); grp.rotation.y = j.heading || 0;
      const mesh = new THREE.Mesh(geo, rampMat);
      mesh.castShadow = true; mesh.receiveShadow = true; grp.add(mesh);
      for (let i = 0; i < 3; i++) { // garis hitam di muka ramp
        const t = 0.28 + i * 0.26;
        const stripe = this._box(7.6, 0.14, 1.5, stripeMat, 0, t * 4.2 + 0.06, -7.5 + t * 15, grp);
        stripe.rotation.x = -Math.atan2(4.2, 15);
      }
      this._box(0.4, 0.4, 15.4, edgeMat, -3.85, 2.1, 0, grp).rotation.x = -Math.atan2(4.2, 15);
      this._box(0.4, 0.4, 15.4, edgeMat, 3.85, 2.1, 0, grp).rotation.x = -Math.atan2(4.2, 15);
      this._sign('STUNT!', '#d9481c', 8, 2.2, 0, 6.4, 8.2, Math.PI, grp);
      this._box(0.35, 4.6, 0.35, this.matLampPole, -3.4, 2.3, 8.2, grp);
      this._box(0.35, 4.6, 0.35, this.matLampPole, 3.4, 2.3, 8.2, grp);
      this.root.add(grp);
      this.ramps.push({ x: j.x, z: j.z, heading: j.heading || 0, base, len: 15, width: 7.5, h: 4.2 });
    }
  }

  // ================= titik parkir kendaraan =================
  _buildParkedSpots() {
    const types = ['muscle', 'suv', 'taxi', 'hypercar', 'moto', 'muscle', 'suv', 'taxi'];
    const spots = [];
    const add = (x, z, heading, type) => spots.push({ x, z, heading, type });
    AVENUES.forEach((ax, i) => {
      add(ax + 8, -300 + i * 42, Math.PI, types[i % types.length]);
      add(ax - 8, 268 - i * 38, 0, types[(i + 3) % types.length]);
    });
    add(368, -196, Math.PI, 'hypercar');       // Pantai Timur
    add(368, 60, Math.PI, 'moto');
    add(132, -252, 0, 'police');               // depan kantor polisi
    add(132, -228, 0, 'police');
    add(14, -282, Math.PI, 'taxi');            // depan rumah sakit
    add(252, -70, Math.PI / 2, 'hypercar');    // klub musik
    add(-222, -258, 0, 'muscle');              // dealer
    add(-222, -286, 0, 'hypercar');
    add(-68, 236, Math.PI / 2, 'heli');        // apron bandara
    add(490, 206, 0, 'boat');                  // dermaga pelabuhan
    add(498, -12, Math.PI / 2, 'boat');        // dekat pier
    add(640, -58, 0, 'hypercar');              // mansion Perumahan Elit
    add(598, -66, Math.PI / 2, 'suv');
    this.parkedSpots = spots;
  }

  // ================= query dunia =================
  _groundNoRamp(x, z) {
    // helipad atap Ayam Tower
    if (Math.abs(x + 155) < 17 && Math.abs(z + 300) < 17) return 62.12;
    // dek dermaga pier + platform bianglala
    if (Math.hypot(x - 498, z + 40) < 17) return 2.6;
    if (x > 388 && x < 510 && Math.abs(z + 40) < 7) {
      if (x < 408) return 1 + ((x - 388) / 20) * 1.6;
      return 2.6;
    }
    // jembatan Perumahan Elit (dek y=2, ramp di ujung)
    if (x > 436 && x < 570 && Math.abs(z + 80) < 12) {
      if (x < 458) return 1 + ((x - 436) / 22);
      if (x > 546) return 2 - ((x - 546) / 24);
      return 2;
    }
    // dermaga pelabuhan
    if (x >= 428 && x <= 476 && z >= 194 && z <= 406) return 1.2;
    // Perumahan Elit
    const dStar = Math.hypot(x - 640, z + 80);
    if (dStar < 118) {
      if (dStar <= 108) return 1;
      return 1 - ((dStar - 108) / 10) * 2.6;
    }
    // pulau utama + pantai timur menurun
    if (Math.abs(x) <= 442 && Math.abs(z) <= 442) {
      if (x > 392) return 1 - ((x - 392) / 70) * 2.6;
      return 1;
    }
    if (x > 392 && x < 470 && Math.abs(z) <= 442) return 1 - ((x - 392) / 70) * 2.6;
    return -2.4; // dasar laut
  }

  groundHeight(x, z) {
    let g = this._groundNoRamp(x, z);
    for (const r of this.ramps) {
      const dx = x - r.x, dz = z - r.z;
      if (Math.abs(dx) > 13 || Math.abs(dz) > 13) continue;
      const fx = Math.sin(r.heading), fz = Math.cos(r.heading);
      const along = dx * fx + dz * fz;
      const across = dx * fz - dz * fx;
      if (along >= -r.len / 2 && along <= r.len / 2 && Math.abs(across) <= r.width / 2) {
        const h = r.base + ((along + r.len / 2) / r.len) * r.h;
        if (h > g) g = h;
      }
    }
    return g;
  }

  isWater(x, z) {
    return this._groundNoRamp(x, z) < 0.3;
  }

  districtAt(x, z) {
    if (Math.hypot(x - 640, z + 80) < 150) return 'Perumahan Elit';
    if (x > 180 && z > 180) return 'Pelabuhan';
    if (x < -180 && z > 180) return 'Bandara Ayam';
    if (x >= 300) return 'Pantai Timur';
    if (z < -120) return 'Downtown';
    if (x < -180) return 'Kota Barat';
    if (z > 180) return 'Kota Selatan';
    return 'Kota Tengah';
  }

  randomSidewalkPoint() {
    for (let tries = 0; tries < 24; tries++) {
      let x, z, heading;
      if (this.rng() < 0.55) {
        const ax = AVENUES[Math.floor(this.rng() * AVENUES.length)];
        const side = this.rng() < 0.5 ? -1 : 1;
        x = ax + side * 13.2; z = -420 + this.rng() * 840;
        heading = side > 0 ? Math.PI : 0;
      } else {
        const sz = STREETS[Math.floor(this.rng() * STREETS.length)];
        const side = this.rng() < 0.5 ? -1 : 1;
        z = sz + side * 13.2; x = -420 + this.rng() * 840;
        heading = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      if (this.isWater(x, z)) continue;
      if (x < -180 && z > 180) continue;              // jangan di bandara
      if (x > 180 && z > 180 && this.rng() < 0.7) continue; // pelabuhan sepi pejalan
      return { x, z, heading };
    }
    return { x: 13.2, z: -60, heading: Math.PI };
  }

  roadPointNear(x, z) {
    // titik tengah jalan terdekat + heading arah lalu lintas lajur itu
    let bestAx = AVENUES[0], bestDx = Infinity;
    for (const ax of AVENUES) { const d = Math.abs(x - ax); if (d < bestDx) { bestDx = d; bestAx = ax; } }
    let bestSz = STREETS[0], bestDz = Infinity;
    for (const sz of STREETS) { const d = Math.abs(z - sz); if (d < bestDz) { bestDz = d; bestSz = sz; } }
    // jalan konektor jembatan z=-80 ikut dipertimbangkan di sisi timur
    if (x > 120 && Math.abs(z + 80) < Math.min(bestDx, bestDz))
      return { x: clamp(x, 130, 720), z: -80 + (z >= -80 ? 5 : -5), heading: z >= -80 ? Math.PI / 2 : -Math.PI / 2 };
    if (bestDx <= bestDz) {
      const lane = x >= bestAx ? 5 : -5;
      return { x: bestAx + lane, z: clamp(z, -428, 428), heading: lane > 0 ? Math.PI : 0 };
    }
    const lane = z >= bestSz ? 5 : -5;
    return { x: clamp(x, -428, 428), z: bestSz + lane, heading: lane > 0 ? Math.PI / 2 : -Math.PI / 2 };
  }

  // Dorong posisi keluar collider (AABB + lingkaran), mutasi & return pos
  resolveCollisions(pos, radius = 0.8) {
    const cell = 48;
    for (let pass = 0; pass < 3; pass++) {
      const stamp = ++this._qStamp;
      const cx0 = Math.floor((pos.x - radius - 2) / cell), cx1 = Math.floor((pos.x + radius + 2) / cell);
      const cz0 = Math.floor((pos.z - radius - 2) / cell), cz1 = Math.floor((pos.z + radius + 2) / cell);
      for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) {
        const arr = this._grid.get(cx + ',' + cz);
        if (!arr) continue;
        for (const c of arr) {
          if (c._stamp === stamp) continue;
          c._stamp = stamp;
          if (pos.y !== undefined && c.yTop !== undefined && pos.y > c.yTop + 0.4) continue;
          if (c.minX !== undefined) {
            const nx = clamp(pos.x, c.minX, c.maxX), nz = clamp(pos.z, c.minZ, c.maxZ);
            let dx = pos.x - nx, dz = pos.z - nz;
            const d2 = dx * dx + dz * dz;
            if (d2 > radius * radius) continue;
            if (d2 > 1e-8) {
              const d = Math.sqrt(d2);
              pos.x = nx + (dx / d) * radius;
              pos.z = nz + (dz / d) * radius;
            } else {
              // pusat di dalam AABB: dorong keluar lewat sisi terdekat
              const left = pos.x - c.minX, right = c.maxX - pos.x;
              const top = pos.z - c.minZ, bottom = c.maxZ - pos.z;
              const m = Math.min(left, right, top, bottom);
              if (m === left) pos.x = c.minX - radius;
              else if (m === right) pos.x = c.maxX + radius;
              else if (m === top) pos.z = c.minZ - radius;
              else pos.z = c.maxZ + radius;
            }
          } else {
            let dx = pos.x - c.x, dz = pos.z - c.z;
            const rr = radius + c.r, d2 = dx * dx + dz * dz;
            if (d2 >= rr * rr) continue;
            if (d2 < 1e-8) { dx = 1; dz = 0; }
            const d = Math.sqrt(dx * dx + dz * dz) || 1;
            pos.x = c.x + (dx / d) * rr;
            pos.z = c.z + (dz / d) * rr;
          }
        }
      }
    }
    pos.x = clamp(pos.x, -900, 900);
    pos.z = clamp(pos.z, -900, 900);
    return pos;
  }

  // ================= update per frame =================
  _nightFactor(hour) {
    if (hour === undefined || hour === null) return this.night;
    const h = ((hour % 24) + 24) % 24;
    if (h >= 19.2 || h < 4.8) return 1;
    if (h >= 17.4 && h < 19.2) return (h - 17.4) / 1.8;
    if (h >= 4.8 && h < 6.6) return 1 - (h - 4.8) / 1.8;
    return 0;
  }

  update(dt, playerPos, hour) {
    this.time += dt;
    const night = this._nightFactor(hour);
    this.night = night;
    if (this._swayUniform) this._swayUniform.value = this.time;
    // Material malam hanya diperbarui saat faktor malam berubah nyata
    // (dulu loop semua material + salin warna tiap frame).
    if (this._lastNight === undefined || Math.abs(night - this._lastNight) > 0.004) {
      this._lastNight = night;
      const winGlow = 0.06 + night * 1.25; // jendela kuning hangat
      for (const m of this._buildingMats) m.emissiveIntensity = winGlow;
      for (const m of this._glowMats) if (m) m.emissiveIntensity = 0.25 + night * 1.1;
      this.matLampHead.emissiveIntensity = 0.12 + night * 2.2;
      this.matLightPool.opacity = night * 0.22;
      const signBoost = 0.88 + night * 0.4; // papan cat, bukan neon menyala
      for (const n of this._neonMats) n.mat.color.copy(n.base).multiplyScalar(signBoost);
      if (this._beamMat) this._beamMat.opacity = night * 0.14;
      if (this._lightPools) this._lightPools.visible = night > 0.02;
      if (this._beamMesh) this._beamMesh.visible = night > 0.02;
    }
    // animasi landmark
    if (this._ferris) {
      this._ferris.rotation.z += dt * 0.16;
      for (const cab of this._cabins) cab.rotation.z = -this._ferris.rotation.z;
    }
    if (this._lighthouseBeam) this._lighthouseBeam.rotation.y = this.time * 0.55;
    if (this._windsock) this._windsock.rotation.y = Math.sin(this.time * 0.4) * 0.7 + 0.6;
    if (this._radar) this._radar.rotation.y = this.time * 1.4;
    if (this._cranes) this._cranes.forEach((c, i) => { c.rotation.y = Math.sin(this.time * 0.07 + i * 2.1) * 0.35; });
    this._updateTraffic();
    // semburan hidran
    for (let i = this._sprays.length - 1; i >= 0; i--) {
      const s = this._sprays[i];
      s.t -= dt; s.acc += dt * 90;
      while (s.acc >= 1) {
        s.acc -= 1;
        this._spawnParticle(s.x + (this.rng() - 0.5) * 0.5, 1.7, s.z + (this.rng() - 0.5) * 0.5,
          (this.rng() - 0.5) * 2.6, 8.5 + this.rng() * 3.5, (this.rng() - 0.5) * 2.6, 1.6);
      }
      if (s.t <= 0) this._sprays.splice(i, 1);
    }
    // air mancur taman (hanya kalau pemain dekat)
    if (this._fountain && playerPos &&
        Math.hypot(playerPos.x - this._fountain.x, playerPos.z - this._fountain.z) < 170) {
      for (let i = 0; i < 2; i++) {
        const a = this.rng() * Math.PI * 2, sp = 1.6 + this.rng() * 1.6;
        this._spawnParticle(this._fountain.x, 5.9, this._fountain.z,
          Math.cos(a) * sp, 3.6 + this.rng() * 1.6, Math.sin(a) * sp, 1.7);
      }
    }
    this._updateParticles(dt);
    // respawn properti hancur
    for (const p of this.destructibles) {
      if (p.alive) continue;
      p.respawnT -= dt;
      if (p.respawnT <= 0) {
        p.alive = true; p.health = p.maxHealth;
        p.mesh.setMatrixAt(p.index, p.matrix);
        p.mesh.instanceMatrix.needsUpdate = true;
      }
    }
    // LOD: sembunyikan grup detail jauh (cek 4x/detik, bukan tiap frame).
    // Gedung merged per kuadran selalu tampil untuk skyline.
    this._lodTimer = (this._lodTimer || 0) - dt;
    if (playerPos && this._lodTimer <= 0) {
      this._lodTimer = 0.25;
      for (const l of this._lod) {
        const d2 = (playerPos.x - l.x) ** 2 + (playerPos.z - l.z) ** 2;
        l.obj.visible = d2 < l.dist * l.dist;
      }
    }
  }
}
