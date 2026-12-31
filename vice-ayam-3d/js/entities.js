// VICE AYAM 3D — entities.js
// Pemain artikulasi, pedestrian, traffic AI, dan polisi wanted 1-5 bintang.
// Konvensi heading kontrak: forward = (sin(h), 0, cos(h)), model menghadap +Z lokal.
import * as THREE from 'three';
import { CONFIG, state, bus, clamp, lerp, rand, dist2D, angleLerp, formatMoney } from './config.js';

// ---------- konstanta dunia (sesuai kontrak) ----------
const GRID = [-360, -240, -120, 0, 120, 240, 360]; // avenue x & jalan z
const LANE = 5.5;        // offset lajur kanan dari garis tengah jalan
const SIDEWALK = 13.4;   // offset trotoar dari garis tengah jalan
const PED_COUNT = 20;
const TRAFFIC_COUNT = 10;
const TRAFFIC_TYPES = ['muscle', 'suv', 'taxi', 'muscle', 'suv', 'hypercar', 'taxi', 'muscle'];
const PASTEL = [0xd9481c, 0x14707e, 0xf0b429, 0xf4ecd8, 0x2e7d5b, 0x7fb3c8, 0xe08a6d, 0x5e9c8f, 0x9db38a, 0xe8c877];
const SKIN = [0xf2c49b, 0xd99e6a, 0xa96b42, 0x7a4a2b, 0xffdbb8];
const HAIR = [0x1c1410, 0x3a2415, 0x6b4423, 0xc9a24d, 0x222226, 0x8a8a92];
const SHIRT = [0xd9481c, 0x14707e, 0xf0b429, 0xf4ecd8, 0x2e7d5b, 0x7fb3c8, 0xe08a6d, 0x5e9c8f, 0x9db38a, 0x0d2b33];
const PANTS = [0x0d2b33, 0xf4ecd8, 0x173f4a, 0x9db38a, 0x5e9c8f, 0xe8c877, 0x33393f];

// Outfit pemain: bawaan jaket merah karang + celana tinta + sepatu krem,
// terbaca jelas dari kamera belakang. Pilihan lain tetap dalam palet kota.
const OUTFITS = [
  { shirt: 0xd9481c, pants: 0x0d2b33, shoes: 0xf4ecd8, hair: 0x1c1410, hat: 0, glasses: false },
  { shirt: 0x14707e, pants: 0xf4ecd8, shoes: 0xd9481c, hair: 0x3a2415, hat: 0xf0b429, glasses: false },
  { shirt: 0x0d2b33, pants: 0x173f4a, shoes: 0xf4ecd8, hair: 0x111114, hat: 0x0d2b33, glasses: true },
  { shirt: 0xf0b429, pants: 0x2e7d5b, shoes: 0xf4ecd8, hair: 0xc9a24d, hat: 0xf4ecd8, glasses: false },
  { shirt: 0x7fb3c8, pants: 0x0d2b33, shoes: 0xf4ecd8, hair: 0x1c1410, hat: 0, glasses: true },
  { shirt: 0xf4ecd8, pants: 0x5e9c8f, shoes: 0xd9481c, hair: 0x1c1410, hat: 0xe8c877, glasses: false },
];

// ---------- util sudut & vektor ----------
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const angleTo = (from, to) => wrapAngle(to - from); // selisih terpendek from->to
const fwdX = (h) => Math.sin(h), fwdZ = (h) => Math.cos(h);
const rightX = (h) => -Math.cos(h), rightZ = (h) => Math.sin(h); // kanan penghadap heading h
const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const nearestGrid = (v) => clamp(Math.round(v / 120) * 120, -360, 360);
const CARDINALS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

// ---------- material & mesh cache ----------
const _matCache = new Map();
function mat(color) {
  let m = _matCache.get(color);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.02 }); _matCache.set(color, m); }
  return m;
}
function box(parent, w, h, d, material, x, y, z, shadow = false) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  parent.add(m);
  return m;
}

// ---------- pembangun manusia artikulasi ----------
// Tinggi total ~1.84. group di tanah, body untuk rotasi renang/mati, hips pivot pinggang.
function makeHuman(opts = {}) {
  const unique = !!opts.unique; // pemain: material sendiri agar outfit bisa diganti
  const M = (c) => unique
    ? new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, metalness: 0.02 })
    : mat(c);
  const mats = {
    skin: M(opts.skin ?? pick(SKIN)), shirt: M(opts.shirt ?? pick(SHIRT)),
    pants: M(opts.pants ?? pick(PANTS)), shoes: M(opts.shoes ?? 0xf4ecd8),
    hair: M(opts.hair ?? pick(HAIR)), hat: M(opts.hat || 0xffffff),
  };
  const shadow = !!opts.shadow;
  const group = new THREE.Group();
  const body = new THREE.Group(); group.add(body);
  const hips = new THREE.Group(); hips.position.y = 0.9; body.add(hips);

  // torso + detail kerah/ikat pinggang
  const torso = box(hips, 0.52, 0.58, 0.3, mats.shirt, 0, 0.29, 0, shadow);
  box(hips, 0.54, 0.09, 0.32, mats.pants, 0, 0.02, 0, shadow);            // pinggang celana
  box(hips, 0.2, 0.3, 0.02, mats.skin, 0, 0.42, 0.16, false);             // kaus dalam di balik jaket
  if (unique) { // detail pemain: garis jaket belakang + kerah, terbaca dari kamera belakang
    box(hips, 0.54, 0.1, 0.02, mats.pants, 0, 0.46, -0.16, false);
    box(hips, 0.1, 0.5, 0.02, mats.shoes, 0, 0.28, -0.16, false); // garis krem di punggung jaket
    box(hips, 0.4, 0.08, 0.34, mats.pants, 0, 0.6, 0, false);
  }

  // kepala: wajah +Z, rambut, mata, kacamata, topi
  const head = new THREE.Group(); head.position.y = 0.62; hips.add(head);
  box(head, 0.34, 0.36, 0.34, mats.skin, 0, 0.16, 0, shadow);
  box(head, 0.37, 0.13, 0.37, mats.hair, 0, 0.36, -0.02, shadow);         // rambut atas
  box(head, 0.37, 0.22, 0.08, mats.hair, 0, 0.24, -0.16, false);          // rambut belakang
  const glasses = new THREE.Group(); head.add(glasses);
  box(glasses, 0.32, 0.09, 0.03, mat(0x0d2b33), 0, 0.2, 0.18, false);
  glasses.visible = !!opts.glasses;
  const hat = new THREE.Group(); head.add(hat);
  box(hat, 0.4, 0.1, 0.4, mats.hat, 0, 0.44, 0, shadow);
  box(hat, 0.42, 0.03, 0.24, mats.hat, 0, 0.4, 0.28, false);              // lidah topi
  hat.visible = !!opts.hat;

  // lengan: bahu -> siku -> tangan (handR untuk attach senjata)
  function makeArm(side) {
    const shoulder = new THREE.Group(); shoulder.position.set(0.33 * side, 0.52, 0); hips.add(shoulder);
    box(shoulder, 0.17, 0.34, 0.19, mats.shirt, 0, -0.16, 0, shadow);     // lengan atas (lengan baju)
    const elbow = new THREE.Group(); elbow.position.y = -0.34; shoulder.add(elbow);
    box(elbow, 0.14, 0.32, 0.16, mats.skin, 0, -0.15, 0, shadow);         // lengan bawah
    const hand = new THREE.Group(); hand.position.y = -0.34; elbow.add(hand);
    box(hand, 0.13, 0.14, 0.15, mats.skin, 0, -0.04, 0.01, shadow);
    return { shoulder, elbow, hand };
  }
  // kaki: pinggul -> lutut -> sepatu
  function makeLeg(side) {
    const hip = new THREE.Group(); hip.position.set(0.14 * side, -0.02, 0); hips.add(hip);
    box(hip, 0.2, 0.44, 0.23, mats.pants, 0, -0.22, 0, shadow);           // paha
    const knee = new THREE.Group(); knee.position.y = -0.44; hip.add(knee);
    box(knee, 0.17, 0.42, 0.19, mats.pants, 0, -0.2, 0, shadow);          // betis
    box(knee, 0.18, 0.1, 0.32, mats.shoes, 0, -0.42, 0.06, shadow);       // sepatu
    return { hip, knee };
  }
  const armL = makeArm(-1), armR = makeArm(1);
  const legL = makeLeg(-1), legR = makeLeg(1);

  // blob shadow murah untuk NPC (pemain pakai shadow asli)
  let blob = null;
  if (!shadow) {
    blob = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 14),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = 0.04;
    group.add(blob);
  }
  const scale = opts.scale || 1;
  group.scale.setScalar(scale);
  return {
    group, body, hips, torso, head, armL, armR, legL, legR, mats, glasses, hat, blob,
    phase: rand(0, Math.PI * 2), seed: rand(0, 100),
    blend: { move: 0, aim: 0, panic: 0, swim: 0, sit: 0, dead: 0, jump: 0 },
  };
}

