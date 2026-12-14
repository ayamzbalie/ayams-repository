// AYAM KOTA 3D — missions.js
// MissionManager: 8 misi story (stage machine goto/collect/deliver/destroy/race/escape,
// heist multi-stage), taxi driver, vigilante, 15 stunt jumps, 25 Ayam Emas.
// API: class MissionManager{ constructor(scene,save); active; update(dt,ctx); start(id);
//        startTaxi(); startVigilante(); cancel(); updateMarkers(dt) }
// ctx update: {playerPos, inVehicle, vehicleType, speed, airborne?, onGround?,
//              addMoney(n,alasan), setWaypoint(x,z), clearWaypoint(), extraTargets:[],
//              vehicles? (VehicleManager untuk vigilante)}
// Target destroy dibuat sendiri di sini & didaftarkan ke ctx.extraTargets tiap frame.
import * as THREE from 'three';
import { MISSION_DEFS, STUNT_JUMPS, GOLDEN_AYAM, bus, state, clamp, dist2D, formatMoney, rand } from './config.js';

const TAXI_DESTINATIONS = [
  { x: 360, z: -240, name: 'East Beach' }, { x: 0, z: -300, name: 'Rumah Sakit Umum' },
  { x: 120, z: 0, name: 'Toko Senjata' }, { x: 240, z: -120, name: 'Klub Malam Garuda' },
  { x: -240, z: -240, name: 'Dealer Mobil' }, { x: 0, z: 120, name: 'Studio Game' },
  { x: -360, z: 330, name: 'Bandara' }, { x: 300, z: 300, name: 'Pelabuhan' },
  { x: 640, z: -80, name: 'Palm Island' }, { x: -120, z: -120, name: 'Downtown' },
  { x: 360, z: 120, name: 'Beachfront Avenue' }, { x: -240, z: 120, name: 'Bengkel Cat' },
];
const SPEAKERS = ['Bos Ayam', 'Sari', 'Rudi', 'Coco', 'Pak Danu'];
// Warna marker: kuning hangat wajar ala penanda misi klasik, bukan mencolok.
const MARKER_COLOR = 0xffc94d;
const OBJECTIVE_COLOR = 0xffb52e;

function markerMat(color, opacity = 0.5) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide,
  });
}

// Main membuat MissionManager baru tiap start/import save. Tanpa pembersihan,
// marker+ayam+handler bus manager lama menumpuk di scene (lag + dobel).
const _managerByScene = new WeakMap();

export class MissionManager {
  constructor(scene, save) {
    const prev = scene ? _managerByScene.get(scene) : null;
    if (prev && prev !== this) prev._dispose();
    this.scene = scene;
    this._disposed = false;
    this.save = (save && typeof save === 'object') ? save : {};
    if (!Array.isArray(this.save.missionsDone)) this.save.missionsDone = [];
    if (!Array.isArray(this.save.stuntsDone)) this.save.stuntsDone = [];
    if (!Array.isArray(this.save.ayamFound)) this.save.ayamFound = [];
    this.active = null;             // {kind:'story'|'taxi'|'vigilante', def, stageIndex, stage, timeLeft, ...}
    this.time = 0;
    this.startCooldown = 0;         // cegah auto-start ulang sesaat setelah selesai/batal
    this.slowmoTimer = 0;
    this._ctx = null;
    this._extraTargetsRef = null;
    this._ownedTargets = [];        // target destroy milik misi aktif
    this._stageObjects = [];        // mesh sementara stage (pickup, checkpoint, dll)
    this._waypointTimer = 0;

    // Deteksi stunt.
    this._airTime = 0;
    this._airStart = null;          // {x,z, stuntIndex}
    this._prevY = null;
    this._prevPos = new THREE.Vector3();

    this._buildMarkers();
    this._buildGoldenAyam();
    this._buildObjectiveMarker();
    if (scene) _managerByScene.set(scene, this);

    this._onDead = () => { if (!this._disposed && this.active) this._fail('Kamu tumbang, misi gagal, bos.'); };
    this._onBusted = () => { if (!this._disposed && this.active) this._fail('Ketangkep polisi, misi gagal, bos.'); };
    bus.on('playerDead', this._onDead);
    bus.on('playerBusted', this._onBusted);
  }

  // Lepas semua objek scene + handler milik manager ini (dipanggil saat diganti manager baru).
  _dispose() {
    if (this._disposed) return;
    this._disposed = true;
    if (bus.off) { bus.off('playerDead', this._onDead); bus.off('playerBusted', this._onBusted); }
    if (this.active && this.active.kind === 'vigilante') this._releaseCriminal();
    if (this.active && this.active.passenger) this.scene.remove(this.active.passenger);
    for (const mk of this.markers || []) this.scene.remove(mk.group);
    for (const a of this.ayam || []) this.scene.remove(a.group);
    if (this.objectiveMarker) this.scene.remove(this.objectiveMarker.group);
    this._clearStageObjects();
    this.active = null;
  }

