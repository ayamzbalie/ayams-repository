// AYAM KOTA 3D — weapons.js
// 6 slot senjata: melee, hitscan (tracer/muzzle/impact/recoil), shotgun pellets,
// RPG proyektil + ledakan, reload, drive-by, model senjata di tangan.
// API: class WeaponManager{ constructor(scene); current; ammo; owned;
//   update(dt,ctx); switchTo(i); next(dir); give(id,ammo); canFire(); attachTo(handGroup); reload() }
// ctx update: {firing, aiming, origin:Vector3, direction:Vector3, targets:[{pos,radius,kind,ref,damage(n)}],
//              inVehicle, playerPos, onShoot(kind), heading?, speed?, reload?}
// ammo[id] = total peluru dimiliki (termasuk di magasin); magAmmo[id] = isi magasin saat ini.
import * as THREE from 'three';
import { WEAPON_DEFS, bus, state, clamp, rand } from './config.js';

const FALLBACK_DEFS = [
  { id: 'fists', name: 'Tangan Kosong', slot: 1, damage: 12, fireRate: 2.2, range: 2.2, mag: 0, reloadSec: 0, price: 0, ammoPrice: 0, auto: false, spread: 0, pellets: 1, explosive: false, melee: true },
  { id: 'pistol', name: 'Pistol 9mm', slot: 2, damage: 18, fireRate: 4, range: 90, mag: 12, reloadSec: 1.1, price: 400, ammoPrice: 50, auto: false, spread: 0.012, pellets: 1, explosive: false, melee: false },
  { id: 'smg', name: 'SMG Kompak', slot: 3, damage: 11, fireRate: 11, range: 70, mag: 32, reloadSec: 1.6, price: 1200, ammoPrice: 120, auto: true, spread: 0.035, pellets: 1, explosive: false, melee: false },
  { id: 'shotgun', name: 'Shotgun Pompa', slot: 4, damage: 9, fireRate: 1.1, range: 35, mag: 6, reloadSec: 2.4, price: 900, ammoPrice: 100, auto: false, spread: 0.07, pellets: 8, explosive: false, melee: false },
  { id: 'rifle', name: 'Rifle Serbu', slot: 5, damage: 26, fireRate: 7, range: 160, mag: 30, reloadSec: 2.0, price: 2500, ammoPrice: 200, auto: true, spread: 0.008, pellets: 1, explosive: false, melee: false },
  { id: 'rpg', name: 'Peluncur Roket', slot: 6, damage: 120, fireRate: 0.7, range: 140, mag: 1, reloadSec: 2.8, price: 6000, ammoPrice: 800, auto: false, spread: 0.004, pellets: 1, explosive: true, melee: false },
];