// Pose prosedural: campuran berbobot idle/jalan/lari/renang/duduk/mati/panik/membidik.
function poseHuman(h, s, dt, time) {
  const b = h.blend;
  b.move = damp(b.move, s.move || 0, 10, dt);
  b.aim = damp(b.aim, s.aim || 0, 16, dt);
  b.panic = damp(b.panic, s.panic || 0, 8, dt);
  b.swim = damp(b.swim, s.swim || 0, 5, dt);
  b.sit = damp(b.sit, s.sit || 0, 12, dt);
  b.dead = damp(b.dead, s.dead || 0, 6, dt);
  b.jump = damp(b.jump, s.jump || 0, 12, dt);
  h.phase += dt * (s.phaseRate || 0);

  const run = s.run ? 1 : 0.6;
  const swing = Math.sin(h.phase);
  const groundMove = b.move * (1 - b.swim) * (1 - b.sit) * (1 - b.dead);
  const legAmp = 0.78 * run * groundMove;
  const armAmp = 0.68 * run * groundMove;

  // kaki
  let hipLx = -swing * legAmp, hipRx = swing * legAmp;
  let kneeL = Math.max(0, -Math.cos(h.phase)) * (0.45 + 0.65 * run) * groundMove;
  let kneeR = Math.max(0, Math.cos(h.phase)) * (0.45 + 0.65 * run) * groundMove;
  // renang: flutter kick
  const flutter = Math.sin(h.phase * 2.2) * 0.38 * b.swim;
  hipLx += flutter; hipRx -= flutter;
  kneeL += 0.25 * b.swim; kneeR += 0.25 * b.swim;
  // lompat: kaki terpisah
  hipLx += -0.55 * b.jump; hipRx += 0.42 * b.jump;
  kneeL += 0.75 * b.jump; kneeR += 0.5 * b.jump;
  // duduk
  hipLx = lerp(hipLx, -1.42, b.sit); hipRx = lerp(hipRx, -1.42, b.sit);
  kneeL = lerp(kneeL, 1.32, b.sit); kneeR = lerp(kneeR, 1.32, b.sit);
  // mati: lemas
  hipLx = lerp(hipLx, 0.06, b.dead); hipRx = lerp(hipRx, -0.04, b.dead);
  kneeL = lerp(kneeL, 0.12, b.dead); kneeR = lerp(kneeR, 0.2, b.dead);
  h.legL.hip.rotation.x = hipLx; h.legR.hip.rotation.x = hipRx;
  h.legL.knee.rotation.x = kneeL; h.legR.knee.rotation.x = kneeR;
  h.legL.hip.rotation.z = 0.05 + 0.1 * b.dead;
  h.legR.hip.rotation.z = -0.05 - 0.14 * b.dead;

  // lengan dasar: ayunan berlawanan kaki + napas idle
  const idleSway = Math.sin(time * 1.8 + h.seed) * 0.05 * (1 - b.move);
  let armLx = swing * armAmp + idleSway;
  let armRx = -swing * armAmp - idleSway;
  let armLz = 0.09, armRz = -0.09;
  let elbL = -(0.22 + 0.6 * groundMove * run) - Math.max(0, swing) * 0.3 * groundMove;
  let elbR = -(0.22 + 0.6 * groundMove * run) - Math.max(0, -swing) * 0.3 * groundMove;
  // renang gaya bebas: windmill bergantian
  armLx = lerp(armLx, -h.phase, b.swim);
  armRx = lerp(armRx, -h.phase + Math.PI, b.swim);
  elbL = lerp(elbL, -0.35, b.swim); elbR = lerp(elbR, -0.35, b.swim);
  // lompat: lengan terangkat ke samping
  armLx += -0.7 * b.jump; armRx += -0.7 * b.jump;
  armLz += 0.85 * b.jump; armRz -= 0.85 * b.jump;
  // duduk menyetir: tangan ke setir
  armLx = lerp(armLx, -0.82, b.sit); armRx = lerp(armRx, -0.82, b.sit);
  armLz = lerp(armLz, 0.28, b.sit); armRz = lerp(armRz, -0.28, b.sit);
  elbL = lerp(elbL, -0.45, b.sit); elbR = lerp(elbR, -0.45, b.sit);
  // membidik/menembak: lengan kanan lurus ke depan (+recoil), kiri menopang
  const recoil = (s.recoil || 0) * b.aim;
  armRx = lerp(armRx, -1.52 + recoil, b.aim);
  elbR = lerp(elbR, -0.06 - recoil * 0.6, b.aim);
  armRz = lerp(armRz, -0.04, b.aim);
  armLx = lerp(armLx, -1.28, b.aim * 0.85);
  armLz = lerp(armLz, 0.42, b.aim * 0.85);
  elbL = lerp(elbL, -0.5, b.aim * 0.85);
  // pukulan melee: ayunan cepat lengan kanan
  if (s.punch > 0) {
    const p = Math.sin(s.punch * Math.PI);
    armRx = lerp(armRx, -1.7, p); elbR = lerp(elbR, -0.05, p);
    h.hips.rotation.y = -0.55 * p;
  } else if (s.wave > 0) {
    armRz = lerp(armRz, -2.7, Math.min(1, s.wave * 3));
    armRx = Math.sin(time * 10) * 0.35 * Math.min(1, s.wave * 3);
  }
  // panik: kedua tangan ke atas melambai
  const wave = Math.sin(time * 17 + h.seed) * 0.3 * b.panic;
  armLz = lerp(armLz, 2.75, b.panic); armRz = lerp(armRz, -2.75, b.panic);
  armLx = lerp(armLx, wave, b.panic); armRx = lerp(armRx, -wave, b.panic);
  elbL = lerp(elbL, -0.15, b.panic); elbR = lerp(elbR, -0.15, b.panic);
  // mati: lengan lemas terbuka
  armLx = lerp(armLx, 0.25, b.dead); armRx = lerp(armRx, -0.35, b.dead);
  armLz = lerp(armLz, 0.55, b.dead); armRz = lerp(armRz, -0.7, b.dead);
  elbL = lerp(elbL, -0.2, b.dead); elbR = lerp(elbR, -0.35, b.dead);

  h.armL.shoulder.rotation.set(armLx, 0, armLz);
  h.armR.shoulder.rotation.set(armRx, 0, armRz);
  h.armL.elbow.rotation.x = elbL;
  h.armR.elbow.rotation.x = elbR;

  // badan: bob, condong, puntir, rotasi renang/mati
  const bob = Math.abs(Math.sin(h.phase)) * 0.07 * groundMove * run;
  h.body.position.y = bob + 0.14 * b.dead;
  h.body.rotation.x = 1.22 * b.swim - 1.5 * b.dead;
  h.body.rotation.z = 0.12 * b.dead;
  h.hips.position.y = lerp(0.9, 0.52, b.sit);
  if (!(s.punch > 0)) h.hips.rotation.y = swing * 0.08 * groundMove;
  h.hips.rotation.x = (0.05 + 0.17 * groundMove * run) * (1 - b.swim) * (1 - b.dead);
  h.head.rotation.x = -0.55 * b.swim + 0.1 * b.dead;
  h.head.rotation.y = damp(h.head.rotation.y, s.headYaw || 0, 8, dt);
  const breathe = 1 + Math.sin(time * 2 + h.seed) * 0.015 * (1 - b.move);
  h.torso.scale.y = breathe;
  if (h.blob) h.blob.visible = b.swim < 0.5;
}