  // ================= marker misi tersedia =================
  _buildMarkers() {
    this.markers = [];
    const defs = Array.isArray(MISSION_DEFS) ? MISSION_DEFS : [];
    defs.forEach((def) => {
      const group = new THREE.Group();
      const color = MARKER_COLOR;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 15, 14, 1, true), markerMat(color, 0.1));
      pillar.position.y = 7.5; group.add(pillar);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.09, 8, 32), markerMat(color, 0.85));
      ring.rotation.x = Math.PI / 2; ring.position.y = 1.25; group.add(ring);
      const icon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.6),
        new THREE.MeshStandardMaterial({ color: 0x2a1c08, emissive: color, emissiveIntensity: 1.4, roughness: 0.3 }));
      icon.position.y = 3.1; group.add(icon);
      // Tanpa PointLight: 8 lampu dinamis marker membebani shader semua material.
      group.position.set(def.x || 0, 1, def.z || 0);
      this.scene.add(group);
      this.markers.push({ def, group, pillar, ring, icon, color });
    });
  }

  _buildObjectiveMarker() {
    const group = new THREE.Group();
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 16, 14, 1, true), markerMat(OBJECTIVE_COLOR, 0.12));
    pillar.position.y = 8; group.add(pillar);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.11, 8, 36), markerMat(OBJECTIVE_COLOR, 0.9));
    ring.rotation.x = Math.PI / 2; ring.position.y = 1.3; group.add(ring);
    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.9, 1.8, 4),
      new THREE.MeshStandardMaterial({ color: 0x221a00, emissive: OBJECTIVE_COLOR, emissiveIntensity: 1.6, roughness: 0.3 }));
    arrow.rotation.x = Math.PI; arrow.position.y = 4.6; group.add(arrow);
    group.visible = false;
    this.scene.add(group);
    this.objectiveMarker = { group, pillar, ring, arrow };
  }

  _showObjective(x, z, color = OBJECTIVE_COLOR) {
    const m = this.objectiveMarker;
    m.group.position.set(x, 1, z);
    m.group.visible = true;
    m.pillar.material.color.setHex(color);
    m.ring.material.color.setHex(color);
    m.arrow.material.emissive.setHex(color);
  }

  _hideObjective() { this.objectiveMarker.group.visible = false; }

  updateMarkers(dt) {
    const p = this._ctx && this._ctx.playerPos;
    for (const mk of this.markers) {
      const done = this.save.missionsDone.includes(mk.def.id);
      const isActive = this.active && this.active.kind === 'story' && this.active.def.id === mk.def.id;
      const dist = p ? dist2D(p.x, p.z, mk.def.x, mk.def.z) : 0;
      mk.group.visible = !done && !isActive && dist < 340; // cull marker jauh
      if (!mk.group.visible || dist > 170) continue; // animasi hanya yang dekat
      mk.icon.rotation.y += dt * 2.2;
      mk.icon.position.y = 3.1 + Math.sin(this.time * 2.4 + mk.def.x) * 0.3;
      const pulse = 1 + Math.sin(this.time * 3.2) * 0.08;
      mk.ring.scale.set(pulse, pulse, 1);
      mk.pillar.material.opacity = 0.09 + Math.sin(this.time * 2) * 0.03;
    }
    const om = this.objectiveMarker;
    if (om.group.visible) {
      om.arrow.rotation.y += dt * 3;
      om.arrow.position.y = 4.6 + Math.sin(this.time * 3.4) * 0.4;
      const pulse = 1 + Math.sin(this.time * 4) * 0.1;
      om.ring.scale.set(pulse, pulse, 1);
    }
  }

  // Marker HUD: [{x,z,kind}]
  getMarkers() {
    const out = [];
    for (const mk of this.markers) {
      if (!this.save.missionsDone.includes(mk.def.id)) out.push({ x: mk.def.x, z: mk.def.z, kind: 'mission' });
    }
    if (this.active && this.active.target) out.push({ x: this.active.target.x, z: this.active.target.z, kind: 'objective' });
    return out;
  }

  nearestAvailable(pos, maxDist = 5) {
    if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.z)) return null;
    let best = null, bd = maxDist;
    for (const mk of this.markers) {
      if (this.save.missionsDone.includes(mk.def.id)) continue;
      const d = dist2D(pos.x, pos.z, mk.def.x, mk.def.z);
      if (d < bd) { bd = d; best = mk.def; }
    }
    return best;
  }

  // ================= Ayam Emas =================
  _buildGoldenAyam() {
    this.ayam = [];
    const gold = new THREE.MeshStandardMaterial({ color: 0xffc21f, roughness: 0.22, metalness: 0.95, emissive: 0x664d00, emissiveIntensity: 0.55 });
    const goldDark = new THREE.MeshStandardMaterial({ color: 0xd99a12, roughness: 0.3, metalness: 0.9, emissive: 0x4d3800, emissiveIntensity: 0.4 });
    const red = new THREE.MeshStandardMaterial({ color: 0xe62e4d, roughness: 0.5, emissive: 0x660011, emissiveIntensity: 0.7 });
    const list = Array.isArray(GOLDEN_AYAM) ? GOLDEN_AYAM : [];
    list.forEach((spot, i) => {
      const group = new THREE.Group();
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.5, 10),
        new THREE.MeshStandardMaterial({ color: 0x2a2d3a, roughness: 0.6, metalness: 0.4 }));
      pedestal.position.y = 0.25; group.add(pedestal);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 6, 20), markerMat(MARKER_COLOR, 0.85));
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.52; group.add(ring);
      const bird = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 9), gold);
      body.scale.set(0.9, 0.95, 1.15); body.position.y = 0.55; bird.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 9), gold);
      head.position.set(0, 1.02, 0.34); bird.add(head);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 10), goldDark);
      beak.rotation.x = Math.PI / 2; beak.position.set(0, 1.0, 0.62); bird.add(beak);
      for (let c = 0; c < 3; c++) {
        const comb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), red);
        comb.position.set(0, 1.26, 0.22 + c * 0.13); bird.add(comb);
      }
      const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), red);
      wattle.position.set(0, 0.84, 0.5); bird.add(wattle);
      for (const sx of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 7), goldDark);
        wing.scale.set(0.35, 0.8, 1.05); wing.position.set(sx * 0.36, 0.58, -0.02);
        wing.rotation.z = sx * 0.35; bird.add(wing);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 8), goldDark);
        leg.position.set(sx * 0.16, 0.17, 0.05); bird.add(leg);
      }
      for (let t = 0; t < 3; t++) {
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 8), gold);
        tail.position.set((t - 1) * 0.14, 0.82, -0.42);
        tail.rotation.x = -0.85; tail.rotation.z = (t - 1) * 0.35; bird.add(tail);
      }
      bird.position.y = 0.5;
      group.add(bird);
      const y = spot.y != null ? spot.y : 1;
      group.position.set(spot.x, y, spot.z);
      const found = this.save.ayamFound.includes(i);
      group.visible = false; // dinyalakan _updateAyam hanya bila dekat (25 grup x ~15 mesh)
      this.scene.add(group);
      this.ayam.push({ index: i, group, bird, ring, x: spot.x, z: spot.z, y, found });
    });
  }

  _updateAyam(dt, ctx) {
    const p = ctx.playerPos;
    for (const a of this.ayam) {
      if (a.found) { a.group.visible = false; continue; }
      const d = dist2D(p.x, p.z, a.x, a.z);
      a.group.visible = d < 190; // cull: yang jauh tidak digambar sama sekali
      if (d > 160) continue; // hemat: tidak animasi yang jauh
      a.bird.rotation.y += dt * 1.8;
      a.bird.position.y = 0.5 + Math.sin(this.time * 2.6 + a.index) * 0.09;
      const pulse = 1 + Math.sin(this.time * 4 + a.index) * 0.12;
      a.ring.scale.set(pulse, pulse, 1);
      if (d < 2.5 && Math.abs((p.y || 0) - a.y) < 4.5) {
        a.found = true;
        a.group.visible = false;
        if (!this.save.ayamFound.includes(a.index)) this.save.ayamFound.push(a.index);
        const total = this.save.ayamFound.length;
        let reward = 100;
        if (total === 10) reward += 1000;
        if (total === 25) reward += 5000;
        this._pay(ctx, reward, 'Ayam Emas');
        bus.emit('collectAyam', total);
        if (state && state.stats) state.stats.ayam = total;
        bus.emit('toast', total >= 25
          ? `🐔 AYAM EMAS LENGKAP 25/25! Legenda kota, bos! +${formatMoney(reward)}`
          : `🐔 Ayam Emas ${total}/25 ketemu! +${formatMoney(reward)}`);
        bus.emit('pickup', { kind: 'ayam', total });
      }
    }
  }

  // ================= util pembayaran / objektif =================
  _pay(ctx, amount, reason) {
    if (ctx && ctx.addMoney) {
      try { ctx.addMoney(amount, reason); } catch (e) { console.error('[missions] addMoney error:', e); }
    } else bus.emit('money', amount, reason);
  }

  _objective(text) {
    if (state) state.objective = text;
    bus.emit('objective', text);
  }

  _dialog(name, text) { bus.emit('dialog', { name, text }); }

  _setWaypoint(ctx, x, z) {
    if (ctx && ctx.setWaypoint) { try { ctx.setWaypoint(x, z); } catch (e) { console.error('[missions] setWaypoint error:', e); } }
  }
  _clearWaypoint(ctx) {
    if (ctx && ctx.clearWaypoint) { try { ctx.clearWaypoint(); } catch (e) { console.error('[missions] clearWaypoint error:', e); } }
  }

  // ================= misi story =================
  start(id) {
    if (this.active) { bus.emit('toast', 'Selesaikan misi yang lagi jalan dulu, bos!'); return false; }
    const def = (MISSION_DEFS || []).find((m) => m.id === id);
    if (!def || !Array.isArray(def.stages) || def.stages.length === 0) return false;
    if (this.save.missionsDone.includes(id)) { bus.emit('toast', 'Misi itu udah beres, bos.'); return false; }
    this.active = {
      kind: 'story', def, stageIndex: -1, stage: null, timeLeft: 0,
      target: null, collectLeft: 0, raceIndex: 0, checkpoints: [], hadWanted: false,
    };
    this._dialog(SPEAKERS[0], def.desc || `Gas kerjain: ${def.title}`);
    bus.emit('toast', `📋 Misi baru: ${def.title} (hadiah ${formatMoney(def.reward || 0)})`);
    this._nextStage();
    return true;
  }

  _nextStage() {
    const a = this.active;
    if (!a) return;
    this._clearStageObjects();
    a.stageIndex++;
    const stages = a.def.stages || [];
    if (a.stageIndex >= stages.length) { this._completeStory(); return; }
    const stage = stages[a.stageIndex];
    a.stage = stage;
    a.timeLeft = stage.timeLimit || 0;
    a.hadWanted = false;
    a.target = { x: stage.x ?? a.def.x, z: stage.z ?? a.def.z };
    const label = stage.label || a.def.title;
    this._objective(label);
    this._dialog(stage.speaker || SPEAKERS[a.stageIndex % SPEAKERS.length], stage.dialog || label);
    if (stage.type === 'destroy') this._spawnDestroyTargets(stage);
    else if (stage.type === 'collect') this._spawnCollectibles(stage);
    else if (stage.type === 'race') this._setupRace(stage);
    else if (stage.type === 'escape') {
      const labelStars = /bintang\s*(\d)/i.exec(stage.label || '');
      const want = stage.wanted ?? stage.setWanted ?? (labelStars ? parseInt(labelStars[1], 10) : 3);
      if (want > 0 && (state ? state.wanted : 0) < want) {
        bus.emit('crime', want); // entities menaikkan wanted
        a.hadWanted = true;
      }
      a.escapeGrace = 2.5; // beri waktu wanted naik dulu sebelum cek lolos
      this._showObjective(a.target.x, a.target.z, 0xe4572e);
    } else {
      this._showObjective(a.target.x, a.target.z, stage.type === 'deliver' ? 0x7fae4c : OBJECTIVE_COLOR);
    }
    if (a.target) this._setWaypoint(this._ctx, a.target.x, a.target.z);
  }

  _completeStory() {
    const a = this.active;
    const def = a.def;
    this._cleanupActive();
    if (!this.save.missionsDone.includes(def.id)) this.save.missionsDone.push(def.id);
    this._pay(this._ctx, def.reward || 0, def.title);
    this._objective('');
    this._dialog('Bos Ayam', `Kerja bagus, bos! ${def.title} beres. Duitnya udah masuk.`);
    bus.emit('toast', `🏆 Misi selesai: ${def.title} +${formatMoney(def.reward || 0)}`);
    bus.emit('missionDone', def);
    this.startCooldown = 3;
    const total = this.save.missionsDone.length;
    const all = (MISSION_DEFS || []).length;
    if (all && total >= all) bus.emit('toast', '👑 SEMUA MISI STORY BERES! Kamu raja kota sekarang, bos!');
  }

  _fail(reason) {
    if (!this.active) return;
    const title = this.active.kind === 'story' ? this.active.def.title
      : this.active.kind === 'taxi' ? 'Taxi Driver' : 'Vigilante';
    this._cleanupActive();
    this._objective('');
    bus.emit('toast', `❌ ${title} gagal. ${reason || ''}`);
    this.startCooldown = 4;
  }

  cancel() {
    if (!this.active) return false;
    const title = this.active.kind === 'story' ? this.active.def.title
      : this.active.kind === 'taxi' ? 'Taxi Driver' : 'Vigilante';
    // Vigilante: lepas kendaraan penjahat.
    if (this.active.kind === 'vigilante') this._releaseCriminal();
    if (this.active.kind === 'taxi') this._removePassenger();
    this._cleanupActive();
    this._objective('');
    bus.emit('toast', `Misi ${title} dibatalkan. Santuy, bisa coba lagi nanti.`);
    this.startCooldown = 3;
    return true;
  }

  _cleanupActive() {
    this._clearStageObjects();
    this._hideObjective();
    this._clearWaypoint(this._ctx);
    this.active = null;
  }

  _clearStageObjects() {
    for (const o of this._stageObjects) this.scene.remove(o);
    this._stageObjects = [];
    // Lepas target destroy dari extraTargets.
    if (this._extraTargetsRef) {
      for (let i = this._extraTargetsRef.length - 1; i >= 0; i--) {
        if (this._ownedTargets.includes(this._extraTargetsRef[i])) this._extraTargetsRef.splice(i, 1);
      }
    }
    for (const t of this._ownedTargets) if (t.ref && t.ref.group) this.scene.remove(t.ref.group);
    this._ownedTargets = [];
    if (this.active) { this.active.checkpoints = []; }
  }

  // ---- stage: destroy (tong peledak / kendaraan musuh statis) ----
  _spawnDestroyTargets(stage) {
    const cx = stage.x ?? 0, cz = stage.z ?? 0;
    // Heuristik dari label config: mobil/barikade -> kendaraan musuh, sisanya tong peledak.
    const label = (stage.label || '').toLowerCase();
    const isVehicle = /mobil|barikade|kendaraan|patroli|swat/.test(label);
    const kind = stage.targetKind || (isVehicle ? 'vehicle' : 'barrel');
    const count = Math.max(1, Math.min(6, stage.count || (kind === 'vehicle' ? (/barikade/.test(label) ? 2 : 1) : 3)));
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + rand(-0.3, 0.3);
      const dist = count === 1 ? 0 : rand(6, 13);
      const x = cx + Math.cos(ang) * dist;
      const z = cz + Math.sin(ang) * dist;
      const ref = kind === 'vehicle' ? this._makeEnemyVehicle(x, z, ang) : this._makeBarrel(x, z);
      ref.health = stage.health || (kind === 'vehicle' ? 220 : 45);
      ref.maxHealth = ref.health;
      ref.dead = false;
      const target = {
        pos: ref.group.position, radius: kind === 'vehicle' ? 2.4 : 0.85,
        kind: kind === 'vehicle' ? 'vehicle' : 'prop', ref,
        damage: (n) => this._damageDestroyTarget(target, n),
      };
      ref.target = target;
      this._ownedTargets.push(target);
      this.scene.add(ref.group);
    }
    this._showObjective(cx, cz, 0xff5533);
    this._objective(`${stage.label || 'Hancurkan target'} (${this._ownedTargets.length} tersisa)`);
  }

  _makeBarrel(x, z) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.25, 14),
      new THREE.MeshStandardMaterial({ color: 0xc22e2e, roughness: 0.45, metalness: 0.5, emissive: 0x440000, emissiveIntensity: 0.6 }));
    body.position.y = 0.65; body.castShadow = true; group.add(body);
    for (const y of [0.25, 0.65, 1.05]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.035, 6, 20),
        new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5, metalness: 0.6 }));
      band.rotation.x = Math.PI / 2; band.position.y = y; group.add(band);
    }
    const skull = new THREE.Mesh(new THREE.OctahedronGeometry(0.2),
      new THREE.MeshStandardMaterial({ color: 0x221a00, emissive: MARKER_COLOR, emissiveIntensity: 1.6 }));
    skull.position.y = 1.65; group.add(skull);
    group.position.set(x, 1, z);
    return { group, skull };
  }

  _makeEnemyVehicle(x, z, heading) {
    const group = new THREE.Group();
    const paint = new THREE.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 0.35, metalness: 0.7 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.4, metalness: 0.5 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 4.6), paint);
    body.position.y = 0.62; body.castShadow = true; group.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.58, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x101820, roughness: 0.15, metalness: 0.8 }));
    cabin.position.set(0, 1.18, -0.15); cabin.castShadow = true; group.add(cabin);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.14, 4.62),
      new THREE.MeshStandardMaterial({ color: 0x331a08, emissive: 0xd96c2b, emissiveIntensity: 0.9 }));
    stripe.position.y = 0.45; group.add(stripe);
    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 14);
    for (const [wx, wz] of [[-0.85, 1.55], [0.85, 1.55], [-0.85, -1.55], [0.85, -1.55]]) {
      const w = new THREE.Mesh(wheelGeo, dark);
      w.rotation.z = Math.PI / 2; w.position.set(wx, 0.38, wz); group.add(w);
    }
    const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.4),
      new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff5533, emissiveIntensity: 2.4 }));
    marker.position.y = 2.6; group.add(marker);
    group.position.set(x, 1, z);
    group.rotation.y = heading;
    return { group, skull: marker, bodyMat: paint };
  }

  _damageDestroyTarget(target, n) {
    const ref = target && target.ref;
    if (!ref || ref.dead || !ref.group) return;
    ref.health -= Number(n) || 0;
    // Kedip merah saat kena. Material target unik per objek, jadi mutasi langsung
    // (clone per hit = alokasi + bocor material tiap tembakan).
    ref.group.traverse((o) => {
      if (o.material && o.material.emissive && o !== ref.skull) o.material.emissive.setHex(0x881111);
    });
    if (ref.health > 0) return;
    ref.dead = true;
    const p = ref.group.position;
    bus.emit('explosion', { x: p.x, y: p.y + 0.8, z: p.z, radius: target.kind === 'vehicle' ? 8 : 6, damage: 70 });
    // Rangka hangus tetap terlihat sebentar lalu hilang.
    ref.group.traverse((o) => {
      if (o.material && o.material.color) { o.material.color.setHex(0x1a1a1a); if (o.material.emissive) o.material.emissiveIntensity = 0.15; }
    });
    ref.group.rotation.z = target.kind === 'vehicle' ? 0.12 : 1.35;
    ref.group.position.y = 0.75;
    if (ref.skull) ref.skull.visible = false;
    const left = this._ownedTargets.filter((t) => !t.ref.dead).length;
    bus.emit('toast', left > 0 ? `💥 Target hancur! ${left} lagi, bos!` : '💥 Semua target hancur!');
    if (this.active && this.active.stage) {
      this._objective(`${this.active.stage.label || 'Hancurkan target'} (${left} tersisa)`);
    }
  }

  // ---- stage: collect ----
  _spawnCollectibles(stage) {
    const count = Math.max(1, Math.min(12, stage.count || 1));
    const cx = stage.x ?? 0, cz = stage.z ?? 0;
    this.active.collectLeft = count;
    this.active.collectItems = [];
    for (let i = 0; i < count; i++) {
      const x = count === 1 ? cx : cx + Math.cos(i * 2.4) * rand(4, 14);
      const z = count === 1 ? cz : cz + Math.sin(i * 2.4) * rand(4, 14);
      const group = new THREE.Group();
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.6, 0.85),
        new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.8 }));
      crate.castShadow = true; group.add(crate);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.9),
        new THREE.MeshStandardMaterial({ color: 0x2a1c08, emissive: MARKER_COLOR, emissiveIntensity: 1.4 }));
      glow.position.y = 0.2; group.add(glow);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 10, 12, 1, true), markerMat(MARKER_COLOR, 0.12));
      pillar.position.y = 5; group.add(pillar);
      group.position.set(x, 1.55, z);
      this.scene.add(group);
      this._stageObjects.push(group);
      this.active.collectItems.push({ group, x, z, taken: false });
    }
    const first = this.active.collectItems[0];
    this.active.target = { x: first.x, z: first.z };
    this._showObjective(first.x, first.z, MARKER_COLOR);
  }

  // ---- stage: race ----
  _setupRace(stage) {
    const a = this.active;
    let points = stage.checkpoints;
    if (!Array.isArray(points) || points.length < 1) {
      // Config: tiap stage race = 1 checkpoint di (x,z) stage itu; urutan stage = rute.
      points = [{ x: stage.x ?? 0, z: stage.z ?? 0 }];
    }
    a.checkpoints = points;
    a.raceIndex = 0;
    a.timeLeft = stage.timeLimit || Math.max(45, points.length * 22);
    this._showCheckpoint();
  }

  _showCheckpoint() {
    const a = this.active;
    // Hapus ring checkpoint lama.
    for (const o of this._stageObjects) this.scene.remove(o);
    this._stageObjects = [];
    const cp = a.checkpoints[a.raceIndex];
    if (!cp) return;
    a.target = { x: cp.x, z: cp.z };
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.22, 8, 32), markerMat(0xff8c3b, 0.85));
    ring.position.set(cp.x, 4.4, cp.z);
    this.scene.add(ring);
    this._stageObjects.push(ring);
    a.checkpointRing = ring;
    this._showObjective(cp.x, cp.z, 0xff8c3b);
    this._setWaypoint(this._ctx, cp.x, cp.z);
    this._objective(`${a.stage.label || 'Balapan!'} — checkpoint ${a.raceIndex + 1}/${a.checkpoints.length} · ${Math.ceil(a.timeLeft)} dtk`);
  }

  // ================= taxi driver =================
  startTaxi() {
    if (this.active) { bus.emit('toast', 'Selesaikan misi yang lagi jalan dulu, bos!'); return false; }
    const ctx = this._ctx;
    if (!ctx || !ctx.inVehicle || ctx.vehicleType !== 'taxi') {
      bus.emit('toast', '🚕 Butuh naik Taksi dulu buat jadi sopir, bos!');
      return false;
    }
    this.active = { kind: 'taxi', phase: 'pickup', level: 1, fares: 0, passenger: null, dest: null, timeLeft: 0, target: null };
    this._dialog('Dispatch Taksi', 'Ada penumpang nunggu, bos. Jemput yang sopan, antar yang ngebut!');
    this._spawnPassenger(ctx);
    return true;
  }

  _makePedMesh(color = 0xff8c42) {
    const g = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: 0xe8b088, roughness: 0.7 });
    const shirt = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x2c3550, roughness: 0.85 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.72, 0.3), shirt);
    torso.position.y = 1.12; torso.castShadow = true; g.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), skin);
    head.position.y = 1.72; head.castShadow = true; g.add(head);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.24, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: 0x222233, roughness: 0.7 }));
    cap.position.y = 1.9; g.add(cap);
    this._pedLimbs = this._pedLimbs || [];
    const limbs = [];
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.62, 0.15), shirt);
      arm.geometry.translate(0, -0.28, 0);
      arm.position.set(sx * 0.34, 1.42, 0); g.add(arm); limbs.push(arm);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.78, 0.19), pants);
      leg.geometry.translate(0, -0.36, 0);
      leg.position.set(sx * 0.14, 0.78, 0); g.add(leg); limbs.push(leg);
    }
    g.userData.limbs = limbs;
    return g;
  }

  _spawnPassenger(ctx) {
    const a = this.active;
    const p = ctx.playerPos;
    const ang = rand(0, Math.PI * 2);
    const dist = rand(45, 90);
    const x = clamp(p.x + Math.cos(ang) * dist, -430, 430);
    const z = clamp(p.z + Math.sin(ang) * dist, -430, 430);
    const mesh = this._makePedMesh([0xc7511f, 0x3a6b4f, 0x8c2f39, 0xd9a441][a.level % 4]);
    mesh.position.set(x, 1, z);
    this.scene.add(mesh);
    a.passenger = mesh;
    a.phase = 'pickup';
    a.target = { x, z };
    a.timeLeft = 75;
    this._showObjective(x, z, MARKER_COLOR);
    this._setWaypoint(ctx, x, z);
    this._objective(`🚕 Jemput penumpang (level ${a.level}) — berhenti di dekatnya`);
  }

  _removePassenger() {
    if (this.active && this.active.passenger) {
      this.scene.remove(this.active.passenger);
      this.active.passenger = null;
    }
  }

  _updateTaxi(dt, ctx) {
    const a = this.active;
    if (!a.target) { this._spawnPassenger(ctx); return; }
    if (!ctx.inVehicle || ctx.vehicleType !== 'taxi') { this._fail('Kamu keluar dari taksi.'); return; }
    a.timeLeft -= dt;
    if (a.timeLeft <= 0) {
      bus.emit('toast', '⏰ Penumpang keburu kabur, bos! Cari yang lain.');
      this._removePassenger();
      a.level = Math.max(1, a.level - 1);
      this._spawnPassenger(ctx);
      return;
    }
    const p = ctx.playerPos;
    const speed = Math.abs(ctx.speed || 0);
    if (a.phase === 'pickup') {
      const m = a.passenger;
      if (m) {
        m.rotation.y = Math.atan2(p.x - m.position.x, p.z - m.position.z);
        const wave = Math.sin(this.time * 7) * 0.7; // lambaikan tangan
        const limbs = (m.userData && m.userData.limbs) || [];
        if (limbs[0]) limbs[0].rotation.z = -2.4 + wave;
        m.position.y = 1 + Math.abs(Math.sin(this.time * 5)) * 0.06;
      }
      const d = dist2D(p.x, p.z, a.target.x, a.target.z);
      if (d < 6 && speed < 2.5) {
        this._removePassenger();
        const dest = TAXI_DESTINATIONS[Math.floor(rand(0, TAXI_DESTINATIONS.length)) % TAXI_DESTINATIONS.length];
        a.dest = dest;
        a.phase = 'dropoff';
        a.target = { x: dest.x, z: dest.z };
        const trip = dist2D(p.x, p.z, dest.x, dest.z);
        a.tripDist = trip;
        a.timeLeft = clamp(trip / 11, 35, 150);
        a.timeTotal = a.timeLeft;
        this._showObjective(dest.x, dest.z, 0x7fae4c);
        this._setWaypoint(ctx, dest.x, dest.z);
        this._dialog('Penumpang', `Antar saya ke ${dest.name}, bos. Ngebut dikit boleh lah!`);
        this._objective(`🚕 Antar ke ${dest.name} — ${Math.ceil(a.timeLeft)} dtk`);
      } else if (d < 9 && speed >= 2.5) {
        this._objective('🚕 Berhenti dulu di dekat penumpang, bos!');
      }
    } else { // dropoff
      const d = dist2D(p.x, p.z, a.target.x, a.target.z);
      this._objective(`🚕 Antar ke ${a.dest ? a.dest.name : 'tujuan'} (${Math.round(d)}m) — ${Math.ceil(a.timeLeft)} dtk`);
      if (d < 7 && speed < 2.5) {
        const timeBonus = Math.round((a.timeLeft / Math.max(1, a.timeTotal)) * 120);
        const fare = Math.round(40 + a.tripDist * 1.1 + timeBonus + a.level * 15);
        a.fares++;
        this._pay(ctx, fare, 'Taxi Driver');
        bus.emit('toast', `🚕 Penumpang sampai! Ongkos +${formatMoney(fare)} (bonus waktu ${formatMoney(timeBonus)})`);
        this._dialog('Penumpang', 'Makasih bos, nyetirnya mantap!');
        if (a.fares % 5 === 0) {
          const bonus = 500 * a.level;
          this._pay(ctx, bonus, 'Bonus Taxi Driver');
          bus.emit('toast', `🎉 ${a.fares} penumpang terantar! Bonus ${formatMoney(bonus)}`);
        }
        a.level++;
        this._spawnPassenger(ctx);
      }
    }
  }

  // ================= vigilante =================
  startVigilante() {
    if (this.active) { bus.emit('toast', 'Selesaikan misi yang lagi jalan dulu, bos!'); return false; }
    const ctx = this._ctx;
    if (!ctx || !ctx.inVehicle || !(ctx.vehicleType === 'police' || ctx.vehicleType === 'swat')) {
      bus.emit('toast', '🚓 Butuh mobil Polisi/SWAT buat mode Vigilante, bos!');
      return false;
    }
    this.active = { kind: 'vigilante', level: 1, criminal: null, fallback: null, stopTimer: 0, timeLeft: 0, target: null };
    this._dialog('Radio Polisi', 'Ada penjahat kabur di kota. Lumpuhkan kendaraannya, bos!');
    this._spawnCriminal(ctx);
    return true;
  }

  _spawnCriminal(ctx) {
    const a = this.active;
    const p = ctx.playerPos;
    const ang = rand(0, Math.PI * 2);
    const x = clamp(p.x + Math.cos(ang) * rand(90, 140), -420, 420);
    const z = clamp(p.z + Math.sin(ang) * rand(90, 140), -420, 420);
    a.stopTimer = 0;
    a.timeLeft = 150;
    let veh = null;
    if (ctx.vehicles && ctx.vehicles.spawn) {
      const types = ['muscle', 'hypercar', 'suv'];
      try { veh = ctx.vehicles.spawn(types[a.level % types.length], x, z, rand(0, Math.PI * 2), {}); }
      catch (e) { console.error('[missions] spawn penjahat gagal:', e); veh = null; }
    }
    if (veh && veh.pos) {
      if (!veh.controls) veh.controls = { throttle: 0, steer: 0, brake: 0, handbrake: false, nitro: false, up: 0, down: 0, yaw: 0 };
      veh.driver = 'ai';
      veh.occupied = true;
      a.criminal = veh;
      a.fallback = null;
      a.target = { x: veh.pos.x, z: veh.pos.z };
    } else {
      // Fallback: kendaraan musuh sederhana buatan sendiri.
      const ref = this._makeEnemyVehicle(x, z, rand(0, Math.PI * 2));
      ref.health = 260; ref.maxHealth = 260; ref.dead = false;
      this.scene.add(ref.group);
      const target = {
        pos: ref.group.position, radius: 2.4, kind: 'vehicle', ref,
        damage: (n) => { ref.health -= n; },
      };
      ref.target = target;
      this._ownedTargets.push(target);
      a.fallback = { ref, heading: ref.group.rotation.y, speed: 0 };
      a.criminal = null;
      a.target = { x, z };
    }
    this._showObjective(a.target.x, a.target.z, 0xff5533);
    this._setWaypoint(ctx, a.target.x, a.target.z);
    this._objective(`🚓 Lumpuhkan mobil penjahat (level ${a.level}) — tabrak/tembak sampai berhenti`);
    bus.emit('toast', '🚓 Target penjahat muncul di peta, bos!');
  }

  _releaseCriminal() {
    const a = this.active;
    if (!a) return;
    if (a.criminal) { a.criminal.driver = null; a.criminal.occupied = false; a.criminal = null; }
    if (a.fallback) {
      this.scene.remove(a.fallback.ref.group);
      const t = a.fallback.ref.target;
      const i = this._ownedTargets.indexOf(t);
      if (i >= 0) this._ownedTargets.splice(i, 1);
      a.fallback = null;
    }
  }

  _criminalState() {
    const a = this.active;
    if (a.criminal && a.criminal.pos) {
      const v = a.criminal;
      return { x: v.pos.x, z: v.pos.z, health: v.health || 0, maxHealth: v.maxHealth || 100, speed: Math.abs(v.speed || 0), dead: !!v.dead };
    }
    if (a.fallback) {
      const f = a.fallback;
      return { x: f.ref.group.position.x, z: f.ref.group.position.z, health: f.ref.health, maxHealth: f.ref.maxHealth, speed: Math.abs(f.speed), dead: f.ref.health <= 0 };
    }
    return null;
  }

  _updateVigilante(dt, ctx) {
    const a = this.active;
    if (!ctx.inVehicle) { this._fail('Kamu keluar dari mobil polisi.'); return; }
    a.timeLeft -= dt;
    if (a.timeLeft <= 0) {
      bus.emit('toast', '⏰ Penjahat lolos, bos. Radio ngasih target baru.');
      this._releaseCriminal();
      a.level = Math.max(1, a.level - 1);
      this._spawnCriminal(ctx);
      return;
    }
    const p = ctx.playerPos;
    const cs = this._criminalState();
    if (!cs) { this._spawnCriminal(ctx); return; }

    // AI kabur: menjauhi pemain, belok ke jalan grid terdekat.
    const away = Math.atan2(cs.x - p.x, cs.z - p.z);
    const jitter = Math.sin(this.time * 0.7 + a.level) * 0.55;
    let desired = away + jitter;
    // Hindari keluar pulau: belok ke tengah bila dekat tepi.
    if (Math.abs(cs.x) > 400 || Math.abs(cs.z) > 400) desired = Math.atan2(-cs.x, -cs.z);
    if (a.criminal) {
      const v = a.criminal;
      if (!v.controls) v.controls = { throttle: 0, steer: 0, brake: 0, handbrake: false, nitro: false, up: 0, down: 0, yaw: 0 };
      let diff = desired - (v.heading || 0);
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      v.controls.throttle = cs.health / cs.maxHealth < 0.45 ? 0.75 : 1;
      v.controls.steer = clamp(diff * 1.6, -1, 1);
      v.controls.brake = false;
      v.controls.handbrake = Math.abs(diff) > 2.4;
      v.controls.nitro = dist2D(p.x, p.z, cs.x, cs.z) < 35 && a.level >= 3;
    } else if (a.fallback) {
      const f = a.fallback;
      let diff = desired - f.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      f.heading += clamp(diff, -1.6 * dt, 1.6 * dt);
      const maxSp = 24 + a.level * 2;
      f.speed = Math.min(maxSp, f.speed + 14 * dt);
      if (cs.health / cs.maxHealth < 0.4) f.speed = Math.min(f.speed, 9);
      f.ref.group.position.x += Math.sin(f.heading) * f.speed * dt;
      f.ref.group.position.z += Math.cos(f.heading) * f.speed * dt;
      f.ref.group.rotation.y = f.heading;
      if (f.ref.skull) f.ref.skull.rotation.y += dt * 4;
    }

    a.target = { x: cs.x, z: cs.z };
    this.objectiveMarker.group.position.set(cs.x, 1, cs.z);
    this._waypointTimer -= dt;
    if (this._waypointTimer <= 0) { this._waypointTimer = 0.6; this._setWaypoint(ctx, cs.x, cs.z); }
    const hpPct = Math.max(0, Math.round((cs.health / cs.maxHealth) * 100));
    this._objective(`🚓 Penjahat level ${a.level} — kondisi mobil ${hpPct}% · ${Math.ceil(a.timeLeft)} dtk`);

    const near = dist2D(p.x, p.z, cs.x, cs.z) < 13;
    if (cs.dead || cs.health / cs.maxHealth < 0.3 || (near && cs.speed < 2)) {
      a.stopTimer += dt;
      if (cs.dead || cs.health / cs.maxHealth < 0.3 || a.stopTimer > 2.5) {
        const reward = 300 + a.level * 200;
        this._pay(ctx, reward, 'Vigilante');
        bus.emit('toast', `🚓 Penjahat lumpuh! Bonus vigilante +${formatMoney(reward)}`);
        this._dialog('Radio Polisi', 'Target netral, bos. Ada laporan baru masuk...');
        this._releaseCriminal();
        a.level++;
        this._spawnCriminal(ctx);
      }
    } else {
      a.stopTimer = 0;
    }
  }

  // ================= stunt jumps =================
  _updateStunts(dt, ctx) {
    const p = ctx.playerPos;
    const speed = Math.abs(ctx.speed || 0);
    const airborne = ctx.airborne != null ? !!ctx.airborne
      : ctx.onGround != null ? !ctx.onGround
      : p.y > 2.1;
    if (airborne && speed > 9) {
      if (!this._airStart) {
        // Cari ramp terdekat saat mulai melayang.
        let best = -1, bd = 26;
        (STUNT_JUMPS || []).forEach((s, i) => {
          const d = dist2D(p.x, p.z, s.x, s.z);
          if (d < bd) { bd = d; best = i; }
        });
        this._airStart = { x: p.x, z: p.z, stuntIndex: best };
        this._airTime = 0;
        if (best >= 0 && !this.save.stuntsDone.includes(best)) {
          // Slow-mo dramatis saat meluncur dari ramp.
          bus.emit('slowmo', 0.35, 1.4);
          if (state) state.slowmo = 0.35;
          this.slowmoTimer = 1.4;
          bus.emit('toast', '🛹 STUNT JUMP! Melayang, bos!');
        }
      }
      this._airTime += dt;
    } else if (this._airStart) {
      // Mendarat.
      const start = this._airStart;
      const dist = dist2D(p.x, p.z, start.x, start.z);
      this._airStart = null;
      if (start.stuntIndex >= 0 && this._airTime > 0.65 && dist > 16) {
        const i = start.stuntIndex;
        if (!this.save.stuntsDone.includes(i)) {
          this.save.stuntsDone.push(i);
          const total = this.save.stuntsDone.length;
          const reward = 250 + Math.round(dist * 4);
          this._pay(ctx, reward, 'Stunt Jump');
          bus.emit('stunt', total);
          if (state && state.stats) state.stats.stunts = total;
          bus.emit('toast', `🛹 Stunt jump ${total}/${(STUNT_JUMPS || []).length} berhasil! Jarak ${Math.round(dist)}m +${formatMoney(reward)}`);
          if (total >= (STUNT_JUMPS || []).length) {
            this._pay(ctx, 5000, 'Semua Stunt Jump');
            bus.emit('toast', '👑 Semua stunt jump beres! Bonus $5,000, bos!');
          }
        } else {
          bus.emit('toast', `🛹 Stunt lagi! Jarak ${Math.round(dist)}m. Goks!`);
        }
      }
      this._airTime = 0;
    }
    if (this.slowmoTimer > 0) {
      // dt di sini sudah kena timescale; pakai langkah kasar agar slowmo tidak nyangkut.
      this.slowmoTimer -= dt / Math.max(0.1, state ? state.slowmo || 1 : 1);
      if (this.slowmoTimer <= 0 && state && state.slowmo === 0.35) state.slowmo = 1;
    }
  }

  // ================= update stage story =================
  _updateStory(dt, ctx) {
    const a = this.active;
    const stage = a.stage;
    if (!stage) return;
    const p = ctx.playerPos;
    if (a.timeLeft > 0) {
      a.timeLeft -= dt;
      if (a.timeLeft <= 0) { this._fail('Waktunya habis.'); return; }
      if (stage.type !== 'race') {
        this._objective(`${stage.label || a.def.title} — ${Math.ceil(a.timeLeft)} dtk`);
      }
    }
    const tx = a.target ? a.target.x : stage.x, tz = a.target ? a.target.z : stage.z;
    const d = dist2D(p.x, p.z, tx, tz);

    switch (stage.type) {
      case 'goto':
      case 'deliver': {
        const radius = stage.radius || 6;
        if (stage.requireVehicle && !ctx.inVehicle) {
          this._objective(`${stage.label} (butuh kendaraan, bos!)`);
          break;
        }
        if (d < radius) {
          bus.emit('toast', stage.type === 'deliver' ? '📦 Paket terkirim, bos!' : '📍 Sampai tujuan!');
          this._nextStage();
        }
        break;
      }
      case 'collect': {
        for (const item of a.collectItems || []) {
          if (item.taken) continue;
          item.group.rotation.y += dt * 2.4;
          item.group.position.y = 1.55 + Math.sin(this.time * 3 + item.x) * 0.12;
          if (dist2D(p.x, p.z, item.x, item.z) < 3) {
            item.taken = true;
            item.group.visible = false;
            a.collectLeft--;
            bus.emit('pickup', { kind: 'collect' });
            bus.emit('toast', a.collectLeft > 0 ? `📦 Keambil! ${a.collectLeft} lagi.` : '📦 Semua keambil!');
            const next = (a.collectItems || []).find((i) => !i.taken);
            if (next) {
              a.target = { x: next.x, z: next.z };
              this._showObjective(next.x, next.z, MARKER_COLOR);
              this._setWaypoint(ctx, next.x, next.z);
            }
          }
        }
        if (a.collectLeft <= 0) this._nextStage();
        break;
      }
      case 'destroy': {
        for (const t of this._ownedTargets) {
          if (t.ref.skull && !t.ref.dead) {
            t.ref.skull.rotation.y += dt * 3.5;
            t.ref.skull.position.y = (t.kind === 'vehicle' ? 2.6 : 1.65) + Math.sin(this.time * 3.5) * 0.15;
          }
        }
        if (this._ownedTargets.length && this._ownedTargets.every((t) => t.ref.dead)) {
          this._nextStage();
        }
        break;
      }
      case 'race': {
        if (!Array.isArray(a.checkpoints) || a.checkpoints.length === 0) { this._nextStage(); break; }
        if (a.checkpointRing) {
          a.checkpointRing.rotation.y += dt * 1.6;
          const pulse = 1 + Math.sin(this.time * 5) * 0.07;
          a.checkpointRing.scale.set(pulse, pulse, 1);
        }
        this._objective(`${stage.label || 'Balapan!'} — checkpoint ${a.raceIndex + 1}/${a.checkpoints.length} · ${Math.ceil(a.timeLeft)} dtk`);
        if (d < 6.5) {
          a.raceIndex++;
          bus.emit('pickup', { kind: 'checkpoint' });
          if (a.raceIndex >= a.checkpoints.length) {
            const bonus = Math.round(Math.max(0, a.timeLeft) * 8);
            if (bonus > 0) { this._pay(ctx, bonus, 'Bonus waktu balapan'); bus.emit('toast', `🏁 Finish! Bonus waktu +${formatMoney(bonus)}`); }
            this._nextStage();
          } else {
            a.timeLeft += stage.checkpointBonus || 12;
            bus.emit('toast', `🏁 Checkpoint ${a.raceIndex}/${a.checkpoints.length}! +${stage.checkpointBonus || 12} dtk`);
            this._showCheckpoint();
          }
          // (stage race tunggal: bonus waktu dihitung saat finish stage)
        }
        break;
      }
      case 'escape': {
        const wanted = state ? state.wanted : 0;
        if (wanted > 0) a.hadWanted = true;
        a.escapeGrace = Math.max(0, (a.escapeGrace || 0) - dt);
        if (a.escapeGrace <= 0 && a.hadWanted && wanted === 0) {
          bus.emit('toast', '😎 Lolos dari polisi, bos! Bersih lagi.');
          this._nextStage();
        } else if (!a.hadWanted && d < (stage.radius || 7)) {
          bus.emit('toast', '😎 Aman, bos. Polisi kehilangan jejak.');
          this._nextStage();
        } else {
          this._objective(wanted > 0
            ? `${stage.label || 'Kabur dari polisi!'} — wanted ${'★'.repeat(wanted)}, hilangin bintangmu!`
            : (stage.label || 'Menuju titik aman'));
        }
        break;
      }
      default: {
        if (d < 6) this._nextStage();
        break;
      }
    }
  }

  // ================= update utama =================
  update(dt, ctx = {}) {
    if (this._disposed) return;
    if (!ctx || typeof ctx !== 'object') ctx = {};
    dt = Math.min(Math.max(0, Number(dt) || 0), 0.05);
    this.time += dt;
    this._ctx = ctx;
    if (!ctx.playerPos || !Number.isFinite(ctx.playerPos.x) || !Number.isFinite(ctx.playerPos.z)) return;
    this.startCooldown = Math.max(0, this.startCooldown - dt);

    // Daftarkan target destroy/vigilante-fallback ke ctx.extraTargets.
    if (Array.isArray(ctx.extraTargets)) {
      this._extraTargetsRef = ctx.extraTargets;
      for (const t of this._ownedTargets) {
        if (!t.ref.dead && !ctx.extraTargets.includes(t)) ctx.extraTargets.push(t);
      }
      for (let i = ctx.extraTargets.length - 1; i >= 0; i--) {
        const t = ctx.extraTargets[i];
        if (this._ownedTargets.includes(t) && t.ref.dead) ctx.extraTargets.splice(i, 1);
      }
    }

    this.updateMarkers(dt);
    this._updateAyam(dt, ctx);
    this._updateStunts(dt, ctx);

    if (this.active) {
      if (this.active.kind === 'story') this._updateStory(dt, ctx);
      else if (this.active.kind === 'taxi') this._updateTaxi(dt, ctx);
      else if (this.active.kind === 'vigilante') this._updateVigilante(dt, ctx);
    } else if (this.startCooldown <= 0 && !ctx.inVehicle) {
      // Masuk pilar penanda misi = mulai misi.
      const def = this.nearestAvailable(ctx.playerPos, 3.2);
      if (def) this.start(def.id);
    }
  }
}