function defs() {
  const src = Array.isArray(WEAPON_DEFS) && WEAPON_DEFS.length ? WEAPON_DEFS : FALLBACK_DEFS;
  // Normalisasi: pastikan 6 slot urut slot 1..6 dan semua field ada.
  const byId = {};
  for (const d of src) byId[d.id] = d;
  return FALLBACK_DEFS.map((fb) => {
    const merged = { ...fb, ...(byId[fb.id] || {}) };
    if (!merged.name || /vice|leonida|neon/i.test(merged.name)) merged.name = fb.name;
    return merged;
  })
    .sort((a, b) => (a.slot || 99) - (b.slot || 99));
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _burstColor = new THREE.Color();

export class WeaponManager {
  constructor(scene) {
    this.scene = scene;
    this.defs = defs();
    this.current = 0;                       // index ke this.defs
    this.owned = { fists: true };
    this.ammo = {};                         // total peluru per id
    this.magAmmo = {};                      // isi magasin per id
    for (const d of this.defs) { this.ammo[d.id] = 0; this.magAmmo[d.id] = 0; }
    this.cooldown = 0;
    this.reloading = 0;                     // sisa detik reload, 0 = tidak reload
    this.reloadTotal = 0;
    this.prevFiring = false;
    this.inVehicle = false;
    this.crimeTimer = 0;
    this.toastTimer = 0;
    this.swingTimer = 0;                    // animasi ayunan melee / recoil model
    this.swingSide = 1;
    this.handGroup = null;
    this.models = {};                       // id -> Group model di tangan
    this.muzzles = {};                      // id -> Object3D ujung laras
    this.projectiles = [];
    this._lastTargets = [];
    this._lastPlayerPos = new THREE.Vector3();
    this._buildEffects();
  }

  get def() {
    const i = Number.isFinite(this.current) ? Math.min(Math.max(0, this.current | 0), this.defs.length - 1) : 0;
    return this.defs[i];
  }
  get currentId() { return this.def.id; }

  // ---------- kepemilikan / amunisi ----------
  give(id, ammo = 0) {
    const d = this.defs.find((w) => w.id === id);
    if (!d) return false;
    const wasOwned = !!this.owned[id];
    this.owned[id] = true;
    if (!d.melee) {
      this.ammo[id] = (this.ammo[id] || 0) + Math.max(0, Math.floor(Number(ammo) || 0));
      if (this.magAmmo[id] <= 0) this._loadMag(d);
    }
    if (!wasOwned && this.def.melee && !d.melee) this.switchTo(this.defs.indexOf(d));
    else this._refreshModel();
    return true;
  }

  // Sinkron dari save {weapons:{id:{owned,ammo}}, currentWeapon}
  loadFromSave(save) {
    if (!save) return;
    this.owned = { fists: true };
    for (const d of this.defs) { this.ammo[d.id] = 0; this.magAmmo[d.id] = 0; }
    const w = (save.weapons && typeof save.weapons === 'object') ? save.weapons : {};
    for (const d of this.defs) {
      const e = w[d.id];
      if (e && e.owned) {
        this.owned[d.id] = true;
        this.ammo[d.id] = Math.max(0, Math.floor(e.ammo || 0));
        this._loadMag(d);
      }
    }
    let idx = 0;
    if (typeof save.currentWeapon === 'string') idx = this.defs.findIndex((d) => d.id === save.currentWeapon);
    else if (typeof save.currentWeapon === 'number') idx = save.currentWeapon;
    if (!Number.isFinite(idx) || idx < 0 || idx >= this.defs.length || !this.owned[this.defs[idx].id]) idx = 0;
    this.current = idx;
    this.reloading = 0; this.cooldown = 0;
    this._refreshModel();
    this._syncState();
  }

  writeToSave(save) {
    if (!save) return save;
    save.weapons = save.weapons || {};
    for (const d of this.defs) {
      save.weapons[d.id] = { owned: !!this.owned[d.id], ammo: d.melee ? 0 : (this.ammo[d.id] || 0) };
    }
    save.currentWeapon = this.currentId;
    return save;
  }

  _loadMag(d) {
    if (d.melee || !d.mag) { this.magAmmo[d.id] = 0; return; }
    this.magAmmo[d.id] = Math.min(d.mag, this.ammo[d.id] || 0);
  }

  reserveAmmo(id = this.currentId) {
    const d = this.defs.find((w) => w.id === id);
    if (!d || d.melee) return Infinity;
    return Math.max(0, (this.ammo[id] || 0) - (this.magAmmo[id] || 0));
  }

  ammoText() {
    const d = this.def;
    if (d.melee) return '∞';
    return `${this.magAmmo[d.id] || 0} / ${this.reserveAmmo(d.id)}`;
  }

  // ---------- ganti senjata ----------
  switchTo(i) {
    let idx = i;
    if (typeof i === 'string') idx = this.defs.findIndex((d) => d.id === i);
    if (!Number.isFinite(idx) || idx < 0 || idx >= this.defs.length) return false;
    const d = this.defs[idx];
    if (!this.owned[d.id]) {
      if (this.toastTimer <= 0) { bus.emit('toast', `${d.name} belum punya, bos. Mampir toko senjata dulu!`); this.toastTimer = 1.2; }
      return false;
    }
    if (idx === this.current) return true;
    this.current = idx;
    this.reloading = 0;
    this.cooldown = Math.max(this.cooldown, 0.22); // jeda angkat senjata
    this.swingTimer = 0;
    this._refreshModel();
    this._syncState();
    bus.emit('weaponSwitch', { id: d.id, name: d.name, index: idx });
    return true;
  }

  next(dir = 1) {
    if (!Number.isFinite(dir) || dir === 0) dir = 1;
    dir = dir > 0 ? 1 : -1;
    const n = this.defs.length;
    for (let step = 1; step <= n; step++) {
      const idx = ((this.current + dir * step) % n + n) % n;
      if (this.owned[this.defs[idx].id]) return this.switchTo(idx);
    }
    return false;
  }

  _syncState() { if (state) state.weaponIndex = this.current; }

  canFire() {
    const d = this.def;
    if (!this.owned[d.id]) return false;
    if (this.cooldown > 0 || this.reloading > 0) return false;
    if (this.inVehicle && !(d.id === 'pistol' || d.id === 'smg')) return false; // drive-by
    if (d.melee) return true;
    return (this.magAmmo[d.id] || 0) > 0;
  }

  reload() {
    const d = this.def;
    if (d.melee || this.reloading > 0) return false;
    if ((this.magAmmo[d.id] || 0) >= d.mag) return false;
    if (this.reserveAmmo(d.id) <= 0) {
      if (this.toastTimer <= 0) { bus.emit('toast', `Peluru ${d.name} habis total, bos!`); this.toastTimer = 1.5; }
      return false;
    }
    this.reloading = d.reloadSec || 1.2;
    this.reloadTotal = this.reloading;
    bus.emit('reload', { id: d.id, sec: this.reloading });
    return true;
  }

  _finishReload() {
    const d = this.def;
    const need = d.mag - (this.magAmmo[d.id] || 0);
    const take = Math.min(need, this.reserveAmmo(d.id));
    this.magAmmo[d.id] = (this.magAmmo[d.id] || 0) + take;
    bus.emit('toast', `${d.name} siap lagi (${this.ammoText()})`);
  }

  // ---------- model senjata di tangan ----------
  attachTo(handGroup) {
    this.handGroup = handGroup || null;
    if (!handGroup) return;
    for (const d of this.defs) {
      if (!this.models[d.id]) this.models[d.id] = this._buildModel(d);
      if (this.models[d.id].parent !== handGroup) handGroup.add(this.models[d.id]);
    }
    this._refreshModel();
  }

  _refreshModel() {
    for (const d of this.defs) {
      const m = this.models[d.id];
      if (m) m.visible = d.id === this.currentId;
    }
  }

  _buildModel(d) {
    const g = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x22242a, roughness: 0.45, metalness: 0.75 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x8a919c, roughness: 0.3, metalness: 0.9 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x7a4a22, roughness: 0.8, metalness: 0.05 });
    const accent = new THREE.MeshStandardMaterial({ color: 0x2a1c08, emissive: 0xd98a2b, emissiveIntensity: 0.85, roughness: 0.4 });
    const box = (w, h, l, mat, x = 0, y = 0, z = 0, rx = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat);
      m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m;
    };
    const cyl = (r, l, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 12), mat);
      m.rotation.x = Math.PI / 2; m.position.set(x, y, z); g.add(m); return m;
    };
    // Konvensi kontrak: model menghadap +Z, laras ke +Z.
    if (d.id === 'fists') {
      // Tongkat baseball di tangan (melee selain tinju kosong).
      const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.02, 0.72, 10), wood);
      bat.position.set(0, 0.1, 0.22); bat.rotation.x = 1.15; g.add(bat);
      box(0.05, 0.05, 0.05, accent, 0, -0.02, 0.02);
    } else if (d.id === 'pistol') {
      box(0.045, 0.07, 0.24, dark, 0, 0.03, 0.1);
      box(0.04, 0.13, 0.06, dark, 0, -0.06, 0.0, 0.25);
      box(0.012, 0.03, 0.012, accent, 0, 0.085, 0.21);
    } else if (d.id === 'smg') {
      box(0.055, 0.09, 0.46, dark, 0, 0.02, 0.16);
      cyl(0.018, 0.16, steel, 0, 0.03, 0.46);
      box(0.04, 0.2, 0.055, dark, 0, -0.13, 0.14, 0.15);
      box(0.04, 0.11, 0.05, dark, 0, -0.07, -0.02, 0.3);
      box(0.06, 0.02, 0.3, accent, 0, 0.075, 0.16);
    } else if (d.id === 'shotgun') {
      cyl(0.026, 0.62, steel, 0, 0.035, 0.26);
      cyl(0.02, 0.5, dark, 0, -0.015, 0.22);
      box(0.055, 0.07, 0.16, wood, 0, -0.02, 0.3);          // pump
      box(0.05, 0.09, 0.24, wood, 0, -0.03, -0.14, 0.18);   // popor
      box(0.045, 0.08, 0.12, dark, 0, 0.0, 0.02);
    } else if (d.id === 'rifle') {
      box(0.05, 0.085, 0.72, dark, 0, 0.02, 0.24);
      cyl(0.016, 0.2, steel, 0, 0.03, 0.68);
      box(0.04, 0.22, 0.06, dark, 0, -0.14, 0.18, 0.28);    // magasin lengkung
      box(0.045, 0.1, 0.22, dark, 0, -0.01, -0.16, 0.1);    // popor
      cyl(0.028, 0.14, dark, 0, 0.1, 0.2);                   // scope
      box(0.055, 0.018, 0.4, accent, 0, 0.07, 0.3);
    } else if (d.id === 'rpg') {
      cyl(0.075, 0.95, new THREE.MeshStandardMaterial({ color: 0x3d4a2f, roughness: 0.6, metalness: 0.3 }), 0, 0.06, 0.18);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.075, 0.18, 14, 1, true), dark);
      cone.rotation.x = Math.PI / 2; cone.position.set(0, 0.06, -0.36); g.add(cone);
      box(0.04, 0.14, 0.05, dark, 0, -0.08, 0.28, 0.2);
      box(0.04, 0.11, 0.05, dark, 0, -0.06, -0.05, 0.3);
      box(0.02, 0.09, 0.02, steel, 0, 0.17, 0.42);
      box(0.16, 0.02, 0.02, accent, 0, 0.14, 0.1);
    }
    const muzzle = new THREE.Object3D();
    const muzzleZ = { fists: 0.5, pistol: 0.24, smg: 0.56, shotgun: 0.6, rifle: 0.8, rpg: 0.68 }[d.id] || 0.4;
    muzzle.position.set(0, d.id === 'rpg' ? 0.06 : 0.035, muzzleZ);
    g.add(muzzle);
    this.muzzles[d.id] = muzzle;
    g.position.set(0, 0, 0.04);
    return g;
  }

  _muzzleWorld(fallback) {
    const mz = this.muzzles[this.currentId];
    if (mz && this.handGroup) { mz.getWorldPosition(_v3); return _v3; }
    return fallback;
  }

  // ---------- efek: tracer, partikel, muzzle flash, selongsong ----------
  _buildEffects() {
    // Tracer: box tipis aditif yang direntangkan dari laras ke titik kena.
    this.tracers = [];
    const tracerGeo = new THREE.BoxGeometry(0.035, 0.035, 1);
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const m = new THREE.Mesh(tracerGeo, mat);
      m.visible = false; m.frustumCulled = false;
      this.scene.add(m);
      this.tracers.push({ mesh: m, life: 0, maxLife: 0.07 });
    }
    this.tracerIdx = 0;

    // Partikel impact/asap: satu Points pool.
    const N = 420;
    this.pCount = N;
    this.pPos = new Float32Array(N * 3);
    this.pCol = new Float32Array(N * 3);
    this.pVel = new Float32Array(N * 3);
    this.pLife = new Float32Array(N);
    this.pGrav = new Float32Array(N);
    for (let i = 0; i < N; i++) this.pPos[i * 3 + 1] = -100;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.22, vertexColors: true, transparent: true, opacity: 0.95,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    }));
    this.points.frustumCulled = false;
    this.scene.add(this.points);
    this.pIdx = 0;

    // Muzzle flash: sprite radial prosedural + satu PointLight singkat.
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const cx = cv.getContext('2d');
    const grad = cx.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,230,1)');
    grad.addColorStop(0.35, 'rgba(255,190,80,0.9)');
    grad.addColorStop(1, 'rgba(255,90,20,0)');
    cx.fillStyle = grad; cx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(cv);
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.flash.scale.set(0.9, 0.9, 1);
    this.flash.visible = false;
    this.scene.add(this.flash);
    this.flashLife = 0;
    this.flashLight = new THREE.PointLight(0xffb45e, 0, 18, 1.8);
    this.flashLight.visible = false; // lampu mati tidak boleh ikut dihitung shader
    this.scene.add(this.flashLight);

    // Selongsong terpental.
    this.shells = [];
    const shellGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.045, 6);
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xd8a83c, roughness: 0.35, metalness: 0.85 });
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(shellGeo, shellMat);
      m.visible = false; this.scene.add(m);
      this.shells.push({ mesh: m, vel: new THREE.Vector3(), rot: new THREE.Vector3(), life: 0 });
    }
    this.shellIdx = 0;
  }

  _spawnTracer(from, to, color = 0xffd27a) {
    const t = this.tracers[this.tracerIdx++ % this.tracers.length];
    const len = from.distanceTo(to);
    if (len < 0.5) return;
    t.mesh.visible = true;
    t.mesh.material.color.setHex(color);
    t.mesh.material.opacity = 0.95;
    t.mesh.position.copy(from).add(to).multiplyScalar(0.5);
    t.mesh.scale.set(1, 1, len);
    t.mesh.lookAt(to);
    t.life = t.maxLife;
  }

  _burst(pos, count, colorHex, speed, life, gravity = -9, up = 0.4) {
    const c = _burstColor.setHex(colorHex);
    for (let n = 0; n < count; n++) {
      const i = this.pIdx++ % this.pCount;
      const i3 = i * 3;
      this.pPos[i3] = pos.x; this.pPos[i3 + 1] = pos.y; this.pPos[i3 + 2] = pos.z;
      const th = rand(0, Math.PI * 2), ph = rand(-1, 1);
      const sp = speed * rand(0.3, 1);
      this.pVel[i3] = Math.cos(th) * sp;
      this.pVel[i3 + 1] = ph * sp * up + speed * 0.25;
      this.pVel[i3 + 2] = Math.sin(th) * sp;
      const jitter = rand(0.7, 1.15);
      this.pCol[i3] = c.r * jitter; this.pCol[i3 + 1] = c.g * jitter; this.pCol[i3 + 2] = c.b * jitter;
      this.pLife[i] = life * rand(0.5, 1.15);
      this.pGrav[i] = gravity;
    }
  }

  _muzzleFlash(pos, scale = 1) {
    this.flash.position.copy(pos);
    const s = rand(0.7, 1.1) * scale;
    this.flash.scale.set(s, s, 1);
    this.flash.material.rotation = rand(0, Math.PI * 2);
    this.flash.material.opacity = 1;
    this.flash.visible = true;
    this.flashLife = 0.055;
    this.flashLight.position.copy(pos);
    this.flashLight.intensity = 26 * scale;
    this.flashLight.visible = true;
  }

  _ejectShell(from, dir) {
    const s = this.shells[this.shellIdx++ % this.shells.length];
    s.mesh.visible = true;
    s.mesh.position.copy(from);
    _v1.set(dir.z, 0, -dir.x).normalize(); // kanan pemain
    s.vel.copy(_v1).multiplyScalar(rand(1.2, 2.0));
    s.vel.y = rand(1.8, 2.8);
    s.rot.set(rand(-14, 14), rand(-14, 14), rand(-14, 14));
    s.life = 0.9;
  }

  _updateEffects(dt) {
    for (const t of this.tracers) {
      if (t.life <= 0) continue;
      t.life -= dt;
      t.mesh.material.opacity = Math.max(0, 0.95 * (t.life / t.maxLife));
      if (t.life <= 0) t.mesh.visible = false;
    }
    if (this.flashLife > 0) {
      this.flashLife -= dt;
      const f = Math.max(0, this.flashLife / 0.055);
      this.flash.material.opacity = f;
      this.flashLight.intensity = 26 * f;
      if (this.flashLife <= 0) { this.flash.visible = false; this.flashLight.intensity = 0; this.flashLight.visible = false; }
    }
    let dirty = false;
    for (let i = 0; i < this.pCount; i++) {
      if (this.pLife[i] <= 0) continue;
      dirty = true;
      this.pLife[i] -= dt;
      const i3 = i * 3;
      if (this.pLife[i] <= 0) { this.pPos[i3 + 1] = -100; continue; }
      this.pVel[i3 + 1] += this.pGrav[i] * dt;
      const drag = Math.max(0, 1 - 2.2 * dt);
      this.pVel[i3] *= drag; this.pVel[i3 + 2] *= drag;
      this.pPos[i3] += this.pVel[i3] * dt;
      this.pPos[i3 + 1] += this.pVel[i3 + 1] * dt;
      this.pPos[i3 + 2] += this.pVel[i3 + 2] * dt;
      if (this.pPos[i3 + 1] < 1.02 && this.pGrav[i] < 0) { this.pPos[i3 + 1] = 1.02; this.pVel[i3 + 1] *= -0.35; }
    }
    if (dirty) {
      this.points.geometry.attributes.position.needsUpdate = true;
      this.points.geometry.attributes.color.needsUpdate = true;
    }
    for (const s of this.shells) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.vel.y -= 14 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.rotation.x += s.rot.x * dt; s.mesh.rotation.y += s.rot.y * dt; s.mesh.rotation.z += s.rot.z * dt;
      if (s.mesh.position.y < 1.03) { s.mesh.position.y = 1.03; s.vel.set(0, 0, 0); s.rot.set(0, 0, 0); }
      if (s.life <= 0) s.mesh.visible = false;
    }
  }

  _safeDamage(target, amount) {
    if (!target || typeof target.damage !== 'function') return;
    try { target.damage(amount); } catch (e) { console.error('[weapons] target.damage error:', e); }
  }

  // ---------- menembak ----------
  _reportShot(ctx, kind, crimeAmount) {
    const p = ctx.playerPos || this._lastPlayerPos;
    bus.emit('gunshot', { x: p.x, z: p.z, id: this.currentId });
    if (this.crimeTimer <= 0) { bus.emit('crime', crimeAmount); this.crimeTimer = 0.9; }
    if (ctx.onShoot) { try { ctx.onShoot(kind); } catch (e) { console.error('[weapons] onShoot error:', e); } }
  }

  _rayHit(origin, dir, range, targets) {
    let best = null, bestT = range;
    for (const t of targets || []) {
      if (!t || !t.pos) continue;
      const r = t.radius || 0.6;
      _v1.copy(t.pos).sub(origin);
      const along = _v1.dot(dir);
      if (along < 0 || along > bestT + r) continue;
      const d2 = _v1.lengthSq() - along * along;
      if (d2 > r * r) continue;
      const hitT = along - Math.sqrt(Math.max(0, r * r - d2));
      if (hitT >= 0 && hitT < bestT) { bestT = hitT; best = t; }
    }
    return { target: best, dist: bestT };
  }

  _fireHitscan(ctx, origin, dir) {
    const d = this.def;
    const pellets = Math.max(1, d.pellets || 1);
    const spreadBase = (d.spread || 0.01) * (ctx.aiming ? 0.45 : 1) * (this.inVehicle ? 1.5 : 1);
    const muzzle = this._muzzleWorld(origin).clone();
    this._muzzleFlash(muzzle, d.id === 'shotgun' ? 1.5 : d.id === 'rifle' ? 1.25 : 1);
    this._ejectShell(muzzle, dir);
    for (let p = 0; p < pellets; p++) {
      _v2.copy(dir);
      if (spreadBase > 0) {
        _v2.x += rand(-spreadBase, spreadBase);
        _v2.y += rand(-spreadBase, spreadBase);
        _v2.z += rand(-spreadBase, spreadBase);
        _v2.normalize();
      }
      const { target, dist } = this._rayHit(origin, _v2, d.range || 80, ctx.targets);
      const end = _v1.copy(origin).addScaledVector(_v2, dist).clone();
      if (!target && end.y < 1) { // kena tanah sebelum range habis
        const t = (1 - origin.y) / Math.min(-0.0001, _v2.y);
        if (t > 0 && t < dist) end.copy(origin).addScaledVector(_v2, t);
      }
      this._spawnTracer(muzzle, end, d.id === 'rifle' ? 0x9be7ff : 0xffd27a);
      if (target) {
        const falloff = clamp(1 - (dist / (d.range || 80)) * 0.45, 0.45, 1);
        const headshot = end.y > (target.pos.y + (target.radius || 0.6) * 0.55) && target.kind !== 'vehicle';
        const dmg = d.damage * falloff * (headshot ? 1.8 : 1);
        this._safeDamage(target, dmg);
        this._burst(end, target.kind === 'vehicle' ? 5 : 6,
          target.kind === 'vehicle' ? 0xffc46b : 0xff4d5e, 3.2, 0.45, -8);
      } else {
        this._burst(end, 3, 0xffd9a0, 2.2, 0.35, -7); // percikan impact dinding/tanah
        this._burst(end, 2, 0x9a9a9a, 0.8, 0.6, 1.5, 0.8); // debu
      }
    }
    const recoil = { pistol: 0.55, smg: 0.32, shotgun: 1.5, rifle: 0.7 }[d.id] || 0.5;
    bus.emit('recoil', recoil * (ctx.aiming ? 0.7 : 1));
    this.swingTimer = 0.14; // hentakan model senjata
    this._reportShot(ctx, d.id, 1);
  }

  _fireMelee(ctx, origin, dir) {
    const d = this.def;
    this.swingSide *= -1;
    this.swingTimer = 0.32;
    bus.emit('recoil', 0.18);
    if (ctx.onShoot) { try { ctx.onShoot('melee'); } catch (e) { console.error('[weapons] onShoot error:', e); } }
    const reach = 2.2;
    const p = ctx.playerPos || origin;
    let hitAny = false;
    for (const t of ctx.targets || []) {
      if (!t || !t.pos) continue;
      _v1.copy(t.pos).sub(p); _v1.y = 0;
      const dist = _v1.length();
      if (dist > reach + (t.radius || 0.5)) continue;
      _v1.normalize();
      _v2.set(dir.x, 0, dir.z).normalize();
      if (dist > 0.4 && _v1.dot(_v2) < 0.25) continue; // harus di depan
      this._safeDamage(t, d.damage * (t.kind === 'vehicle' ? 0.35 : 1));
      _v3.copy(t.pos); _v3.y += 0.4;
      this._burst(_v3, 5, t.kind === 'vehicle' ? 0xffc46b : 0xffe08a, 2.6, 0.4, -8);
      hitAny = true;
    }
    if (hitAny && this.crimeTimer <= 0) { bus.emit('crime', 1); this.crimeTimer = 1.2; }
  }

  _fireRpg(ctx, origin, dir) {
    const d = this.def;
    const muzzle = this._muzzleWorld(origin).clone();
    this._muzzleFlash(muzzle, 1.8);
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.55, 10),
      new THREE.MeshStandardMaterial({ color: 0x4a5a36, roughness: 0.5, metalness: 0.4 }));
    body.rotation.x = Math.PI / 2; group.add(body);
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.07, 0.2, 10),
      new THREE.MeshStandardMaterial({ color: 0xb03a2e, roughness: 0.45, metalness: 0.4 }));
    tip.rotation.x = Math.PI / 2; tip.position.z = 0.37; group.add(tip);
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x333a2a, roughness: 0.6 }));
      fin.position.z = -0.24;
      fin.rotation.z = (i * Math.PI) / 2;
      group.add(fin);
    }
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.09, 0.42, 10),
      new THREE.MeshBasicMaterial({ color: 0xffa63e, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    flame.rotation.x = -Math.PI / 2; flame.position.z = -0.48; group.add(flame);
    group.position.copy(muzzle).addScaledVector(dir, 0.5);
    group.lookAt(_v1.copy(group.position).add(dir));
    this.scene.add(group);
    this.projectiles.push({
      group, flame, vel: dir.clone().multiplyScalar(46), life: (d.range || 140) / 46 + 1.5,
      damage: d.damage, smokeTimer: 0, targets: ctx.targets || [],
    });
    bus.emit('recoil', 1.6);
    this.swingTimer = 0.3;
    this._reportShot(ctx, 'rpg', 2);
  }

  _explodeRocket(proj) {
    const pos = proj.group.position.clone();
    const radius = 9;
    this._burst(pos, 36, 0xffa63e, 11, 0.8, -4);
    this._burst(pos, 22, 0xff5533, 7, 1.1, -2);
    this._burst(pos, 16, 0x555555, 3.5, 1.6, 2.5, 1);
    this._muzzleFlash(pos, 5);
    // Damage area ke target yang diketahui saat ditembakkan + target terakhir.
    const seen = new Set();
    for (const t of [...(proj.targets || []), ...this._lastTargets]) {
      if (!t || !t.pos || seen.has(t)) continue;
      seen.add(t);
      const dist = t.pos.distanceTo(pos);
      if (dist <= radius + (t.radius || 0)) {
        const fall = clamp(1 - dist / (radius + 2), 0.15, 1);
        this._safeDamage(t, proj.damage * fall);
      }
    }
    bus.emit('explosion', { x: pos.x, y: pos.y, z: pos.z, radius, damage: proj.damage });
    this.scene.remove(proj.group);
  }

  _updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.vel.y -= 3.2 * dt; // roket sedikit melengkung turun
      p.group.position.addScaledVector(p.vel, dt);
      _v1.copy(p.group.position).add(p.vel);
      p.group.lookAt(_v1);
      p.flame.scale.set(1, rand(0.8, 1.5), 1);
      p.smokeTimer -= dt;
      if (p.smokeTimer <= 0) {
        p.smokeTimer = 0.04;
        _v2.copy(p.group.position).addScaledVector(p.vel, -0.012);
        this._burst(_v2, 1, 0xcccccc, 0.5, 0.9, 1.8, 0.6);
      }
      let boom = p.life <= 0 || p.group.position.y <= 1.05;
      if (!boom) {
        for (const t of this._lastTargets) {
          if (t && t.pos && t.pos.distanceTo(p.group.position) <= (t.radius || 0.6) + 0.25) { boom = true; break; }
        }
      }
      if (boom) { this._explodeRocket(p); this.projectiles.splice(i, 1); }
    }
  }

  // ---------- update utama ----------
  update(dt, ctx = {}) {
    if (!ctx || typeof ctx !== 'object') ctx = {};
    dt = Math.min(Math.max(0, Number(dt) || 0), 0.05);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.crimeTimer = Math.max(0, this.crimeTimer - dt);
    this.toastTimer = Math.max(0, this.toastTimer - dt);
    this.inVehicle = !!ctx.inVehicle;
    if (ctx.playerPos) this._lastPlayerPos.copy(ctx.playerPos);
    if (ctx.targets) this._lastTargets = ctx.targets;

    // Reload berjalan.
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) { this.reloading = 0; this._finishReload(); }
    }
    if (ctx.reload) this.reload();

    // Animasi model: ayunan melee / hentakan recoil / posisi reload.
    const model = this.models[this.currentId];
    if (model) {
      if (this.swingTimer > 0) {
        this.swingTimer -= dt;
        const k = Math.max(0, this.swingTimer);
        if (this.def.melee) {
          const s = Math.sin((0.32 - k) / 0.32 * Math.PI);
          model.rotation.set(-1.5 * s, 0.9 * s * this.swingSide, 0.4 * s * this.swingSide);
          model.position.set(0.12 * s * this.swingSide, 0.05 * s, 0.04 + 0.18 * s);
        } else {
          const s = k / 0.3;
          model.rotation.set(-0.32 * s, 0, 0);
          model.position.set(0, 0.02 * s, 0.04 - 0.07 * s);
        }
      } else if (this.reloading > 0) {
        const s = Math.sin((1 - this.reloading / Math.max(0.01, this.reloadTotal)) * Math.PI);
        model.rotation.set(0.55 * s, 0, 0.25 * s);
        model.position.set(0, -0.06 * s, 0.04);
      } else {
        model.rotation.set(0, 0, 0);
        model.position.set(0, 0, 0.04);
      }
    }

    this._updateProjectiles(dt);
    this._updateEffects(dt);

    const firing = !!ctx.firing;
    const wantFire = firing && (this.def.auto || !this.prevFiring);
    this.prevFiring = firing;
    if (!wantFire) return;

    const d = this.def;
    // Drive-by: hanya pistol & SMG dari kendaraan.
    if (this.inVehicle && !(d.id === 'pistol' || d.id === 'smg')) {
      if (this.toastTimer <= 0) {
        bus.emit('toast', 'Drive-by cuma bisa pakai Pistol / SMG, bos!');
        this.toastTimer = 1.6;
      }
      return;
    }
    if (this.cooldown > 0 || this.reloading > 0) return;

    // Arah & asal tembakan (fallback dari heading pemain).
    const asVec = (v) => (v && typeof v.clone === 'function') ? v.clone()
      : new THREE.Vector3((v && v.x) || 0, (v && v.y) || 0, (v && v.z) || 0);
    const origin = ctx.origin ? asVec(ctx.origin)
      : (ctx.playerPos ? asVec(ctx.playerPos).add(new THREE.Vector3(0, 1.45, 0)) : new THREE.Vector3(0, 2, 0));
    let dir;
    const dirVec = ctx.direction ? asVec(ctx.direction) : null;
    if (dirVec && dirVec.lengthSq() > 0.0001) dir = dirVec.normalize();
    else {
      const h = ctx.heading ?? ctx.camYaw ?? 0;
      dir = new THREE.Vector3(Math.sin(h), 0, Math.cos(h));
    }

    if (d.melee) {
      this.cooldown = 1 / (d.fireRate || 2);
      this._fireMelee(ctx, origin, dir);
      return;
    }

    if ((this.magAmmo[d.id] || 0) <= 0) {
      if (this.reserveAmmo(d.id) > 0) { this.reload(); return; }
      if (this.toastTimer <= 0) {
        bus.emit('toast', `Peluru ${d.name} habis! Balik ke tangan kosong.`);
        this.toastTimer = 1.6;
      }
      this.switchTo(0);
      return;
    }

    this.magAmmo[d.id]--;
    this.ammo[d.id] = Math.max(0, (this.ammo[d.id] || 0) - 1);
    this.cooldown = 1 / (d.fireRate || 4);
    if (d.explosive || d.id === 'rpg') this._fireRpg(ctx, origin, dir);
    else this._fireHitscan(ctx, origin, dir);

    // Magasin kosong setelah tembakan -> reload otomatis / ganti fists.
    if ((this.magAmmo[d.id] || 0) <= 0) {
      if (this.reserveAmmo(d.id) > 0) this.reload();
      else if (this.ammo[d.id] <= 0) {
        bus.emit('toast', `${d.name} kehabisan peluru, bos!`);
        this.switchTo(0);
      }
    }
  }
}