// ---------- pool partikel sederhana (debu, cipratan, kilau) ----------
class ParticlePool {
  constructor(scene, n = 220) {
    this.n = n; this.cursor = 0;
    this.pos = new Float32Array(n * 3).fill(-60);
    this.col = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.maxLife = new Float32Array(n).fill(1);
    this.grav = new Float32Array(n);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.16, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false,
    }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    this._c = new THREE.Color();
  }
  spawn(x, y, z, { count = 10, color = 0xffffff, speed = 3, up = 2.5, life = 0.7, gravity = 9 } = {}) {
    this._c.setHex(color);
    for (let i = 0; i < count; i++) {
      const k = this.cursor; this.cursor = (this.cursor + 1) % this.n;
      const a = rand(0, Math.PI * 2), r = rand(0.2, 1) * speed;
      this.pos[k * 3] = x; this.pos[k * 3 + 1] = y; this.pos[k * 3 + 2] = z;
      this.vel[k * 3] = Math.cos(a) * r;
      this.vel[k * 3 + 1] = rand(0.3, 1) * up;
      this.vel[k * 3 + 2] = Math.sin(a) * r;
      const shade = rand(0.75, 1.15);
      this.col[k * 3] = this._c.r * shade; this.col[k * 3 + 1] = this._c.g * shade; this.col[k * 3 + 2] = this._c.b * shade;
      this.life[k] = this.maxLife[k] = life * rand(0.6, 1.2);
      this.grav[k] = gravity;
    }
  }
  update(dt) {
    for (let k = 0; k < this.n; k++) {
      if (this.life[k] <= 0) continue;
      this.life[k] -= dt;
      if (this.life[k] <= 0) { this.pos[k * 3 + 1] = -60; continue; }
      this.vel[k * 3 + 1] -= this.grav[k] * dt;
      this.pos[k * 3] += this.vel[k * 3] * dt;
      this.pos[k * 3 + 1] += this.vel[k * 3 + 1] * dt;
      this.pos[k * 3 + 2] += this.vel[k * 3 + 2] * dt;
      if (this.pos[k * 3 + 1] < 0.05) { this.pos[k * 3 + 1] = 0.05; this.vel[k * 3 + 1] *= -0.3; }
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

// ============================================================
// EntityManager
// ============================================================
export class EntityManager {
  constructor(scene, world, vehicles, textures) {
    this.scene = scene;
    this.world = world;
    this.vehicles = vehicles;
    this.textures = textures;
    this.time = 0;
    this.particles = new ParticlePool(scene);
    this.peds = [];
    this.traffic = [];
    this.police = [];          // unit {veh, kind, mode, ...}
    this.pickups = [];         // uang jatuh
    this.spikes = [];          // spike strip roadblock
    this.bustedMeter = 0;      // 0..1
    this._bustedWarned = false;
    this._crimeCd = 0;         // cooldown naik wanted dari tabrakan/bunuh ped
    this._heatTimer = 0;       // akumulasi lolos dari polisi
    this._roadblockTimer = 10;
    this._sirenTimer = 0;
    this._deadEmitted = false;
    this._bustedEmitted = false;
    this._lastDamageAt = -99;

    // ---------- pemain ----------
    const outfit = OUTFITS[clamp(state.outfit | 0, 0, OUTFITS.length - 1)];
    const human = makeHuman({ ...outfit, skin: 0xd99e6a, unique: true, shadow: true, scale: 1.12 });
    human.group.visible = true;
    human.group.position.set(356, CONFIG.groundY, -206); // titik spawn awal
    scene.add(human.group);
    const self = this;
    this.player = {
      group: human.group,
      pos: human.group.position,
      parts: human,
      handR: human.armR.hand,
      heading: Math.PI,          // menghadap utara sepanjang jalan pantai
      vel: new THREE.Vector3(),
      velY: 0,
      speed: 0,
      onGround: true,
      swimming: false,
      sprinting: false,
      moving: false,
      outfit: clamp(state.outfit | 0, 0, OUTFITS.length - 1),
      aimTimer: 0, recoil: 0, punchTimer: 0, waveTimer: 0, hitTimer: 0,
      animOverride: '', animTimer: 0,
      get health() { return state.health; },
      set health(v) { state.health = clamp(v, 0, 100); },
      get armor() { return state.armor; },
      setOutfit(i) { self._setOutfit(i); },
      playAnim(name) { self._playAnim(name); },
    };
    this._setOutfit(this.player.outfit);
    this._stepPhase = 0;
    this._landCd = 0;

    // tracer tembakan polisi (pool garis)
    this._tracers = [];
    for (let i = 0; i < 14; i++) {
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, -60, 0)]);
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({
        color: 0xffd76a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      line.frustumCulled = false;
      scene.add(line);
      this._tracers.push({ line, life: 0 });
    }
    this._tracerCursor = 0;

    // spotlight heli polisi (dibuat sekali, dipakai saat wanted 5)
    this._heliSpot = new THREE.SpotLight(0xfff2cc, 0, 120, 0.32, 0.45, 0.6);
    this._heliSpotTarget = new THREE.Object3D();
    scene.add(this._heliSpot, this._heliSpotTarget);
    this._heliSpot.target = this._heliSpotTarget;
    this._spotCone = new THREE.Mesh(
      new THREE.ConeGeometry(7, 1, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfff2cc, transparent: true, opacity: 0.13,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }));
    this._spotCone.visible = false;
    scene.add(this._spotCone);

    // ---------- event bus ----------
    bus.on('gunshot', (d) => {
      if (!d) return;
      this._panicPeds(d.x, d.z, 44);
      // tembakan dari pemain (dekat pemain) -> pose membidik + recoil
      if (!d.police && dist2D(d.x, d.z, this.player.pos.x, this.player.pos.z) < 4) {
        this.player.aimTimer = Math.max(this.player.aimTimer, 0.85);
        this.player.recoil = 0.5;
      }
      // polisi patroli mendengar tembakan dekat: waspada (heat reset)
      if (state.wanted > 0) this._heatTimer = 0;
    });
    bus.on('explosion', (d) => {
      if (!d) return;
      const radius = d.radius || 9, damage = d.damage || 60;
      this._panicPeds(d.x, d.z, 75);
      for (const ped of this.peds) {
        if (!ped.alive) continue;
        const dist = dist2D(d.x, d.z, ped.pos.x, ped.pos.z);
        if (dist < radius * 1.6) this._damagePed(ped, damage * (1 - dist / (radius * 1.6)), false, d.x, d.z);
      }
      const pd = Math.hypot(d.x - this.player.pos.x, (d.y || 1) - (this.player.pos.y + 1), d.z - this.player.pos.z);
      if (pd < radius * 1.5 && state.mode === 'playing') {
        this.damagePlayer(damage * 0.75 * (1 - pd / (radius * 1.5)));
        // terpental
        const a = Math.atan2(this.player.pos.x - d.x, this.player.pos.z - d.z);
        this.player.vel.x += Math.sin(a) * 9; this.player.vel.z += Math.cos(a) * 9;
        if (this.player.onGround && !state.inVehicle) { this.player.velY = 5; this.player.onGround = false; }
      }
      for (const veh of this.vehicles.vehicles) {
        const dist = dist2D(d.x, d.z, veh.pos.x, veh.pos.z);
        if (dist > 0.5 && dist < radius * 1.4 && !veh.dead) {
          veh.damage(damage * 0.65 * (1 - dist / (radius * 1.4)));
        }
      }
    });
    bus.on('crime', (n) => this.addWanted(n || 1));

    // ---------- spawn awal ----------
    for (let i = 0; i < PED_COUNT; i++) this.peds.push(this._makePed(true));
    for (let i = 0; i < TRAFFIC_COUNT; i++) this._spawnTraffic(true);
  }

  // ================= PEMAIN =================
  _setOutfit(i) {
    const idx = ((i | 0) % OUTFITS.length + OUTFITS.length) % OUTFITS.length;
    const o = OUTFITS[idx], h = this.player.parts;
    h.mats.shirt.color.setHex(o.shirt);
    h.mats.pants.color.setHex(o.pants);
    h.mats.shoes.color.setHex(o.shoes);
    h.mats.hair.color.setHex(o.hair);
    if (o.hat) h.mats.hat.color.setHex(o.hat);
    h.hat.visible = !!o.hat;
    h.glasses.visible = !!o.glasses;
    this.player.outfit = idx;
    state.outfit = idx;
  }

  _playAnim(name) {
    const p = this.player;
    p.animOverride = name;
    switch (name) {
      case 'shoot': case 'aim': p.aimTimer = 0.9; p.recoil = 0.55; break;
      case 'punch': case 'melee': p.punchTimer = 0.34; break;
      case 'wave': case 'cheer': p.waveTimer = 1.6; break;
      case 'hit': p.hitTimer = 0.3; break;
      case 'jump': p.animTimer = 0.6; break;
      case 'dead': p.animTimer = 999; break;
      default: p.animTimer = 0.5; break;
    }
  }

  damagePlayer(n) {
    if (!(n > 0) || state.mode !== 'playing' || this._deadEmitted) return;
    let rest = n;
    if (state.armor > 0) {
      const absorbed = Math.min(state.armor, n * 0.6);
      state.armor -= absorbed;
      rest = n - absorbed;
    }
    state.health = clamp(state.health - rest, 0, 100);
    this._lastDamageAt = this.time;
    this.player.hitTimer = 0.25;
    bus.emit('playerDamage', n);
    if (state.health <= 0) {
      this._deadEmitted = true;
      this._playAnim('dead');
      this.clearWanted();
      bus.emit('playerDead');
    }
  }

  respawnAt(x, z, heading = 0) {
    const p = this.player;
    p.pos.set(x, this._ground(x, z), z);
    p.heading = heading;
    p.group.visible = true;
    p.group.scale.setScalar(1.12);
    p.group.rotation.y = heading;
    if (p.parts) {
      p.parts.body.rotation.set(0, 0, 0);
      p.parts.hips.position.y = 0.9;
      p.parts.hips.rotation.set(0, 0, 0);
    }
    p.vel.set(0, 0, 0); p.velY = 0;
    p.onGround = true; p.swimming = false;
    p.aimTimer = 0; p.punchTimer = 0; p.waveTimer = 0;
    p.animOverride = ''; p.animTimer = 0;
    Object.assign(p.parts.blend, { move: 0, aim: 0, panic: 0, swim: 0, sit: 0, dead: 0, jump: 0 });
    state.health = 100;
    this._deadEmitted = false;
    this._bustedEmitted = false;
    this.bustedMeter = 0;
    this._bustedWarned = false;
  }

  _ground(x, z) {
    return this.world && this.world.groundHeight ? this.world.groundHeight(x, z) : CONFIG.groundY;
  }
  _isWater(x, z) {
    return this.world && this.world.isWater ? this.world.isWater(x, z) : false;
  }

  _updatePlayer(dt, ctx) {
    const p = this.player;
    const input = ctx.input || {};
    const camYaw = ctx.camYaw || 0;
    p.aimTimer = Math.max(0, p.aimTimer - dt);
    p.recoil = Math.max(0, p.recoil - dt * 6);
    p.punchTimer = Math.max(0, p.punchTimer - dt);
    p.waveTimer = Math.max(0, p.waveTimer - dt);
    p.hitTimer = Math.max(0, p.hitTimer - dt);
    this._landCd = Math.max(0, this._landCd - dt);
    const dead = state.health <= 0;

    // --- berkendara: duduk menempel kursi, main yang mengemudikan ---
    if (state.inVehicle) {
      const veh = state.inVehicle;
      if (veh) {
        const kind = (veh.def && veh.def.kind) || 'car';
        const off = kind === 'moto' ? [0, 0.72, -0.15]
          : kind === 'heli' ? [-0.42, 0.62, 0.35]
          : kind === 'boat' ? [0.42, 0.72, -0.4] : [-0.38, 0.42, 0.05];
        const c = Math.cos(veh.heading), s = Math.sin(veh.heading);
        p.pos.set(
          veh.pos.x + off[0] * c + off[2] * s,
          veh.pos.y + off[1],
          veh.pos.z - off[0] * s + off[2] * c);
        p.heading = veh.heading;
        p.speed = Math.abs(veh.speed || 0);
        p.group.visible = kind === 'moto';
      }
      p.group.rotation.y = p.heading;
      p.swimming = false; p.moving = false; p.sprinting = false;
      poseHuman(p.parts, { sit: 1, aim: p.aimTimer > 0 ? 1 : 0, recoil: p.recoil }, dt, this.time);
      return;
    }

    // --- arah gerak relatif kamera (di kaki: karakter SELALU terlihat) ---
    p.group.visible = true;
    let mx = clamp(input.moveX || 0, -1, 1);
    let mz = clamp(input.moveZ || 0, -1, 1);
    const mag = Math.hypot(mx, mz);
    if (mag > 1) { mx /= mag; mz /= mag; }
    const aiming = p.aimTimer > 0 && !dead;
    const wishX = fwdX(camYaw) * mz + rightX(camYaw) * mx;
    const wishZ = fwdZ(camYaw) * mz + rightZ(camYaw) * mx;
    const wishMag = Math.hypot(wishX, wishZ);
    p.moving = wishMag > 0.08 && !dead;
    p.sprinting = !!input.sprint && p.moving && !aiming;

    let maxSpeed = p.swimming
      ? (p.sprinting ? CONFIG.swimSpeed * 1.45 : CONFIG.swimSpeed)
      : p.sprinting ? CONFIG.playerSprint : CONFIG.playerWalk;
    if (aiming) maxSpeed = Math.min(maxSpeed, CONFIG.playerWalk * 0.62);
    if (dead) maxSpeed = 0;

    const accel = p.swimming ? 3.2 : p.onGround ? 11 : 2.2;
    const tvx = wishMag > 0.01 ? (wishX / Math.max(1, wishMag)) * maxSpeed * Math.min(1, wishMag) : 0;
    const tvz = wishMag > 0.01 ? (wishZ / Math.max(1, wishMag)) * maxSpeed * Math.min(1, wishMag) : 0;
    p.vel.x = damp(p.vel.x, tvx, accel, dt);
    p.vel.z = damp(p.vel.z, tvz, accel, dt);
    p.pos.x += p.vel.x * dt;
    p.pos.z += p.vel.z * dt;
    p.speed = Math.hypot(p.vel.x, p.vel.z);

    // heading: ke arah gerak, atau menghadap kamera saat membidik
    if (!dead) {
      if (aiming) p.heading = angleLerp(p.heading, camYaw, 1 - Math.exp(-14 * dt));
      else if (p.moving) p.heading = angleLerp(p.heading, Math.atan2(wishX, wishZ), 1 - Math.exp(-12 * dt));
    }
    p.group.rotation.y = p.heading;

    // --- air / tanah / gravitasi ---
    const ground = this._ground(p.pos.x, p.pos.z);
    const inWater = this._isWater(p.pos.x, p.pos.z) && ground < 0.4;
    const wasSwimming = p.swimming;
    if (inWater && p.pos.y <= CONFIG.waterLevel + 0.55) {
      if (!wasSwimming && p.velY < -3) {
        this.particles.spawn(p.pos.x, 0.25, p.pos.z, { count: 26, color: 0xbfe3ea, speed: 2.4, up: 3.4, life: 0.8 });
        bus.emit('splash', { x: p.pos.x, z: p.pos.z });
      }
      p.swimming = true;
      p.onGround = false;
      p.velY = 0;
      const wave = ctx.waveHeight ? ctx.waveHeight(p.pos.x, p.pos.z) : CONFIG.waterLevel;
      p.pos.y = damp(p.pos.y, wave - 0.42, 6, dt);
      // lompat di air: memanjat tepi rendah di depan, selain itu lompat kecil
      if (input.jump && this._landCd <= 0 && !dead) {
        const ax = p.pos.x + fwdX(p.heading) * 1.5, az = p.pos.z + fwdZ(p.heading) * 1.5;
        const ag = this._ground(ax, az);
        if (ag > 0.3 && ag < 1.9 && !this._isWater(ax, az)) {
          p.pos.x = ax; p.pos.z = az; p.pos.y = ag;
          p.swimming = false; p.onGround = true; this._landCd = 0.25;
          this.particles.spawn(p.pos.x, ag + 0.2, p.pos.z, { count: 12, color: 0xbfe3ea, speed: 1.6, up: 2, life: 0.6 });
        } else {
          p.velY = 4.4; p.swimming = false; this._landCd = 0.35;
        }
      }
    } else {
      p.swimming = false;
      if (input.jump && p.onGround && this._landCd <= 0 && !dead) {
        p.velY = 8.4; p.onGround = false;
        bus.emit('jump');
      }
      if (!p.onGround || p.pos.y > ground + 0.02) {
        p.velY -= CONFIG.gravity * dt;
        p.pos.y += p.velY * dt;
        if (p.pos.y <= ground) {
          p.pos.y = ground;
          if (p.velY < -13) this.damagePlayer((-p.velY - 13) * 2.2); // jatuh keras
          p.velY = 0; p.onGround = true; this._landCd = 0.1;
          this.particles.spawn(p.pos.x, ground + 0.12, p.pos.z, { count: 8, color: 0xe8c877, speed: 1.4, up: 0.8, life: 0.45 });
        }
      } else {
        // mengikuti tanah (ramp, jembatan, pantai) dengan halus
        p.pos.y = damp(p.pos.y, ground, 18, dt);
        if (Math.abs(p.pos.y - ground) < 0.02) p.pos.y = ground;
        p.velY = 0; p.onGround = true;
      }
    }
    if (this.world && this.world.resolveCollisions) this.world.resolveCollisions(p.pos, 0.45);

    // langkah kaki
    const speed01 = clamp(p.speed / CONFIG.playerWalk, 0, 1.8);
    if (p.moving && p.onGround && !p.swimming) {
      this._stepPhase += dt * (3.4 + p.speed * 0.85);
      if (this._stepPhase > Math.PI) {
        this._stepPhase -= Math.PI;
        bus.emit('footstep', { run: p.sprinting, x: p.pos.x, z: p.pos.z });
      }
    }
    poseHuman(p.parts, {
      move: dead ? 0 : clamp(speed01, 0, 1),
      run: p.sprinting || p.speed > CONFIG.playerWalk + 0.6,
      phaseRate: p.swimming ? (p.moving ? 6.5 : 2.2) : p.moving ? 4.2 + p.speed * 1.05 : 0,
      aim: aiming ? 1 : 0,
      recoil: p.recoil,
      punch: p.punchTimer > 0 ? 1 - p.punchTimer / 0.34 : 0,
      wave: p.waveTimer > 0 ? p.waveTimer : 0,
      swim: p.swimming ? 1 : 0,
      jump: !p.onGround && !p.swimming ? 1 : 0,
      dead: dead ? 1 : 0,
    }, dt, this.time);
  }

  // ================= PEDESTRIAN =================
  _sidewalkPointNear(cx, cz, minD, maxD) {
    // utamakan titik trotoar dari world, saring jaraknya dari pusat
    if (this.world && this.world.randomSidewalkPoint) {
      for (let i = 0; i < 10; i++) {
        const pt = this.world.randomSidewalkPoint();
        if (!pt) break;
        const d = dist2D(pt.x, pt.z, cx, cz);
        if (d >= minD && d <= maxD) return { x: pt.x, z: pt.z };
      }
    }
    for (let i = 0; i < 16; i++) {
      const vertical = Math.random() < 0.5;
      const line = pick(GRID) + (Math.random() < 0.5 ? -SIDEWALK : SIDEWALK);
      const along = rand(-420, 420);
      const x = vertical ? line : along;
      const z = vertical ? along : line;
      const d = dist2D(x, z, cx, cz);
      if (d >= minD && d <= maxD) return { x, z };
    }
    return { x: clamp(cx + rand(-80, 80), -420, 420), z: clamp(cz + rand(-80, 80), -420, 420) };
  }

  _makePed(initial = false) {
    const human = makeHuman({
      hat: Math.random() < 0.3 ? pick(PASTEL) : 0,
      glasses: Math.random() < 0.35,
      scale: rand(0.93, 1.05),
    });
    if (Math.random() < 0.4) { // tas belanja di tangan kiri
      box(human.armL.hand, 0.3, 0.38, 0.16, mat(pick(PASTEL)), 0, -0.32, 0);
    }
    const pt = this._sidewalkPointNear(this.player.pos.x, this.player.pos.z, initial ? 12 : 38, initial ? 75 : 95);
    human.group.position.set(pt.x, this._ground(pt.x, pt.z), pt.z);
    this.scene.add(human.group);
    const ped = {
      group: human.group, pos: human.group.position, parts: human,
      center: new THREE.Vector3(pt.x, 1.1, pt.z),
      heading: pick(CARDINALS), speed: 0, walkSpeed: rand(1.5, 2.4),
      health: 60, alive: true, mode: 'walk', // walk | panic | dead
      target: null, targetTimer: 0, panicTimer: 0, fleeX: 0, fleeZ: 0,
      deadTimer: 0, stuckTimer: 0, lastX: pt.x, lastZ: pt.z,
      knockX: 0, knockZ: 0, knockY: 0, seed: rand(0, 100),
    };
    this._pedNewTarget(ped);
    return ped;
  }

  _pedNewTarget(ped) {
    // jalan menyusuri trotoar: arah kardinal, snap ke garis trotoar terdekat
    const turn = Math.random();
    if (turn < 0.3) ped.heading = wrapAngle(ped.heading + Math.PI / 2);
    else if (turn < 0.55) ped.heading = wrapAngle(ped.heading - Math.PI / 2);
    const len = rand(35, 110);
    let tx = ped.pos.x + fwdX(ped.heading) * len;
    let tz = ped.pos.z + fwdZ(ped.heading) * len;
    if (Math.abs(fwdX(ped.heading)) > 0.5) tz = nearestGrid(tz) + (tz >= nearestGrid(tz) ? SIDEWALK : -SIDEWALK);
    else tx = nearestGrid(tx) + (tx >= nearestGrid(tx) ? SIDEWALK : -SIDEWALK);
    // jangan keluar pulau: putar balik bila target di tepi
    if (Math.abs(tx) > 428 || Math.abs(tz) > 428) {
      ped.heading = wrapAngle(ped.heading + Math.PI);
      tx = ped.pos.x + fwdX(ped.heading) * len;
      tz = ped.pos.z + fwdZ(ped.heading) * len;
    }
    ped.target = { x: clamp(tx, -432, 432), z: clamp(tz, -432, 432) };
    ped.targetTimer = rand(14, 26);
  }

  _panicPeds(x, z, radius) {
    for (const ped of this.peds) {
      if (!ped.alive) continue;
      const d = dist2D(x, z, ped.pos.x, ped.pos.z);
      if (d < radius) {
        ped.mode = 'panic';
        ped.panicTimer = rand(2.5, 4.5);
        ped.fleeX = x; ped.fleeZ = z;
      }
    }
  }

  _damagePed(ped, n, byPlayer, fromX, fromZ) {
    if (!ped.alive || !(n > 0)) return;
    ped.health -= n;
    this.particles.spawn(ped.pos.x, ped.pos.y + 1.1, ped.pos.z,
      { count: 8, color: 0xc93b4a, speed: 1.8, up: 1.6, life: 0.5 });
    if (ped.health <= 0) {
      ped.alive = false; ped.mode = 'dead'; ped.deadTimer = 0; ped.speed = 0;
      if (fromX !== undefined) {
        const a = Math.atan2(ped.pos.x - fromX, ped.pos.z - fromZ);
        ped.knockX = Math.sin(a) * 3.5; ped.knockZ = Math.cos(a) * 3.5; ped.knockY = 2.4;
      }
      this._dropMoney(ped.pos.x, ped.pos.z, Math.round(rand(6, 42)));
      if (byPlayer) {
        state.stats.kills++;
        if (this._crimeCd <= 0) { this.addWanted(1); this._crimeCd = 4; }
        if (Math.random() < 0.4) bus.emit('toast', 'Pejalan kaki tumbang! Polisi pasti datang...');
      }
      bus.emit('pedDown', { x: ped.pos.x, z: ped.pos.z });
    } else {
      ped.mode = 'panic'; ped.panicTimer = 4;
      ped.fleeX = fromX !== undefined ? fromX : this.player.pos.x;
      ped.fleeZ = fromZ !== undefined ? fromZ : this.player.pos.z;
    }
  }

  _respawnPed(ped) {
    const pt = this._sidewalkPointNear(this.player.pos.x, this.player.pos.z, 38, 90);
    ped.pos.set(pt.x, this._ground(pt.x, pt.z), pt.z);
    ped.health = 60; ped.alive = true; ped.mode = 'walk';
    ped.knockX = ped.knockZ = ped.knockY = 0;
    ped.parts.blend.dead = 0; ped.parts.blend.panic = 0;
    ped.group.visible = true;
    this._pedNewTarget(ped);
  }

  _updatePeds(dt) {
    const pp = this.player.pos;
    for (const ped of this.peds) {
      const distPlayer = dist2D(ped.pos.x, ped.pos.z, pp.x, pp.z);
      // terlalu jauh: pindah diam-diam ke ring kota di sekitar pemain
      if (distPlayer > 150) { this._respawnPed(ped); continue; }

      if (!ped.alive) {
        ped.deadTimer += dt;
        // terpental lalu tergeletak, tenggelam setelah beberapa detik
        ped.pos.x += ped.knockX * dt; ped.pos.z += ped.knockZ * dt;
        ped.knockX = damp(ped.knockX, 0, 4, dt); ped.knockZ = damp(ped.knockZ, 0, 4, dt);
        const g = this._ground(ped.pos.x, ped.pos.z);
        if (ped.knockY !== 0 || ped.pos.y > g) {
          ped.knockY -= CONFIG.gravity * dt;
          ped.pos.y = Math.max(g, ped.pos.y + ped.knockY * dt);
          if (ped.pos.y <= g) ped.knockY = 0;
        }
        if (ped.deadTimer > 7) ped.pos.y -= dt * 0.35; // tenggelam pelan
        if (ped.deadTimer > 11) { this._respawnPed(ped); continue; }
        poseHuman(ped.parts, { dead: 1 }, dt, this.time);
        ped.center.set(ped.pos.x, ped.pos.y + 0.4, ped.pos.z);
        continue;
      }

      // ancaman kendaraan cepat di dekat: lompat minggir / panik
      let threat = null;
      for (const veh of this.vehicles.vehicles) {
        const sp = Math.abs(veh.speed || 0);
        if (sp < 7 || veh.dead) continue;
        const d = dist2D(veh.pos.x, veh.pos.z, ped.pos.x, ped.pos.z);
        if (d < 9) {
          // apakah ped di depan kendaraan?
          const rx = ped.pos.x - veh.pos.x, rz = ped.pos.z - veh.pos.z;
          const ahead = rx * fwdX(veh.heading) + rz * fwdZ(veh.heading);
          const side = rx * rightX(veh.heading) + rz * rightZ(veh.heading);
          if (ahead > 0 && ahead < 11 && Math.abs(side) < 2.4) { threat = veh; break; }
        }
      }
      if (threat && ped.mode !== 'panic') {
        ped.mode = 'panic'; ped.panicTimer = rand(1.6, 2.6);
        ped.fleeX = threat.pos.x; ped.fleeZ = threat.pos.z;
      }

      let desiredSpeed = ped.walkSpeed;
      let desiredHeading = ped.heading;
      if (ped.mode === 'panic') {
        ped.panicTimer -= dt;
        desiredSpeed = rand(5.4, 6.4);
        const away = Math.atan2(ped.pos.x - ped.fleeX, ped.pos.z - ped.fleeZ);
        desiredHeading = away + Math.sin(this.time * 2.1 + ped.seed) * 0.45;
        if (ped.panicTimer <= 0) { ped.mode = 'walk'; this._pedNewTarget(ped); }
      } else {
        ped.targetTimer -= dt;
        const dTarget = ped.target ? dist2D(ped.pos.x, ped.pos.z, ped.target.x, ped.target.z) : 0;
        if (!ped.target || dTarget < 2.2 || ped.targetTimer <= 0) this._pedNewTarget(ped);
        desiredHeading = Math.atan2(ped.target.x - ped.pos.x, ped.target.z - ped.pos.z);
      }

      ped.heading = angleLerp(ped.heading, desiredHeading, 1 - Math.exp(-(ped.mode === 'panic' ? 7 : 3.5) * dt));
      ped.speed = damp(ped.speed, desiredSpeed, 5, dt);
      ped.pos.x += fwdX(ped.heading) * ped.speed * dt + ped.knockX * dt;
      ped.pos.z += fwdZ(ped.heading) * ped.speed * dt + ped.knockZ * dt;
      ped.knockX = damp(ped.knockX, 0, 5, dt); ped.knockZ = damp(ped.knockZ, 0, 5, dt);
      if (this.world && this.world.resolveCollisions) this.world.resolveCollisions(ped.pos, 0.4);
      ped.pos.y = this._ground(ped.pos.x, ped.pos.z);
      if (this._isWater(ped.pos.x, ped.pos.z)) { // jangan jalan ke laut
        ped.heading = wrapAngle(ped.heading + Math.PI);
        this._pedNewTarget(ped);
      }
      ped.group.rotation.y = ped.heading;

      // tersangkut di collider: cari target baru
      const moved = dist2D(ped.pos.x, ped.pos.z, ped.lastX, ped.lastZ);
      ped.lastX = ped.pos.x; ped.lastZ = ped.pos.z;
      if (ped.speed > 0.8 && moved < ped.speed * dt * 0.25) {
        ped.stuckTimer += dt;
        if (ped.stuckTimer > 0.9) { ped.stuckTimer = 0; ped.heading = wrapAngle(ped.heading + rand(1.2, 2.4)); this._pedNewTarget(ped); }
      } else ped.stuckTimer = 0;

      // dorongan halus bila pemain berlari menabrak ped
      if (!state.inVehicle && distPlayer < 0.85 && this.player.speed > 3) {
        const a = Math.atan2(ped.pos.x - pp.x, ped.pos.z - pp.z);
        ped.knockX += Math.sin(a) * 2.4; ped.knockZ += Math.cos(a) * 2.4;
        if (ped.mode !== 'panic' && Math.random() < 0.5) {
          ped.mode = 'panic'; ped.panicTimer = 1.4; ped.fleeX = pp.x; ped.fleeZ = pp.z;
        }
      }

      // tertabrak kendaraan
      for (const veh of this.vehicles.vehicles) {
        if (veh.dead) continue;
        const sp = Math.abs(veh.speed || 0);
        if (sp < 3.5) continue;
        if (dist2D(veh.pos.x, veh.pos.z, ped.pos.x, ped.pos.z) < 1.7) {
          const byPlayer = veh.driver === 'player' || state.inVehicle === veh;
          ped.knockX = fwdX(veh.heading) * sp * 0.55;
          ped.knockZ = fwdZ(veh.heading) * sp * 0.55;
          ped.knockY = clamp(sp * 0.28, 2, 6);
          ped.pos.y += 0.15;
          bus.emit('pedHit', { x: ped.pos.x, z: ped.pos.z, byPlayer });
          this._damagePed(ped, sp * 7, byPlayer, veh.pos.x, veh.pos.z);
          if (byPlayer && this._crimeCd <= 0) { this.addWanted(1); this._crimeCd = 4; }
          break;
        }
      }

      const panicking = ped.mode === 'panic';
      poseHuman(ped.parts, {
        move: clamp(ped.speed / 2.2, 0, 1),
        run: panicking,
        phaseRate: ped.speed > 0.15 ? 3.6 + ped.speed * 1.25 : 0,
        panic: panicking ? 1 : 0,
      }, dt, this.time);
      ped.center.set(ped.pos.x, ped.pos.y + 1.05, ped.pos.z);
    }
  }

  // ---------- uang jatuh ----------
  _dropMoney(x, z, amount) {
    const g = new THREE.Group();
    box(g, 0.42, 0.14, 0.26, mat(0x2e7d5b), 0, 0, 0);
    box(g, 0.44, 0.15, 0.09, mat(0xf4ecd8), 0, 0, 0);
    g.position.set(x, this._ground(x, z) + 0.35, z);
    this.scene.add(g);
    this.pickups.push({ group: g, amount, timer: 30, baseY: g.position.y });
  }

  _updatePickups(dt) {
    const pp = this.player.pos;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.timer -= dt;
      pk.group.rotation.y += dt * 3.2;
      pk.group.position.y = pk.baseY + Math.sin(this.time * 3.4 + i) * 0.09;
      pk.group.visible = pk.timer > 3 || Math.sin(this.time * 14) > 0;
      const d = dist2D(pk.group.position.x, pk.group.position.z, pp.x, pp.z);
      if (d < 1.7 && !state.inVehicle && state.health > 0) {
        bus.emit('money', pk.amount, 'Uang dari pejalan kaki');
        bus.emit('pickup', { amount: pk.amount });
        if (pk.amount >= 22) bus.emit('toast', `Dapat ${formatMoney(pk.amount)} dari jalanan!`);
        this.particles.spawn(pp.x, pp.y + 1.2, pp.z, { count: 14, color: 0xffd76a, speed: 1.6, up: 2.4, life: 0.7 });
        this.scene.remove(pk.group);
        this.pickups.splice(i, 1);
      } else if (pk.timer <= 0) {
        this.scene.remove(pk.group);
        this.pickups.splice(i, 1);
      }
    }
  }

  // ================= KENDARAAN AI (helper bersama) =================
  _roadPointNear(cx, cz, minD, maxD) {
    for (let i = 0; i < 20; i++) {
      const heading = pick(CARDINALS);
      const vertical = Math.abs(fwdZ(heading)) > 0.5; // jalan utara-selatan di x=grid
      const line = pick(GRID);
      const along = rand(-400, 400);
      const x = vertical ? line + rightX(heading) * LANE : along;
      const z = vertical ? along : line + rightZ(heading) * LANE;
      const d = dist2D(x, z, cx, cz);
      if (d >= minD && d <= maxD) return { x, z, heading };
    }
    const heading = pick(CARDINALS);
    return { x: clamp(cx + fwdX(heading) * -minD, -400, 400), z: clamp(cz + fwdZ(heading) * -minD, -400, 400), heading };
  }

  // jarak rintangan terdekat di depan kendaraan (kendaraan lain, pemain, ped)
  _obstacleAhead(veh, lookAhead = 15, includePeds = true) {
    let nearest = Infinity;
    const fx = fwdX(veh.heading), fz = fwdZ(veh.heading);
    const rx = rightX(veh.heading), rz = rightZ(veh.heading);
    const check = (x, z, halfWidth) => {
      const dx = x - veh.pos.x, dz = z - veh.pos.z;
      const ahead = dx * fx + dz * fz;
      if (ahead < 0.5 || ahead > lookAhead) return;
      const side = Math.abs(dx * rx + dz * rz);
      if (side < halfWidth && ahead < nearest) nearest = ahead;
    };
    for (const other of this.vehicles.vehicles) {
      if (other === veh || other.dead) continue;
      if (Math.abs((other.pos.y || 0) - (veh.pos.y || 0)) > 4) continue;
      check(other.pos.x, other.pos.z, 2.7);
    }
    if (!state.inVehicle) check(this.player.pos.x, this.player.pos.z, 1.7);
    if (includePeds) for (const ped of this.peds) if (ped.alive) check(ped.pos.x, ped.pos.z, 1.5);
    return nearest;
  }

  // kemudikan kendaraan AI menuju titik dengan kecepatan target
  _driveToward(veh, tx, tz, targetSpeed, dt, { brakeDist = 0, aggressive = false } = {}) {
    const c = veh.controls;
    const dx = tx - veh.pos.x, dz = tz - veh.pos.z;
    const dist = Math.hypot(dx, dz);
    const desired = Math.atan2(dx, dz);
    const diff = angleTo(veh.heading, desired);
    c.steer = clamp(diff * (aggressive ? 2.1 : 1.6), -1, 1);
    c.handbrake = aggressive && Math.abs(diff) > 1.5 && Math.abs(veh.speed) > 14;
    let speed = targetSpeed;
    if (Math.abs(diff) > 0.55) speed = Math.min(speed, aggressive ? 13 : 8); // pelan saat belok tajam
    if (brakeDist > 0 && dist < brakeDist) speed = Math.min(speed, Math.max(0, (dist / brakeDist) * targetSpeed));
    const obstacle = this._obstacleAhead(veh, aggressive ? 11 : 16, !aggressive);
    if (obstacle < 16) speed = Math.min(speed, Math.max(0, (obstacle - 6.5) * 0.95)); // jaga jarak, anti tumpang tindih
    const cur = veh.speed || 0;
    if (cur < speed - 0.4) { c.throttle = clamp(0.35 + (speed - cur) * 0.09, 0, 1); c.brake = 0; }
    else if (cur > speed + 1.2) { c.throttle = 0; c.brake = clamp((cur - speed) * 0.16, 0.15, 1); }
    else { c.throttle = speed > 0.5 ? 0.22 : 0; c.brake = speed <= 0.5 && cur > 0.4 ? 0.7 : 0; }
    c.nitro = aggressive && dist > 65 && Math.abs(diff) < 0.14 && state.wanted >= 4;
    return { dist, diff, obstacle, desiredSpeed: speed };
  }

  _stopVehicle(veh) {
    const c = veh.controls;
    c.throttle = 0; c.steer = 0; c.handbrake = false; c.nitro = false;
    c.brake = Math.abs(veh.speed || 0) > 0.4 ? 1 : 0;
  }

  // waypoint grid berikutnya untuk kendaraan yang mengikuti jalan (traffic & patroli)
  _nextRoadWaypoint(unit) {
    const veh = unit.veh;
    let heading = unit.roadHeading;
    const roll = Math.random();
    if (roll < 0.26) heading = wrapAngle(heading + Math.PI / 2);
    else if (roll < 0.52) heading = wrapAngle(heading - Math.PI / 2);
    // di tepi pulau paksa belok ke dalam
    const aheadX = veh.pos.x + fwdX(heading) * 130;
    const aheadZ = veh.pos.z + fwdZ(heading) * 130;
    if (Math.abs(aheadX) > 425 || Math.abs(aheadZ) > 425) {
      heading = wrapAngle(heading + (Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2));
      if (Math.abs(veh.pos.x + fwdX(heading) * 130) > 425 || Math.abs(veh.pos.z + fwdZ(heading) * 130) > 425) {
        heading = wrapAngle(heading + Math.PI);
      }
    }
    unit.roadHeading = heading;
    // snap ke persimpangan terdekat lalu keluar di lajur kanan arah baru
    const ix = nearestGrid(veh.pos.x), iz = nearestGrid(veh.pos.z);
    unit.target = {
      x: clamp(ix + fwdX(heading) * 118 + rightX(heading) * LANE, -432, 432),
      z: clamp(iz + fwdZ(heading) * 118 + rightZ(heading) * LANE, -432, 432),
    };
  }

  // ================= TRAFFIC =================
  _spawnTraffic(initial = false) {
    const pp = this.player.pos;
    let pt = this._roadPointNear(pp.x, pp.z, initial ? 30 : 70, initial ? 115 : 150);
    for (let tries = 0; tries < 6; tries++) { // jangan spawn menumpuk kendaraan lain
      const clear = this.vehicles.vehicles.every((v) => dist2D(v.pos.x, v.pos.z, pt.x, pt.z) > 17);
      if (clear) break;
      pt = this._roadPointNear(pp.x, pp.z, initial ? 30 : 70, initial ? 115 : 150);
    }
    const type = pick(TRAFFIC_TYPES);
    const veh = this.vehicles.spawn(type, pt.x, pt.z, pt.heading, { color: pick(PASTEL) });
    if (!veh) return null;
    veh.driver = 'ai';
    const unit = {
      veh, roadHeading: pt.heading, target: null,
      cruise: rand(10.5, 15), hornCd: rand(2, 9), blockedTimer: 0,
      stuckTimer: 0, reverseTimer: 0, deadTimer: 0, wasPlayerDriven: false,
    };
    this._nextRoadWaypoint(unit);
    // target pertama: lurus di lajur saat ini
    unit.target = { x: pt.x + fwdX(pt.heading) * 118, z: pt.z + fwdZ(pt.heading) * 118 };
    unit.roadHeading = pt.heading;
    this.traffic.push(unit);
    return unit;
  }

  _recycleTraffic(unit) {
    const pp = this.player.pos;
    let pt = this._roadPointNear(pp.x, pp.z, 75, 145);
    for (let tries = 0; tries < 6; tries++) {
      const clear = this.vehicles.vehicles.every((v) => v === unit.veh || dist2D(v.pos.x, v.pos.z, pt.x, pt.z) > 17);
      if (clear) break;
      pt = this._roadPointNear(pp.x, pp.z, 75, 145);
    }
    const veh = unit.veh;
    veh.pos.set(pt.x, this._ground(pt.x, pt.z), pt.z);
    veh.heading = pt.heading;
    veh.group.rotation.y = pt.heading;
    veh.speed = unit.cruise * 0.7;
    if (veh.repair) veh.repair();
    veh.driver = 'ai';
    unit.roadHeading = pt.heading;
    unit.target = { x: pt.x + fwdX(pt.heading) * 118, z: pt.z + fwdZ(pt.heading) * 118 };
    unit.blockedTimer = 0; unit.stuckTimer = 0; unit.reverseTimer = 0; unit.deadTimer = 0;
  }

  _updateTraffic(dt) {
    const pp = this.player.pos;
    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const unit = this.traffic[i];
      const veh = unit.veh;
      // pemain mencuri mobil traffic: lepas unit, spawn pengganti jauh
      if (veh.driver === 'player' || state.inVehicle === veh) {
        if (!unit.wasPlayerDriven) {
          unit.wasPlayerDriven = true;
          const witnessed = this.peds.some((p) => p.alive && dist2D(p.pos.x, p.pos.z, pp.x, pp.z) < 32)
            || this.police.some((u) => dist2D(u.veh.pos.x, u.veh.pos.z, pp.x, pp.z) < 45);
          if (witnessed && this._crimeCd <= 0) {
            this.addWanted(1); this._crimeCd = 4;
            bus.emit('toast', 'Ada saksi! Polisi mengejarmu!');
          }
        }
        this.traffic.splice(i, 1);
        this._spawnTraffic();
        continue;
      }
      const distPlayer = dist2D(veh.pos.x, veh.pos.z, pp.x, pp.z);
      if (veh.dead || veh.health <= 0) {
        this._stopVehicle(veh);
        unit.deadTimer += dt;
        if (unit.deadTimer > 18 || distPlayer > 200) {
          this.vehicles.remove(veh);
          this.traffic.splice(i, 1);
          this._spawnTraffic();
        }
        continue;
      }
      if (distPlayer > 195) { this._recycleTraffic(unit); continue; }

      unit.hornCd -= dt;
      if (unit.reverseTimer > 0) {
        // mundur keluar dari kemacetan/tembok
        unit.reverseTimer -= dt;
        veh.controls.throttle = -0.65;
        veh.controls.brake = 0;
        veh.controls.steer = unit.reverseSteer || 0.6;
        continue;
      }
      if (!unit.target || dist2D(veh.pos.x, veh.pos.z, unit.target.x, unit.target.z) < 9) {
        this._nextRoadWaypoint(unit);
      }
      const res = this._driveToward(veh, unit.target.x, unit.target.z, unit.cruise, dt);
      // terhalang lama -> klakson, lalu coba mundur & belok
      if (res.obstacle < 9 && Math.abs(veh.speed) < 1.2) {
        unit.blockedTimer += dt;
        if (unit.blockedTimer > 2.2 && unit.hornCd <= 0) {
          bus.emit('horn', { x: veh.pos.x, z: veh.pos.z });
          unit.hornCd = rand(4, 9);
        }
        if (unit.blockedTimer > 6) {
          unit.blockedTimer = 0;
          unit.reverseTimer = 1.1;
          unit.reverseSteer = Math.random() < 0.5 ? -0.7 : 0.7;
          this._nextRoadWaypoint(unit);
        }
      } else unit.blockedTimer = Math.max(0, unit.blockedTimer - dt * 2);
      // tersangkut bukan karena rintangan (nabrak gedung dsb)
      if (Math.abs(veh.speed) < 0.8 && res.obstacle > 12 && res.desiredSpeed > 4) {
        unit.stuckTimer += dt;
        if (unit.stuckTimer > 2.4) {
          unit.stuckTimer = 0;
          unit.reverseTimer = 1.2;
          unit.reverseSteer = Math.random() < 0.5 ? -0.8 : 0.8;
        }
      } else unit.stuckTimer = 0;
    }
    while (this.traffic.length < TRAFFIC_COUNT) this._spawnTraffic();
  }

  // ================= WANTED =================
  addWanted(n) {
    const before = state.wanted;
    state.wanted = clamp(state.wanted + (n || 0), 0, 5);
    if (n > 0) this._heatTimer = 0;
    if (state.wanted !== before) {
      bus.emit('wanted', state.wanted);
      if (before === 0 && state.wanted > 0) bus.emit('toast', 'Polisi mengejarmu! Kabur atau sembunyi!');
      if (state.wanted >= 3 && before < 3) bus.emit('toast', 'Polisi mulai menembak! Hati-hati!');
      if (state.wanted >= 5 && before < 5) bus.emit('toast', 'HELI POLISI DATANG! Kamu buronan nomor satu!');
    }
  }
  setWanted(n) {
    const before = state.wanted;
    state.wanted = clamp(Math.round(n || 0), 0, 5);
    this._heatTimer = 0;
    if (state.wanted !== before) bus.emit('wanted', state.wanted);
  }
  clearWanted() {
    if (state.wanted !== 0) { state.wanted = 0; bus.emit('wanted', 0); }
    state.wantedHeat = 0;
    this._heatTimer = 0;
    this.bustedMeter = 0;
    this._bustedWarned = false;
    for (const unit of this.police) if (unit.mode === 'chase' || unit.mode === 'roadblock') unit.mode = 'leave';
    for (const spike of this.spikes) this.scene.remove(spike.group);
    this.spikes.length = 0;
  }

  _updateWantedDecay(dt) {
    if (state.wanted <= 0) { state.wantedHeat = 0; return; }
    const pp = this.player.pos;
    let nearest = Infinity;
    for (const unit of this.police) {
      if (unit.mode === 'leave') continue;
      nearest = Math.min(nearest, dist2D(unit.veh.pos.x, unit.veh.pos.z, pp.x, pp.z));
    }
    const seen = nearest < 62 || this.police.some((u) => u.kind === 'heli' && u.mode === 'chase');
    const threshold = [0, 14, 20, 28, 38, 50][state.wanted] || 30;
    if (!seen && state.mode === 'playing') {
      this._heatTimer += dt;
      state.wantedHeat = clamp(this._heatTimer / threshold, 0, 1);
      if (this._heatTimer >= threshold) {
        this._heatTimer = 0;
        state.wantedHeat = 0;
        state.wanted = Math.max(0, state.wanted - 1);
        bus.emit('wanted', state.wanted);
        bus.emit('toast', state.wanted === 0
          ? 'Kamu lolos! Polisi kehilangan jejakmu.'
          : `Polisi kehilangan jejak... sisa ${state.wanted} bintang.`);
        if (state.wanted === 0) this.clearWanted();
      }
    } else {
      this._heatTimer = Math.max(0, this._heatTimer - dt * 2.5);
      state.wantedHeat = clamp(this._heatTimer / threshold, 0, 1);
    }
  }

  // ================= POLISI =================
  _desiredPolice() {
    switch (state.wanted) {
      case 0: return { police: 1, swat: 0, heli: 0 };   // 1 patroli keliling
      case 1: return { police: 1, swat: 0, heli: 0 };
      case 2: return { police: 2, swat: 0, heli: 0 };
      case 3: return { police: 3, swat: 0, heli: 0 };
      case 4: return { police: 3, swat: 1, heli: 0 };
      default: return { police: 3, swat: 2, heli: 1 };
    }
  }

  _spawnPoliceUnit(kind) {
    const pp = this.player.pos;
    const pt = this._roadPointNear(pp.x, pp.z, 78, 118);
    const type = kind === 'swat' ? 'swat' : kind === 'heli' ? 'heli' : 'police';
    const heading = Math.atan2(pp.x - pt.x, pp.z - pt.z);
    const veh = this.vehicles.spawn(type, pt.x, pt.z, heading, { police: true });
    if (!veh) return null;
    veh.driver = 'ai';
    if (kind === 'heli') veh.pos.y = 42;
    const unit = {
      veh, kind,
      mode: state.wanted > 0 ? 'chase' : 'patrol',
      roadHeading: pt.heading, target: null,
      stuckTimer: 0, reverseTimer: 0, reverseSteer: 0.7,
      shootCd: rand(0.8, 1.8), leaveTimer: 0, orbit: rand(0, Math.PI * 2),
      index: this.police.length,
    };
    if (unit.mode === 'patrol') {
      unit.target = { x: pt.x + fwdX(pt.heading) * 118, z: pt.z + fwdZ(pt.heading) * 118 };
    }
    this.police.push(unit);
    return unit;
  }

  _managePolice(dt) {
    const want = this._desiredPolice();
    const counts = { police: 0, swat: 0, heli: 0 };
    for (const u of this.police) if (u.mode !== 'leave') counts[u.kind]++;
    // spawn kekurangan (satu per ~0.8 dtk agar tidak muncul serentak)
    this._spawnCd = (this._spawnCd || 0) - dt;
    if (this._spawnCd <= 0) {
      for (const kind of ['police', 'swat', 'heli']) {
        if (counts[kind] < want[kind]) {
          if (this._spawnPoliceUnit(kind)) this._spawnCd = 0.8;
          break;
        }
      }
    }
    // kelebihan unit (wanted turun) -> pergi
    for (const kind of ['heli', 'swat', 'police']) {
      let excess = counts[kind] - want[kind];
      for (const u of this.police) {
        if (excess <= 0) break;
        if (u.kind === kind && u.mode !== 'leave' && u.mode !== 'roadblock') {
          u.mode = 'leave'; u.leaveTimer = 0; excess--;
        }
      }
    }
    // patroli berubah mengejar saat wanted naik, dan sebaliknya
    for (const u of this.police) {
      if (state.wanted > 0 && u.mode === 'patrol') u.mode = 'chase';
      if (state.wanted === 0 && u.mode === 'chase') { u.mode = 'patrol'; this._nextRoadWaypoint(u); }
    }
  }

  _spawnRoadblock() {
    const veh = state.inVehicle;
    if (!veh) return;
    const ahead = rand(95, 135);
    let cx = veh.pos.x + fwdX(veh.heading) * ahead;
    let cz = veh.pos.z + fwdZ(veh.heading) * ahead;
    // snap ke jalan terdekat searah pemain
    const vertical = Math.abs(fwdZ(veh.heading)) > Math.abs(fwdX(veh.heading));
    if (vertical) cx = nearestGrid(cx); else cz = nearestGrid(cz);
    cx = clamp(cx, -420, 420); cz = clamp(cz, -420, 420);
    const blockHeading = wrapAngle(veh.heading + Math.PI / 2);
    for (const side of [-1, 1]) {
      const x = cx + rightX(veh.heading) * side * 6.5;
      const z = cz + rightZ(veh.heading) * side * 6.5;
      const car = this.vehicles.spawn('police', x, z, blockHeading + (side > 0 ? Math.PI : 0), { police: true, parked: true });
      if (!car) continue;
      car.driver = 'ai';
      this.police.push({
        veh: car, kind: 'police', mode: 'roadblock', roadHeading: veh.heading, target: null,
        stuckTimer: 0, reverseTimer: 0, reverseSteer: 0.7, shootCd: rand(1, 2),
        leaveTimer: 0, orbit: 0, index: this.police.length, blockTimer: 34,
      });
    }
    // spike strip melintang di tengah jalan
    const g = new THREE.Group();
    box(g, 13, 0.07, 0.55, mat(0x17171c), 0, 0.05, 0);
    const spikeMat = mat(0xc9ccd6);
    for (let i = 0; i < 22; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 5), spikeMat);
      cone.position.set(-6.2 + i * 0.59, 0.2, 0);
      g.add(cone);
    }
    g.position.set(cx, this._ground(cx, cz) + 0.06, cz);
    g.rotation.y = wrapAngle(veh.heading + Math.PI / 2);
    this.scene.add(g);
    this.spikes.push({ group: g, x: cx, z: cz, timer: 34, armed: true });
    bus.emit('toast', 'ROADBLOCK di depan! Ada spike strip, awas banmu!');
  }

  _updateSpikes(dt) {
    for (let i = this.spikes.length - 1; i >= 0; i--) {
      const spike = this.spikes[i];
      spike.timer -= dt;
      const veh = state.inVehicle;
      if (spike.armed && veh && dist2D(veh.pos.x, veh.pos.z, spike.x, spike.z) < 4.2
        && Math.abs(veh.speed || 0) > 3 && veh.def && veh.def.kind !== 'heli') {
        spike.armed = false;
        veh.flatTires = true;
        bus.emit('spike', { x: spike.x, z: spike.z });
        bus.emit('toast', 'BAN KENA SPIKE STRIP! Handling ancur, cari Pay\'n\'Spray!');
        this.particles.spawn(veh.pos.x, veh.pos.y + 0.4, veh.pos.z,
          { count: 18, color: 0xffd76a, speed: 3, up: 2, life: 0.5 });
      }
      if (spike.timer <= 0 || dist2D(spike.x, spike.z, this.player.pos.x, this.player.pos.z) > 240) {
        this.scene.remove(spike.group);
        this.spikes.splice(i, 1);
      }
    }
  }

  _fireTracer(x1, y1, z1, x2, y2, z2) {
    const t = this._tracers[this._tracerCursor];
    this._tracerCursor = (this._tracerCursor + 1) % this._tracers.length;
    const attr = t.line.geometry.attributes.position;
    attr.setXYZ(0, x1, y1, z1);
    attr.setXYZ(1, x2, y2, z2);
    attr.needsUpdate = true;
    t.life = 0.09;
    t.line.material.opacity = 0.95;
    this.particles.spawn(x1, y1, z1, { count: 3, color: 0xffc94d, speed: 0.7, up: 0.4, life: 0.16, gravity: 0 });
  }

  _policeShoot(unit, dt) {
    unit.shootCd -= dt;
    if (unit.shootCd > 0 || state.mode !== 'playing' || state.health <= 0) return;
    const pp = this.player.pos;
    const veh = unit.veh;
    const dist = dist2D(veh.pos.x, veh.pos.z, pp.x, pp.z);
    const playerVeh = state.inVehicle;
    // wanted>=3 tembak pemain jalan kaki; SWAT/heli juga menembak kendaraan
    const canShootFoot = state.wanted >= 3 && !playerVeh && dist > 11 && dist < 48;
    const canShootVeh = state.wanted >= 4 && playerVeh && (unit.kind !== 'police') && dist > 14 && dist < 60;
    if (!canShootFoot && !canShootVeh) return;
    unit.shootCd = unit.kind === 'heli' ? rand(1.4, 2.2) : rand(0.85, 1.6);
    const muzzleY = veh.pos.y + (unit.kind === 'heli' ? 0.4 : 1.25);
    // akurasi turun bila pemain bergerak cepat / sprint
    const playerSpeed = playerVeh ? Math.abs(playerVeh.speed || 0) : this.player.speed;
    const hitChance = clamp(0.42 - playerSpeed * 0.016 - dist * 0.002, 0.08, 0.45);
    const hit = Math.random() < hitChance;
    const spread = hit ? 0.25 : rand(0.9, 2.4);
    const tx = pp.x + rand(-spread, spread);
    const tz = pp.z + rand(-spread, spread);
    const ty = pp.y + rand(0.5, 1.5);
    this._fireTracer(veh.pos.x, muzzleY, veh.pos.z, tx, ty, tz);
    bus.emit('gunshot', { x: veh.pos.x, z: veh.pos.z, police: true });
    if (hit) {
      if (canShootVeh) playerVeh.damage(rand(2.5, 5));
      else this.damagePlayer(rand(4, 8));
    } else {
      this.particles.spawn(tx, Math.max(0.2, ty - 0.6), tz, { count: 5, color: 0xe8c877, speed: 1.2, up: 1.4, life: 0.4 });
    }
  }

  _updatePoliceUnit(unit, dt) {
    const veh = unit.veh;
    const pp = this.player.pos;
    const distPlayer = dist2D(veh.pos.x, veh.pos.z, pp.x, pp.z);
    if (veh.dead || veh.health <= 0) return false; // dibersihkan pemanggil

    if (unit.mode === 'leave') {
      unit.leaveTimer += dt;
      if (unit.kind === 'heli') {
        veh.controls.up = 1; veh.controls.down = 0;
        veh.controls.throttle = 0.7; veh.controls.steer = 0;
        veh.controls.yaw = 0;
      } else {
        const awayX = veh.pos.x + (veh.pos.x - pp.x);
        const awayZ = veh.pos.z + (veh.pos.z - pp.z);
        this._driveToward(veh, awayX, awayZ, 17, dt);
      }
      return !(unit.leaveTimer > 9 || distPlayer > 190);
    }

    if (unit.mode === 'patrol') {
      if (distPlayer > 230) { // patroli pindah ke ring kota dekat pemain
        const pt = this._roadPointNear(pp.x, pp.z, 95, 175);
        veh.pos.set(pt.x, this._ground(pt.x, pt.z), pt.z);
        veh.heading = pt.heading; veh.group.rotation.y = pt.heading;
        veh.speed = 9; unit.roadHeading = pt.heading;
        unit.target = { x: pt.x + fwdX(pt.heading) * 118, z: pt.z + fwdZ(pt.heading) * 118 };
        return true;
      }
      if (!unit.target || dist2D(veh.pos.x, veh.pos.z, unit.target.x, unit.target.z) < 9) {
        this._nextRoadWaypoint(unit);
      }
      this._driveToward(veh, unit.target.x, unit.target.z, 11.5, dt);
      return true;
    }

    if (unit.mode === 'roadblock') {
      this._stopVehicle(veh);
      unit.blockTimer -= dt;
      // pemain sudah dekat/lewat: ikut mengejar
      if (distPlayer < 30 || unit.blockTimer <= 0) {
        if (state.wanted > 0) unit.mode = 'chase';
        else { unit.mode = 'leave'; unit.leaveTimer = 0; }
      }
      this._policeShoot(unit, dt);
      return true;
    }

    // ---- mode chase ----
    if (unit.kind === 'heli') {
      unit.orbit += dt * 0.22;
      const hoverX = pp.x + Math.sin(unit.orbit) * 17;
      const hoverZ = pp.z + Math.cos(unit.orbit) * 17;
      const targetY = Math.max(30, pp.y + 27);
      // vektor ke titik hover dalam ruang lokal heli
      const dx = hoverX - veh.pos.x, dz = hoverZ - veh.pos.z;
      const localF = dx * fwdX(veh.heading) + dz * fwdZ(veh.heading);
      const localR = dx * rightX(veh.heading) + dz * rightZ(veh.heading);
      veh.controls.throttle = clamp(localF * 0.035, -1, 1);
      veh.controls.steer = clamp(localR * 0.035, -1, 1);
      veh.controls.brake = 0; veh.controls.handbrake = false; veh.controls.nitro = false;
      veh.controls.up = veh.pos.y < targetY - 1.6 ? 1 : 0;
      veh.controls.down = veh.pos.y > targetY + 1.6 ? 1 : 0;
      veh.controls.yaw = clamp(angleTo(veh.heading, Math.atan2(pp.x - veh.pos.x, pp.z - veh.pos.z)) * 1.4, -1, 1);
      // spotlight mengikuti pemain
      this._heliSpot.position.set(veh.pos.x, veh.pos.y - 0.6, veh.pos.z);
      this._heliSpotTarget.position.set(pp.x, pp.y + 0.6, pp.z);
      this._heliSpot.intensity = 260;
      const height = Math.max(6, veh.pos.y - pp.y);
      this._spotCone.visible = true;
      this._spotCone.scale.set(1, height, 1);
      this._spotCone.position.set((veh.pos.x + pp.x) / 2, pp.y + height / 2, (veh.pos.z + pp.z) / 2);
      this._spotCone.lookAt(veh.pos.x, veh.pos.y, veh.pos.z);
      this._spotCone.rotateX(-Math.PI / 2);
      this._policeShoot(unit, dt);
      return true;
    }

    // kendaraan darat mengejar
    if (unit.reverseTimer > 0) {
      unit.reverseTimer -= dt;
      veh.controls.throttle = -0.8;
      veh.controls.brake = 0;
      veh.controls.steer = unit.reverseSteer;
      veh.controls.handbrake = false;
      return true;
    }
    const playerVeh = state.inVehicle;
    let tx = pp.x, tz = pp.z;
    let topSpeed = unit.kind === 'swat' ? 30 : 34;
    if (state.wanted === 1) topSpeed = 24;
    if (playerVeh) {
      // PIT: incar sisi belakang kendaraan pemain, sisi bergantian per unit
      const side = unit.index % 2 === 0 ? 1 : -1;
      const aggressive = state.wanted >= 2;
      const back = aggressive ? -2.1 : -6.5;
      const lat = aggressive ? side * 2.3 : side * 1.2;
      tx = playerVeh.pos.x + fwdX(playerVeh.heading) * back + rightX(playerVeh.heading) * lat
        + fwdX(playerVeh.heading) * (playerVeh.speed || 0) * 0.22;
      tz = playerVeh.pos.z + fwdZ(playerVeh.heading) * back + rightZ(playerVeh.heading) * lat
        + fwdZ(playerVeh.heading) * (playerVeh.speed || 0) * 0.22;
      topSpeed = Math.max(topSpeed, Math.abs(playerVeh.speed || 0) + 7);
    } else {
      // pemain jalan kaki: formasi menyebar, berhenti di dekat pemain untuk busted
      const lat = (unit.index - 1) * 3.2;
      tx = pp.x + rightX(veh.heading) * lat;
      tz = pp.z + rightZ(veh.heading) * lat;
      if (distPlayer < 9) topSpeed = Math.min(topSpeed, 7);
    }
    const brakeDist = playerVeh ? 0 : 7;
    const res = this._driveToward(veh, tx, tz, topSpeed, dt, { brakeDist, aggressive: true });
    // ram pemain jalan kaki yang nekat: damage + terpental (bukan wanted 1 yang sopan)
    if (!playerVeh && distPlayer < 2.1 && Math.abs(veh.speed) > 8 && state.wanted >= 2) {
      this.damagePlayer(12);
      const a = Math.atan2(pp.x - veh.pos.x, pp.z - veh.pos.z);
      this.player.vel.x += Math.sin(a) * 10;
      this.player.vel.z += Math.cos(a) * 10;
      this.player.velY = 4.5; this.player.onGround = false;
      veh.speed *= 0.55;
    }
    // stuck recovery
    if (Math.abs(veh.speed) < 1.4 && res.desiredSpeed > 5 && distPlayer > 10) {
      unit.stuckTimer += dt;
      if (unit.stuckTimer > 1.3) {
        unit.stuckTimer = 0;
        unit.reverseTimer = 1.0;
        unit.reverseSteer = angleTo(veh.heading, Math.atan2(pp.x - veh.pos.x, pp.z - veh.pos.z)) > 0 ? -0.8 : 0.8;
      }
    } else unit.stuckTimer = 0;
    // unit tertinggal sangat jauh: respawn di jalan dekat pemain
    if (distPlayer > 260) {
      const pt = this._roadPointNear(pp.x, pp.z, 85, 120);
      veh.pos.set(pt.x, this._ground(pt.x, pt.z), pt.z);
      veh.heading = Math.atan2(pp.x - pt.x, pp.z - pt.z);
      veh.group.rotation.y = veh.heading;
      veh.speed = 16;
    }
    this._policeShoot(unit, dt);
    return true;
  }

  _updatePolice(dt) {
    this._managePolice(dt);
    // roadblock berkala saat wanted>=3 dan pemain melaju kencang
    this._roadblockTimer -= dt;
    const playerVeh = state.inVehicle;
    if (state.wanted >= 3 && playerVeh && Math.abs(playerVeh.speed || 0) > 9
      && playerVeh.def && playerVeh.def.kind === 'car' && this._roadblockTimer <= 0) {
      this._roadblockTimer = rand(20, 30);
      this._spawnRoadblock();
    }
    let heliActive = false;
    for (let i = this.police.length - 1; i >= 0; i--) {
      const unit = this.police[i];
      const keep = this._updatePoliceUnit(unit, dt);
      if (unit.kind === 'heli' && unit.mode === 'chase') heliActive = true;
      if (!keep) {
        if (!unit.veh.dead) this.vehicles.remove(unit.veh);
        this.police.splice(i, 1);
      }
    }
    if (!heliActive) {
      this._heliSpot.intensity = 0;
      this._spotCone.visible = false;
    }
    // sirene: jarak unit terdekat untuk audio main
    this._sirenTimer -= dt;
    if (this._sirenTimer <= 0) {
      this._sirenTimer = 0.3;
      let nearest = Infinity;
      for (const u of this.police) {
        if (u.mode === 'chase' || u.mode === 'roadblock') {
          nearest = Math.min(nearest, dist2D(u.veh.pos.x, u.veh.pos.z, this.player.pos.x, this.player.pos.z));
        }
      }
      bus.emit('siren', { dist: nearest, active: nearest < 160 });
    }
    this._updateSpikes(dt);
    this._updateBusted(dt);
  }

  _updateBusted(dt) {
    if (state.wanted <= 0 || state.mode !== 'playing' || state.health <= 0) {
      this.bustedMeter = Math.max(0, this.bustedMeter - dt * 0.6);
      return;
    }
    const pp = this.player.pos;
    let pressure = 0;
    for (const unit of this.police) {
      if (unit.kind === 'heli' || unit.mode !== 'chase') continue;
      const d = dist2D(unit.veh.pos.x, unit.veh.pos.z, pp.x, pp.z);
      if (!state.inVehicle) {
        // jalan kaki: polisi dekat & pelan (atau pemain diam) -> meter naik
        if (d < 8 && (Math.abs(unit.veh.speed) < 5 || this.player.speed < 1.6)) {
          pressure = Math.max(pressure, 1 - d / 10);
        }
      } else if (Math.abs(state.inVehicle.speed || 0) < 1.2 && d < 7) {
        pressure = Math.max(pressure, (1 - d / 9) * 0.45); // dikepung saat berhenti
      }
    }
    if (this.player.swimming) pressure *= 0.35;
    if (pressure > 0) {
      this.bustedMeter = clamp(this.bustedMeter + dt * 0.34 * pressure * (0.8 + state.wanted * 0.12), 0, 1);
      if (this.bustedMeter > 0.45 && !this._bustedWarned) {
        this._bustedWarned = true;
        bus.emit('toast', 'Polisi mau menangkapmu! KABUR SEKARANG!');
      }
    } else {
      this.bustedMeter = Math.max(0, this.bustedMeter - dt * 0.45);
      if (this.bustedMeter < 0.15) this._bustedWarned = false;
    }
    if (this.bustedMeter >= 1 && !this._bustedEmitted) {
      this._bustedEmitted = true;
      this.bustedMeter = 0;
      this.clearWanted();
      bus.emit('playerBusted');
    }
  }

  // ================= TARGET TEMBAKAN =================
  getTargets() {
    const targets = [];
    for (const ped of this.peds) {
      if (!ped.alive) continue;
      if (!ped._target) {
        ped._target = {
          pos: ped.center, radius: 0.55, kind: 'ped', ref: ped,
          damage: (n) => this._damagePed(ped, n, true, this.player.pos.x, this.player.pos.z),
        };
      }
      targets.push(ped._target);
    }
    for (const veh of this.vehicles.vehicles) {
      if (veh.dead || veh === state.inVehicle) continue;
      const kind = (veh.def && veh.def.kind) || 'car';
      if (!veh._entTarget) {
        veh._entTarget = {
          pos: new THREE.Vector3(), radius: 2.1, kind: 'vehicle', ref: veh,
          damage: (n) => {
            veh.damage(n);
            const isPolice = this.police.some((u) => u.veh === veh);
            if (isPolice && this._crimeCd <= 0) { this.addWanted(1); this._crimeCd = 5; }
          },
        };
      }
      const t = veh._entTarget;
      t.radius = kind === 'heli' ? 3.2 : kind === 'boat' ? 2.7 : kind === 'moto' ? 1.1
        : veh.type === 'swat' ? 2.7 : 2.1;
      t.pos.set(veh.pos.x, veh.pos.y + (kind === 'heli' ? 1.2 : 0.75), veh.pos.z);
      targets.push(t);
    }
    return targets;
  }

  // ================= UPDATE UTAMA =================
  update(dt, ctx = {}) {
    dt = Math.min(dt || 0, 0.05);
    if (dt <= 0) return;
    this.time += dt;
    this._crimeCd = Math.max(0, this._crimeCd - dt);
    this._updatePlayer(dt, ctx);
    this._updatePeds(dt);
    this._updateTraffic(dt);
    this._updatePolice(dt);
    this._updateWantedDecay(dt);
    this._updatePickups(dt);
    this.particles.update(dt);
    for (const t of this._tracers) {
      if (t.life > 0) {
        t.life -= dt;
        t.line.material.opacity = Math.max(0, t.life / 0.09) * 0.95;
      }
    }
  }
}
