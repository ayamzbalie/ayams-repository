// VICE AYAM 3D — js/main.js
// Core engine orchestrator: renderer, input PC+sentuh, kamera, interaksi,
// menu/panel, save, dan game loop fixed-timestep.
import * as THREE from 'three';
import {
  CONFIG, WEAPON_DEFS, VEHICLE_DEFS, PROPERTIES, BUSINESSES, SHOP_POINTS,
  defaultSave, clamp, lerp, dist2D, angleLerp, formatMoney, bus, state,
} from './config.js';
import { makeTextures } from './textures.js';
import { createSky, createOcean } from './shaders.js';
import { World } from './world.js';
import { VehicleManager } from './vehicles.js';
import { EntityManager } from './entities.js';
import { WeaponManager } from './weapons.js';
import { MissionManager } from './missions.js';
import { Economy, saveGame, loadGame, hasSave, exportSaveCode, importSaveCode } from './economy.js';
import { AudioEngine, RADIO_STATIONS } from './audio.js';
import { HUD, TouchControls } from './hud.js';

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');

// ---------------- state permainan ----------------
let save = defaultSave();
let renderer, scene, camera, sun, hemi, sky, ocean, world, vehicles, entities;
let weapons, missions, economy, audio, hud, touch;
let camYaw = Math.PI, camPitch = 0.22, camDist = 5.6, zoomDist = 5.6;
let _smoothMove = { x: 0, z: 0 }; // input dihaluskan agar start/stop tidak menyentak
// Siklus hari lambat & mulai pagi cerah biar karakter jelas terlihat.
// Ikuti config bila sudah masuk akal, selain itu pakai nilai aman ini.
const DAY_LENGTH_SEC = Math.max(CONFIG.dayLengthSec || 0, 1200);
const START_HOUR = (CONFIG.startHour >= 8 && CONFIG.startHour <= 12) ? CONFIG.startHour : 10;
// Vektor kerja yang dipakai ulang tiap frame (anti alokasi per-frame).
const _camDir = new THREE.Vector3(), _origin = new THREE.Vector3();
const _look = new THREE.Vector3(), _camPos = new THREE.Vector3();
const _sunDirFallback = { x: 0.4, y: 0.85, z: 0.3 };
// Subsistem non-kritis dibungkus try/catch: satu modul error TIDAK boleh
// membekukan kamera/jam/HUD (akar bug QA: exception berulang di tengah
// step() membuat updateCamera + jam di akhir step tidak pernah tercapai).
const _errLogAt = {};
function safe(name, fn) {
  try { return fn(); } catch (err) {
    const now = performance.now();
    if (!_errLogAt[name] || now - _errLogAt[name] > 5000) {
      _errLogAt[name] = now;
      console.error('[vice-ayam] subsistem "' + name + '" error (dilewati):', err);
    }
    return undefined;
  }
}
let _clockText = '';
function updateClockEl() {
  const hh = Math.floor(state.hour) % 24;
  const mm = Math.floor((state.hour - Math.floor(state.hour)) * 60);
  const text = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  if (text === _clockText) return;
  _clockText = text;
  const el = clockEl();
  if (el) el.textContent = text;
}
let keys = {}, firing = false, aiming = false, panelOpen = null;
// Impulse langkah minimum: tap WASD/panah sangat singkat (keydown+keyup
// di antara dua frame fisika, umum di otomasi QA & tap cepat manusia)
// tetap menghasilkan langkah terlihat, bukan tombol terasa mati.
let keyImpulse = { x: 0, z: 0, t: 0 };
// Normalisasi tombol dari e.code (fisik, bebas layout) dengan fallback e.key.
function normKey(e) {
  const code = e.code || '';
  if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase();
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  const map = { ArrowUp:'arrowup', ArrowDown:'arrowdown', ArrowLeft:'arrowleft',
    ArrowRight:'arrowright', ShiftLeft:'shift', ShiftRight:'shift',
    Space:' ', Tab:'tab', Escape:'escape' };
  if (map[code]) return map[code];
  return (e.key || '').toLowerCase();
}
const MOVE_KEYS = { w:[0,1], arrowup:[0,1], s:[0,-1], arrowdown:[0,-1],
                    a:[-1,0], arrowleft:[-1,0], d:[1,0], arrowright:[1,0] };
let extraTargets = [], autosaveT = 0, districtT = 0, lastDistrict = '';
let menuT = 0, recoilKick = 0, shake = 0, started = false;
const clockEl = () => $('clock');

function setLoading(pct, text) {
  const bar = $('loading-bar'), t = $('loading-text');
  if (bar) bar.style.width = pct + '%';
  if (t && text) t.textContent = text;
}
const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

// ---------------- inisialisasi bertahap ----------------
async function init() {
  setLoading(8, 'Menyiapkan kota…');
  // Anti-lag: HP tanpa antialias + pixelRatio cap 1.25, desktop cap 1.5.
  renderer = new THREE.WebGLRenderer({ antialias: !isTouch, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isTouch ? 1.25 : 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = isTouch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.domElement.id = 'game';
  document.body.prepend(renderer.domElement);
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xa8c4d8, 240, 1200);
  camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 2400);
  camera.position.set(380, 60, -420);

  hemi = new THREE.HemisphereLight(0xfff2d9, 0x5a4a33, 0.85);
  scene.add(hemi);
  sun = new THREE.DirectionalLight(0xffe3b3, 2.0);
  sun.castShadow = true;
  const shadowSize = isTouch ? 512 : 1024;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.camera.left = -46; sun.shadow.camera.right = 46;
  sun.shadow.camera.top = 46; sun.shadow.camera.bottom = -46;
  sun.shadow.camera.far = 420;
  scene.add(sun); scene.add(sun.target);
  await nextFrame();

  setLoading(22, 'Mewarnai bangunan…');
  const textures = makeTextures();
  sky = createSky(); scene.add(sky.mesh);
  ocean = createOcean(4200); scene.add(ocean.mesh);
  await nextFrame();

  setLoading(42, 'Membangun lima distrik…');
  world = new World(scene, textures);
  await nextFrame();

  setLoading(60, 'Menyiapkan kendaraan…');
  vehicles = new VehicleManager(scene, textures, world);
  for (const spot of world.parkedSpots || []) {
    try { vehicles.spawn(spot.type || 'muscle', spot.x, spot.z, spot.heading || 0, { parked: true }); } catch (e) { /* spot opsional */ }
  }
  // kendaraan ikonik yang selalu ada
  vehicles.spawn('hypercar', 368, -196, Math.PI, { parked: true });
  vehicles.spawn('taxi', 12, -108, 0, { parked: true });
  vehicles.spawn('heli', -360, 300, Math.PI / 2, { parked: true });
  vehicles.spawn('boat', 452, -160, Math.PI, { parked: true });
  await nextFrame();

  setLoading(74, 'Menyiapkan warga dan polisi…');
  entities = new EntityManager(scene, world, vehicles, textures);
  weapons = new WeaponManager(scene);
  if (entities.player.handR) weapons.attachTo(entities.player.handR);
  await nextFrame();

  setLoading(86, 'Menyiapkan misi dan radio…');
  const existing = loadGame();
  if (existing) save = existing;
  missions = new MissionManager(scene, save);
  economy = new Economy(save);
  audio = new AudioEngine();
  hud = new HUD(hudCallbacks);
  touch = new TouchControls({
    onWeapon: () => weapons.next(1),
    onMap: () => hud.toggleMap(),
    onPause: () => togglePause(true),
    onRadio: () => cycleRadio(),
    onCamera: () => cycleCamera(),
  });
  applySaveToState(false);
  bindInput();
  bindBus();
  addEventListener('resize', onResize);
  await nextFrame();

  setLoading(100, 'Kota siap.');
  setTimeout(() => {
    $('loading').classList.add('hidden');
    $('menu').classList.remove('hidden');
    state.mode = 'menu';
    state.hour = START_HOUR;
    updateClockEl();
    refreshContinueButton();
  }, 350);
  requestAnimationFrame(loop);
}

function applySaveToState(restorePos = true) {
  state.money = save.money ?? 500;
  state.health = save.health ?? 100;
  state.armor = save.armor ?? 0;
  state.outfit = save.outfit ?? 0;
  state.wanted = 0;
  if (entities) {
    entities.player.setOutfit(state.outfit);
    if (restorePos && save.pos) entities.respawnAt(save.pos.x, save.pos.z, save.pos.heading);
    state.health = save.health ?? 100;
  }
  if (weapons) {
    weapons.loadFromSave(save);
    const idx = WEAPON_DEFS.findIndex((w) => w.id === save.currentWeapon);
    if (idx >= 0) weapons.switchTo(idx);
  }
  state.stats.ayam = (save.ayamFound || []).length;
  state.stats.stunts = (save.stuntsDone || []).length;
}

function collectSave() {
  save.money = Math.round(state.money);
  save.health = Math.round(state.health);
  save.armor = Math.round(state.armor);
  save.outfit = state.outfit;
  if (weapons) { weapons.writeToSave(save); save.currentWeapon = weapons.currentId; }
  if (entities) {
    const p = state.inVehicle ? state.inVehicle.pos : entities.player.pos;
    save.pos = { x: p.x, z: p.z, heading: entities.player.heading };
  }
  save.playSec = (save.playSec || 0) + 1;
  return save;
}
function doSave(silent) {
  collectSave();
  const ok = saveGame(save);
  if (ok) refreshContinueButton();
  if (!silent) bus.emit('toast', ok ? 'Permainan tersimpan.' : 'Gagal menyimpan.');
  return ok;
}
function refreshContinueButton() {
  const btn = $('btn-continue');
  if (!btn) return;
  const has = safe('hasSave', () => hasSave());
  btn.disabled = !has;
  btn.textContent = has ? 'LANJUTKAN' : 'LANJUTKAN';
  btn.title = has ? 'Lanjut dari simpanan terakhir' : 'Belum ada simpanan — mulai permainan baru dulu';
}

// ---------------- mulai / menu ----------------
// Snap kamera LANGSUNG ke belakang karakter (tanpa lerp dari kamera menu
// radius 330 yang bikin tampilan aerial berdetik-detik).
function snapCamera() {
  if (!camera || !entities) return;
  const veh = state.inVehicle;
  const target = veh ? veh.pos : entities.player.pos;
  camDist = veh ? Math.max(zoomDist, 10.5) : zoomDist;
  camera.position.set(
    target.x - Math.sin(camYaw) * Math.cos(camPitch) * camDist,
    Math.max(target.y + 2.0 + Math.sin(camPitch) * camDist, 1.4),
    target.z - Math.cos(camYaw) * Math.cos(camPitch) * camDist,
  );
  camera.lookAt(target.x, target.y + 1.7, target.z);
}
function ensurePlayerStanding() {
  const p = entities.player;
  p.group.visible = true;
  p.group.scale.setScalar(1.12);
  const b = p.parts && p.parts.blend;
  if (b) { b.sit = 0; b.dead = 0; b.swim = 0; }
  if (p.parts) {
    p.parts.body.rotation.set(0, 0, 0);
    p.parts.hips.position.y = 0.9;
  }
  p.group.rotation.y = p.heading;
}
function startGame(fresh) {
  safe('audio-init', () => { audio.init(); audio.resume(); });
  exitVehicle(true); // keluar kendaraan DULU, jangan menimpa posisi spawn
  if (fresh) {
    save = defaultSave();
    missions = new MissionManager(scene, save);
    economy = new Economy(save);
    entities.clearWanted();
    entities.respawnAt(348, -206, Math.PI);
    applySaveToState(false);
    state.health = 100; state.armor = 0; state.money = 500;
  } else {
    const s = loadGame();
    if (s) { save = s; missions = new MissionManager(scene, save); economy = new Economy(save); }
    applySaveToState(true);
  }
  ensurePlayerStanding();
  camYaw = entities.player.heading;
  camPitch = 0.22;
  zoomDist = 5.6;
  state.hour = START_HOUR; // pagi cerah: karakter & jalanan jelas terlihat
  updateClockEl();
  $('menu').classList.add('hidden');
  $('pause').classList.add('hidden');
  $('hud').classList.remove('hidden');
  state.mode = 'playing';
  started = true;
  snapCamera();
  touch.setMode('foot');
  hud.toast(fresh ? 'Selamat datang di Kota Ayam. Penanda kuning menunjukkan misi pertama.' : 'Selamat datang kembali di Kota Ayam.');
  bus.emit('objective', 'Jelajahi kota, ambil misi di penanda kuning, atau berkendara di Pantai Timur.');
}
function quitToMenu() {
  doSave(true);
  exitVehicle(true);
  state.mode = 'menu';
  $('pause').classList.add('hidden');
  $('hud').classList.add('hidden');
  $('menu').classList.remove('hidden');
  closePanels();
  refreshContinueButton();
}
function togglePause(force) {
  if (state.mode !== 'playing' && state.mode !== 'paused') return;
  const toPause = force !== undefined ? force : state.mode === 'playing';
  state.mode = toPause ? 'paused' : 'playing';
  $('pause').classList.toggle('hidden', !toPause);
  if (toPause) doSave(true);
}

const hudCallbacks = {
  onPlay: () => startGame(true),
  onContinue: () => startGame(false),
  onResume: () => togglePause(false),
  onSave: () => doSave(false),
  onLoadCode: () => { openPanel('savecode'); $('savecode-text').value = exportSaveCode(collectSave()); },
  onMenu: () => quitToMenu(),
  onMute: () => { audio.init(); return audio.toggleMute(); },
  onExportCode: () => {
    const code = exportSaveCode(collectSave());
    $('savecode-text').value = code;
    if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {});
    hud.toast('Kode simpan disalin.');
  },
  onImportCode: () => {
    const s = importSaveCode($('savecode-text').value.trim());
    if (!s) { hud.toast('Kode simpan tidak valid.'); return; }
    save = s; saveGame(save);
    missions = new MissionManager(scene, save);
    economy = new Economy(save);
    applySaveToState(true);
    closePanels();
    hud.toast('Progres dari kode simpan dimuat.');
  },
  onCloseShop: () => { panelOpen = null; },
  onCloseWardrobe: () => { panelOpen = null; },
  onCloseSaveCode: () => { panelOpen = null; },
  onClosePhone: () => { panelOpen = null; },
  onWaypoint: (x, z) => {
    state.waypoint = (x === null || x === undefined) ? null : { x, z };
    if (state.waypoint) hud.toast('Penanda dipasang. Ikuti garis kuning di minimap.');
  },
  onMapToggle: () => {},
};

// ---------------- panel & toko ----------------
function openPanel(name) {
  closePanels();
  panelOpen = name;
  const map = { shop: 'shop', wardrobe: 'wardrobe', savecode: 'savecode-wrap', phone: 'phone' };
  if (map[name]) $(map[name]).classList.remove('hidden');
  if (name === 'phone') renderPhone();
  if (name === 'wardrobe') renderWardrobe();
}
function closePanels() {
  panelOpen = null;
  for (const id of ['shop', 'wardrobe', 'savecode-wrap', 'phone']) $(id).classList.add('hidden');
}
function shopItem(html, onClick, disabled) {
  const b = document.createElement('button');
  b.className = 'shop-item'; b.type = 'button'; b.innerHTML = html; b.disabled = !!disabled;
  b.onclick = () => { audio.init(); audio.uiClick(); onClick(); };
  return b;
}
function openAmmu() {
  openPanel('shop');
  $('shop-title').textContent = 'Toko Senjata Ayam';
  const wrap = $('shop-items'); wrap.innerHTML = '';
  for (const def of WEAPON_DEFS.slice(1)) {
    const owned = weapons.owned[def.id];
    const label = owned
      ? `${def.name} — beli peluru x${def.mag * 2} · ${formatMoney(def.ammoPrice)}`
      : `${def.name} — ${formatMoney(def.price)}`;
    wrap.appendChild(shopItem(label, () => {
      const cost = owned ? def.ammoPrice : def.price;
      if (state.money < cost) { hud.toast('Uang tidak cukup. Ambil misi dulu.'); return; }
      state.money -= cost;
      weapons.give(def.id, owned ? def.mag * 2 : def.mag * 3);
      weapons.switchTo(WEAPON_DEFS.indexOf(def));
      hud.toast(`${def.name} siap dipakai.`);
      openAmmu();
    }, state.money < (owned ? def.ammoPrice : def.price)));
  }
  wrap.appendChild(shopItem(`Armor penuh — $400`, () => {
    if (state.money < 400) { hud.toast('Uang tidak cukup.'); return; }
    state.money -= 400; state.armor = 100; hud.toast('Pelindung terisi penuh.');
  }, state.money < 400 || state.armor >= 100));
  wrap.appendChild(shopItem(`Obat / health penuh — $150`, () => {
    if (state.money < 150) { hud.toast('Uang tidak cukup.'); return; }
    state.money -= 150; state.health = 100; hud.toast('Kesehatan pulih.');
  }, state.money < 150 || state.health >= 100));
}
function openSpray() {
  openPanel('shop');
  $('shop-title').textContent = 'Bengkel Cat & Modif';
  const wrap = $('shop-items'); wrap.innerHTML = '';
  const veh = state.inVehicle;
  wrap.appendChild(shopItem(`Perbaiki kendaraan + hapus bintang — $250`, () => {
    if (!veh) { hud.toast('Bawa kendaraan masuk dulu.'); return; }
    if (state.money < 250) { hud.toast('Uang tidak cukup.'); return; }
    state.money -= 250; veh.repair(); veh.flatTires = false;
    entities.clearWanted();
    hud.toast("Cat baru selesai. Bintang polisi hilang.");
    closePanels();
  }, !veh || state.money < 250));
  const colors = ['#b03a2e', '#2e6b46', '#d9a441', '#5a4632', '#31597f', '#c65a1e', '#e8ddc8', '#1c1c1e'];
  const names = ['Merah Bata', 'Hijau Tentara', 'Kuning Mustard', 'Cokelat Tanah', 'Biru Denim', 'Oranye Karat', 'Putih Krim', 'Hitam Aspal'];
  colors.forEach((c, i) => {
    wrap.appendChild(shopItem(`<span class="swatch" style="background:${c}"></span> Cat ${names[i]} — $120`, () => {
      if (!veh) { hud.toast('Bawa kendaraan masuk dulu.'); return; }
      if (state.money < 120) { hud.toast('Uang tidak cukup.'); return; }
      state.money -= 120; veh.setColor(c);
      hud.toast(`Cat ${names[i]} terpasang.`);
    }, !veh || state.money < 120));
  });
  wrap.appendChild(shopItem(`Upgrade mesin + nitro permanen sesi ini — $800`, () => {
    if (!veh) { hud.toast('Bawa kendaraan masuk dulu.'); return; }
    if (state.money < 800) { hud.toast('Uang tidak cukup.'); return; }
    state.money -= 800; veh.maxSpeed *= 1.18; veh.nitroFuel = 100;
    hud.toast('Mesin ditingkatkan.');
  }, !veh || state.money < 800));
}
function openPropertyShop() {
  openPanel('shop');
  $('shop-title').textContent = 'Properti & Bisnis Kota Ayam';
  const wrap = $('shop-items'); wrap.innerHTML = '';
  for (const p of PROPERTIES) {
    const owned = economy.ownsProperty(p.id);
    wrap.appendChild(shopItem(
      `${owned ? '' : ''} ${p.name} — ${owned ? 'punyamu (save + wardrobe)' : formatMoney(p.price)}<small>${p.desc || ''}</small>`,
      () => { if (economy.buyProperty(p.id)) { doSave(true); openPropertyShop(); } },
      owned));
  }
  for (const b of BUSINESSES) {
    const owned = economy.ownsBusiness(b.id);
    wrap.appendChild(shopItem(
      `${owned ? '' : ''} ${b.name} — ${owned ? `memberi ${formatMoney(b.incomePerMin)}/menit` : formatMoney(b.price)}<small>${b.desc || ''}</small>`,
      () => { if (economy.buyBusiness(b.id)) { doSave(true); openPropertyShop(); } },
      owned));
  }
}
function renderWardrobe() {
  const wrap = $('wardrobe-items'); wrap.innerHTML = '';
  const names = ['Jaket Hijau Tentara', 'Kemeja Cokelat Oranye', 'Hitam Jalanan', 'Kuning Mustard', 'Denim Biru', 'Setelan Krem'];
  names.forEach((n, i) => {
    const b = shopItem(`${state.outfit === i ? '' : ''} ${n}`, () => {
      state.outfit = i; entities.player.setOutfit(i); doSave(true); renderWardrobe();
      hud.toast(`Outfit ${n} dipakai!`);
    });
    b.classList.add('wardrobe-item');
    wrap.appendChild(b);
  });
}
function renderPhone() {
  $('phone-money').innerHTML =
    `${formatMoney(state.money)} · Portofolio ${formatMoney(economy.portfolioValue())} · Bisnis ${formatMoney(economy.incomePerMinute())}/mnt`;
  const wrap = $('phone-stocks'); wrap.innerHTML = '';
  for (const s of economy.stocks) {
    const hold = (save.stocks[s.symbol] || {}).qty || 0;
    const row = document.createElement('div');
    row.className = 'stock-row';
    const up = (s.change || 0) >= 0;
    row.innerHTML = `<b>${s.symbol}</b><span>${s.name}</span>` +
      `<span class="${up ? 'stock-up' : 'stock-down'}">${formatMoney(s.price)} ${up ? '▲' : '▼'}</span>` +
      `<span>punya ${hold}</span>`;
    const buy = document.createElement('button'); buy.textContent = 'Beli 10'; buy.className = 'btn-neon small';
    buy.onclick = () => { economy.buyStock(s.symbol, 10); renderPhone(); };
    const sell = document.createElement('button'); sell.textContent = 'Jual 10'; sell.className = 'btn-neon small';
    sell.onclick = () => { economy.sellStock(s.symbol, 10); renderPhone(); };
    row.appendChild(buy); row.appendChild(sell);
    wrap.appendChild(row);
  }
}

// ---------------- kendaraan: masuk/keluar ----------------
function enterVehicle(veh) {
  if (!veh || veh.dead) return;
  if (veh.driver === 'ai') { // bajak!
    bus.emit('crime', 1);
    hud.toast('Kendaraan diambil. Pemiliknya tidak senang.');
    veh.driver = null;
  }
  state.inVehicle = veh;
  veh.occupied = true; veh.driver = 'player';
  entities.player.group.visible = veh.kind === 'moto';
  camYaw = veh.heading;
  touch.setMode(veh.kind === 'heli' ? 'heli' : veh.kind === 'boat' ? 'boat' : 'car');
  snapCamera();
  audio.setRadioActive(true);
  audio.setRadio(state.radio);
  bus.emit('vehicleEnter', veh);
  hud.radioBanner(RADIO_STATIONS[state.radio] ? RADIO_STATIONS[state.radio].name || RADIO_STATIONS[state.radio] : 'Radio');
  if (veh.type === 'taxi') hud.toast('Tekan T untuk mulai mengantar penumpang');
  if (veh.type === 'police' || veh.type === 'swat') hud.toast('Tekan T untuk mode patroli');
}
function exitVehicle(silent) {
  const veh = state.inVehicle;
  if (!veh) return;
  veh.occupied = false; veh.driver = null;
  veh.controls = { throttle: 0, steer: 0, brake: 1, handbrake: false, nitro: false, up: 0, down: 0, yaw: 0 };
  state.inVehicle = null;
  const p = entities.player;
  p.group.visible = true;
  const side = veh.kind === 'boat' ? 0 : 2.6;
  p.pos.set(
    veh.pos.x + Math.cos(veh.heading) * side,
    Math.max(world.groundHeight(veh.pos.x, veh.pos.z), veh.pos.y),
    veh.pos.z - Math.sin(veh.heading) * side,
  );
  p.heading = veh.heading;
  ensurePlayerStanding();
  camYaw = veh.heading;
  if (!silent) { snapCamera(); bus.emit('vehicleExit', veh); }
  touch.setMode('foot');
  audio.setRadioActive(false);
  audio.setEngine({ active: false });
}

// ---------------- interaksi titik ----------------
function nearestInteraction() {
  const p = state.inVehicle ? state.inVehicle.pos : entities.player.pos;
  const spots = [
    { kind: 'ammu', x: SHOP_POINTS.ammu.x, z: SHOP_POINTS.ammu.z, label: 'F — Masuk Toko Senjata ' },
    ...SHOP_POINTS.spray.map((s) => ({ kind: 'spray', x: s.x, z: s.z, label: 'F — Bengkel Cat & Modif ' })),
    ...PROPERTIES.map((pr) => ({ kind: 'property', x: pr.x, z: pr.z, label: economy.ownsProperty(pr.id) ? `F — Safehouse ${pr.name} (save+wardrobe)` : `F — Beli ${pr.name} ${formatMoney(pr.price)}` })),
    ...BUSINESSES.map((b) => ({ kind: 'property', x: b.x, z: b.z, label: economy.ownsBusiness(b.id) ? `${b.name} (milikmu)` : `F — Beli bisnis ${b.name} ${formatMoney(b.price)}` })),
  ];
  let best = null, bd = 9;
  for (const s of spots) {
    const d = dist2D(p.x, p.z, s.x, s.z);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}
function doInteract() {
  if (panelOpen) { closePanels(); return; }
  const spot = nearestInteraction();
  const veh = state.inVehicle ? null : vehicles.nearest(entities.player.pos, 5.5);
  // titik toko menang bila sangat dekat, kecuali pemain nempel kendaraan
  if (spot && (!veh || dist2D(entities.player.pos.x, entities.player.pos.z, spot.x, spot.z) < 6)) {
    if (spot.kind === 'ammu') return openAmmu();
    if (spot.kind === 'spray') return openSpray();
    if (spot.kind === 'property') {
      const pr = PROPERTIES.find((x) => x.x === spot.x && x.z === spot.z);
      if (pr && economy.ownsProperty(pr.id)) { doSave(false); openPanel('wardrobe'); return; }
      return openPropertyShop();
    }
  }
  if (state.inVehicle) {
    if (state.inVehicle.kind === 'heli' && state.inVehicle.pos.y > world.groundHeight(state.inVehicle.pos.x, state.inVehicle.pos.z) + 3) {
      hud.toast('Mendarat dulu sebelum turun.');
      return;
    }
    exitVehicle(false);
  } else if (veh) enterVehicle(veh);
}

function cycleRadio() {
  if (!state.inVehicle) { hud.toast('Radio hanya terdengar di dalam kendaraan.'); return; }
  const name = audio.cycleRadio();
  state.radio = audio.radio;
  hud.radioBanner(name);
  bus.emit('radio', name);
}
function cycleCamera() {
  state.cameraMode = (state.cameraMode + 1) % 3;
  hud.toast(['Kamera jauh', 'Kamera dekat', 'Kamera kap mesin'][state.cameraMode]);
}

// ---------------- input ----------------
function bindInput() {
  addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'TEXTAREA' || tag === 'INPUT') {
      if (e.key === 'Escape') closePanels();
      return; // jangan telan ketikan kode save sebagai input game
    }
    const k = normKey(e);
    keys[k] = true;
    if ([' ', 'tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (!e.repeat && MOVE_KEYS[k] && state.mode === 'playing' && !panelOpen && !(hud && hud.mapOpen)) {
      keyImpulse.x = MOVE_KEYS[k][0]; keyImpulse.z = MOVE_KEYS[k][1];
      keyImpulse.t = 0.28; // langkah minimum ~1 m walau tap sekejap
    }
    if (state.mode === 'menu') return;
    if (k === 'p' || k === 'escape') {
      if (panelOpen) closePanels();
      else if (hud.mapOpen) hud.toggleMap(false);
      else togglePause();
      return;
    }
    if (state.mode !== 'playing') return;
    if (k === 'f') doInteract();
    if (k === 'm') hud.toggleMap();
    if (k === 'r') cycleRadio();
    if (k === 'c') cycleCamera();
    if (k === 'h') panelOpen === 'phone' ? closePanels() : openPanel('phone');
    if (k === 'q') weapons.next(-1);
    if (k === 'e') weapons.next(1);
    if (k >= '1' && k <= '6') weapons.switchTo(Number(k) - 1);
    if (k === 't') {
      const v = state.inVehicle;
      if (v && v.type === 'taxi') missions.startTaxi();
      else if (v && (v.type === 'police' || v.type === 'swat')) missions.startVigilante();
      else hud.toast('Mode T hanya untuk taksi dan mobil polisi.');
    }
    if (k === 'tab') hud.showWeaponWheel(
      WEAPON_DEFS.map((w) => ({ name: w.name, owned: !!weapons.owned[w.id] })), weapons.current);
  });
  addEventListener('keyup', (e) => {
    const k = normKey(e);
    keys[k] = false;
    if (k === 'tab') hud.hideWeaponWheel();
  });
  addEventListener('blur', () => { keys = {}; keyImpulse.t = 0; firing = false; aiming = false; });
  // Scroll = zoom kamera (ganti senjata tetap Q/E/angka/Tab).
  addEventListener('wheel', (e) => {
    if (state.mode !== 'playing' || panelOpen || hud.mapOpen) return;
    e.preventDefault();
    zoomDist = clamp(zoomDist + Math.sign(e.deltaY) * 0.9, 4, 15);
  }, { passive: false });
  addEventListener('contextmenu', (e) => e.preventDefault());

  // Mouse/sentuh: drag putar kamera, klik kiri tembak, klik kanan bidik.
  // Listener di WINDOW (bukan hanya canvas) supaya overlay HUD/panel
  // transparan tidak menelan drag; klik pada tombol/panel diabaikan.
  let dragging = false, moved = 0, lx = 0, ly = 0, camPointer = null;
  const isUiTarget = (e) => {
    const t = e.target;
    return !!(t && t.closest && t.closest(
      'button, .panel-wrap, .overlay-screen, #bigmap-wrap, #joy, textarea, input, a'));
  };
  addEventListener('pointerdown', (e) => {
    if (state.mode !== 'playing' || panelOpen || hud.mapOpen || isUiTarget(e)) return;
    safe('audio-init', () => { audio.init(); audio.resume(); });
    if (e.pointerType === 'touch') {
      // Jari di paruh kiri = joystick melayang (hud.js); jari lain = kamera.
      if (e.clientX < innerWidth * 0.45 && e.clientY > innerHeight * 0.35) return;
      if (camPointer !== null) return;
      camPointer = e.pointerId;
      lx = e.clientX; ly = e.clientY; dragging = true; _dragging = true; moved = 0; return;
    }
    if (e.button === 2) { aiming = true; return; }
    if (e.button === 0) {
      dragging = true; _dragging = true; moved = 0; lx = e.clientX; ly = e.clientY;
      firing = true;
    }
  });
  addEventListener('pointermove', (e) => {
    if (!dragging || state.mode !== 'playing') return;
    if (e.pointerType === 'touch' && e.pointerId !== camPointer) return;
    const dx = e.clientX - lx, dy = e.clientY - ly;
    lx = e.clientX; ly = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 8) firing = false; // lagi muter kamera, jangan ikut nembak
    const sens = e.pointerType === 'touch' ? 0.0075 : 0.0052;
    camYaw -= dx * sens;
    camPitch = clamp(camPitch + dy * sens * 0.72, -0.08, 1.05);
  });
  const endPointer = (e) => {
    if (e.button === 2) aiming = false;
    if (e.pointerType === 'touch' && e.pointerId !== camPointer) return;
    if (e.button === 0 || e.pointerType === 'touch') {
      firing = false; dragging = false; _dragging = false; camPointer = null;
    }
  };
  addEventListener('pointerup', endPointer);
  addEventListener('pointercancel', endPointer);
}

function bindBus() {
  bus.on('money', (n) => { if (typeof n === 'number') state.money = Math.round(state.money + n); });
  bus.on('recoil', (n) => { recoilKick = Math.min(0.09, recoilKick + (n || 0.02)); });
  bus.on('explosion', (d) => {
    shake = Math.min(1.2, shake + 0.55);
    const p = entities.player.pos;
    audio.explosion(dist2D(p.x, p.z, d.x, d.z));
    world.damagePropAt(d.x, d.z, d.radius || 9, d.damage || 60);
  });
  bus.on('gunshot', (d) => audio.shoot(d && d.id ? d.id : weapons.currentId));
  bus.on('crash', (d) => audio.crash(clamp((d.speed || 5) / 22, 0.15, 1)));
  bus.on('horn', () => audio.horn());
  bus.on('pickup', () => audio.pickup());
  bus.on('splash', () => audio.splash());
  bus.on('footstep', (d) => audio.step(!!(d && d.run)));
  bus.on('siren', (d) => audio.siren(d && d.dist !== undefined ? d.dist : 60, !!(d && d.active)));
  bus.on('slowmo', (f) => { state.slowmo = typeof f === 'number' ? f : 0.35; });
  bus.on('playerDead', () => onWasted());
  bus.on('playerBusted', () => onBusted());
  bus.on('missionDone', () => doSave(true));
  bus.on('collectAyam', () => doSave(true));
}

function onWasted() {
  if (state.mode !== 'playing') return;
  state.mode = 'dead';
  exitVehicle(true);
  hud.showWasted();
  setTimeout(() => {
    hud.hideOverlays();
    state.money = Math.max(0, Math.round(state.money * 0.9));
    state.armor = 0;
    entities.clearWanted();
    entities.respawnAt(SHOP_POINTS.hospital.x + 8, SHOP_POINTS.hospital.z + 8, Math.PI);
    ensurePlayerStanding();
    camYaw = Math.PI;
    state.health = 100;
    state.mode = 'playing';
    snapCamera();
    hud.toast('Kamu bangun di rumah sakit. Biaya perawatan 10% dipotong.');
    doSave(true);
  }, 3200);
}
function onBusted() {
  if (state.mode !== 'playing') return;
  state.mode = 'busted';
  exitVehicle(true);
  hud.showBusted();
  setTimeout(() => {
    hud.hideOverlays();
    state.money = Math.max(0, Math.round(state.money * 0.85));
    // senjata disita sebagian: sisakan pistol
    for (const id of ['smg', 'shotgun', 'rifle', 'rpg']) { weapons.owned[id] = false; weapons.ammo[id] = 0; }
    weapons.switchTo(weapons.owned.pistol ? 1 : 0);
    entities.clearWanted();
    entities.respawnAt(SHOP_POINTS.policeStation.x + 10, SHOP_POINTS.policeStation.z + 10, Math.PI);
    ensurePlayerStanding();
    camYaw = Math.PI;
    state.health = 100;
    state.mode = 'playing';
    snapCamera();
    hud.toast('Kamu dibebaskan. Senjata berat disita dan denda 15% dipotong.');
    doSave(true);
  }, 3200);
}

function onResize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}

// ---------------- update per langkah fisika ----------------
// Urutan penting: jam di-update PALING AWAL dari state.hour yang sama
// dengan sky, dan updateCamera+HUD di akhir SELALU jalan karena semua
// subsistem di tengah dibungkus safe() (exception tidak membekukan game).
function step(dt) {
  if (state.mode === 'paused') { updateClockEl(); return; }
  // jam dunia (sumber tunggal untuk sky + HUD)
  state.hour = (state.hour + dt * 24 / DAY_LENGTH_SEC) % 24;
  updateClockEl();
  const t = performance.now() / 1000;
  safe('sky', () => { sky.update(state.hour, t); ocean.update(t, sky.sunDir, sky.nightFactor); });
  const sunDir = sky.sunDir || _sunDirFallback;
  const ambient = typeof sky.ambient === 'number' ? sky.ambient : 0.85;
  const focus = state.inVehicle ? state.inVehicle.pos : entities.player.pos;
  sky.mesh.position.set(focus.x, 0, focus.z);
  sun.position.set(focus.x + sunDir.x * 220, Math.max(28, sunDir.y * 220), focus.z + sunDir.z * 220);
  sun.target.position.set(focus.x, 0, focus.z);
  sun.intensity = lerp(0.12, 2.1, clamp(sunDir.y * 1.6, 0, 1));
  if (sky.sunColor) sun.color.copy(sky.sunColor);
  hemi.intensity = lerp(0.34, 0.9, ambient);
  // Kabut hangat ala kota gurun/pantai sore: biru pucat siang, gelap malam.
  scene.fog.color.setHSL(0.58, 0.32, lerp(0.07, 0.6, ambient));
  scene.fog.near = lerp(150, 260, ambient);
  scene.fog.far = lerp(760, 1250, ambient);

  if (state.mode === 'menu') {
    menuT += dt;
    const a = menuT * 0.07;
    camera.position.set(Math.sin(a) * 330, 92 + Math.sin(menuT * 0.23) * 26, Math.cos(a) * 330 - 60);
    camera.lookAt(120, 12, -120);
    safe('world', () => world.update(dt, camera.position, state.hour));
    safe('vehicles', () => vehicles.update(dt, {
      playerPos: camera.position,
      waveHeight: (x, z) => ocean.waveHeight(x, z, t),
      nightFactor: sky.nightFactor,
    }));
    // driving:false + tanpa kendaraan = karakter berdiri idle, bukan pose duduk.
    safe('entities', () => entities.update(dt, {
      input: { moveX: 0, moveZ: 0 }, camYaw: 0, driving: false,
      waveHeight: (x, z) => ocean.waveHeight(x, z, t),
    }));
    return;
  }
  if (state.mode !== 'playing') return;

  // --- input gabungan PC + sentuh ---
  const ti = touch.input;
  let fwd = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
  let side = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  if (fwd === 0 && side === 0 && keyImpulse.t > 0) {
    fwd = keyImpulse.z; side = keyImpulse.x;
  }
  if (keyImpulse.t > 0) keyImpulse.t = Math.max(0, keyImpulse.t - dt);
  const inputBlocked = !!panelOpen || hud.mapOpen; // lagi di toko/peta: jangan jalan
  const rawZ = inputBlocked ? 0 : clamp(fwd + clamp(-(ti.moveZ || 0), -1, 1), -1, 1);
  const rawX = inputBlocked ? 0 : clamp(side + clamp(ti.moveX || 0, -1, 1), -1, 1);
  // Serang halus 90 ms: terasa responsif tanpa menyentak; kendaraan
  // memakai input mentah agar setir tidak terasa lambat.
  const kSmooth = 1 - Math.exp(-16 * dt);
  _smoothMove.x += (rawX - _smoothMove.x) * kSmooth;
  _smoothMove.z += (rawZ - _smoothMove.z) * kSmooth;
  if (Math.abs(_smoothMove.x) < 0.02) _smoothMove.x = 0;
  if (Math.abs(_smoothMove.z) < 0.02) _smoothMove.z = 0;
  const vehNow = state.inVehicle;
  const moveZ = vehNow ? rawZ : _smoothMove.z;
  const moveX = vehNow ? rawX : _smoothMove.x;
  const sprint = !inputBlocked && !!(keys.shift || ti.sprint || (!vehNow && ti.sprintEdge));
  const jump = !inputBlocked && !!(keys[' '] || ti.jump);
  const veh = state.inVehicle;

  safe('vehicle-input', () => {
    if (veh) {
      const c = veh.controls;
      c.throttle = moveZ;
      c.steer = -moveX; // D = kanan layar = steer negatif (konvensi vehicles.js)
      c.brake = (keys[' '] || ti.brake) ? 1 : (moveZ < 0 && veh.speed > 2 ? 1 : 0);
      c.handbrake = !!(keys[' '] || ti.brake);
      c.nitro = !!(keys.shift || ti.nitro);
      c.up = (keys.shift || ti.up) ? 1 : 0;
      c.down = (keys[' '] || ti.down) ? 1 : 0;
      c.yaw = (keys.q ? 1 : 0) - (keys.e ? 1 : 0);
      if (veh.kind === 'heli') { c.throttle = moveZ; c.steer = moveX; }
      entities.player.pos.copy(veh.pos);
      entities.player.heading = veh.heading;
      audio.setEngine({
        active: true, rpm01: veh.rpm01 ?? clamp(Math.abs(veh.speed) / (veh.maxSpeed || 40), 0, 1),
        speed: veh.speed, type: veh.type,
      });
      audio.skid(!!veh.drifting, veh.drifting ? 0.8 : 0);
    } else {
      audio.setEngine({ active: false });
      audio.skid(false, 0);
    }
  });
  if (ti.interact) { ti.interact = false; safe('interact', () => doInteract()); }

  safe('entities', () => entities.update(dt, {
    input: { moveX, moveZ, sprint, jump },
    camYaw, driving: !!veh,
    waveHeight: (x, z) => ocean.waveHeight(x, z, t),
  }));
  safe('vehicles', () => vehicles.update(dt, {
    playerPos: focus, waveHeight: (x, z) => ocean.waveHeight(x, z, t),
    nightFactor: sky.nightFactor, hour: state.hour,
    onExplode: (v) => { if (state.inVehicle === v) { exitVehicle(true); entities.damagePlayer(35); } },
  }));
  safe('world', () => world.update(dt, focus, state.hour));

  safe('weapons', () => {
    camera.getWorldDirection(_camDir);
    _origin.copy(veh ? veh.pos : entities.player.pos);
    _origin.y += veh ? 1.6 : 1.55;
    weapons.update(dt, {
      firing: (firing || ti.fire) && !panelOpen,
      aiming: aiming || ti.aim,
      origin: _origin, direction: _camDir,
      targets: [...entities.getTargets(), ...extraTargets],
      inVehicle: !!veh, playerPos: entities.player.pos,
      reload: false, // R = radio; reload otomatis
      onShoot: () => entities.player.playAnim && entities.player.playAnim('shoot'),
    });
    state.weaponIndex = weapons.current;
  });

  extraTargets = [];
  safe('missions', () => missions.update(dt, {
    playerPos: focus, inVehicle: !!veh, vehicleType: veh ? veh.type : null,
    speed: veh ? veh.speed : entities.player.speed || 0,
    vehicles, extraTargets,
    addMoney: (n) => { state.money = Math.round(state.money + n); },
    setWaypoint: (x, z) => { state.waypoint = { x, z }; },
    clearWaypoint: () => { state.waypoint = null; },
  }));
  safe('economy', () => economy.update(dt));
  safe('audio', () => audio.update(dt));

  // --- distrik & prompt (di-throttle) ---
  districtT -= dt;
  if (districtT <= 0) {
    districtT = 0.6;
    safe('district-prompt', () => {
      const d = world.districtAt(focus.x, focus.z);
      if (d && d !== lastDistrict) { lastDistrict = d; state.district = d; hud.districtBanner(d); }
      const spot = nearestInteraction();
      const nearVeh = !veh && vehicles.nearest(entities.player.pos, 5.5);
      const prompt = $('interact-prompt');
      if (spot && !panelOpen) { prompt.textContent = spot.label; prompt.classList.remove('hidden'); }
      else if (nearVeh) { prompt.textContent = `F — Naik ${nearVeh.def.name}`; prompt.classList.remove('hidden'); }
      else if (veh && veh.type === 'taxi') { prompt.textContent = 'T — Antar penumpang'; prompt.classList.remove('hidden'); }
      else if (veh && (veh.type === 'police' || veh.type === 'swat')) { prompt.textContent = 'T — Mode patroli'; prompt.classList.remove('hidden'); }
      else prompt.classList.add('hidden');
    });
  }

  autosaveT += dt;
  if (autosaveT > 20) { autosaveT = 0; safe('autosave', () => doSave(true)); }
  if (panelOpen === 'phone') safe('phone', () => renderPhoneThrottled(dt));

  // --- kamera + HUD + jam: SELALU jalan apa pun yang error di atas ---
  safe('camera', () => updateCamera(dt));
  const markers = safe('markers', () => (missions.getMarkers ? missions.getMarkers() : [])) || [];
  safe('hud', () => hud.update(dt, {
    playerPos: focus, heading: veh ? veh.heading : entities.player.heading, camYaw,
    health: state.health, armor: state.armor, money: state.money, wanted: state.wanted,
    weaponName: weapons.def.name, ammo: weapons.ammoText(),
    speedKmh: veh ? Math.abs(veh.speed) * 3.6 : 0,
    altitude: veh && veh.kind === 'heli' ? veh.pos.y : null,
    inVehicle: !!veh, waypoint: state.waypoint,
    markers,
    policePos: entities.police.map((p) => p.veh ? p.veh.pos : p.pos).filter(Boolean),
    district: state.district, hour: state.hour,
    aiming: aiming || ti.aim,
  }));
  updateClockEl();
}

let phoneT = 0;
function renderPhoneThrottled(dt) { phoneT -= dt; if (phoneT <= 0) { phoneT = 1; renderPhone(); } }

function updateCamera(dt) {
  const veh = state.inVehicle;
  const target = veh ? veh.pos : entities.player.pos;
  const speedBoost = veh ? clamp(Math.abs(veh.speed) / 55, 0, 1) : 0;
  if (!veh && !draggingCamera() && Math.hypot(_smoothMove.x, _smoothMove.z) > 0.55
      && !(aiming || touch.input.aim)) {
    // Berjalan jauh: kamera mengikuti arah hadap pemain secara perlahan.
    camYaw = angleLerp(camYaw, entities.player.heading, dt * 0.55);
  }
  if (veh && Math.abs(veh.speed) > 6 && !draggingCamera()) {
    // kamera perlahan menyelaraskan diri ke arah kendaraan saat melaju
    camYaw = angleLerp(camYaw, veh.heading, dt * 1.6);
  }
  recoilKick = Math.max(0, recoilKick - dt * 0.25);
  shake = Math.max(0, shake - dt * 2.2);
  const shakeX = (Math.random() - 0.5) * shake * 0.5;
  const shakeY = (Math.random() - 0.5) * shake * 0.5;

  if (state.cameraMode === 2 && veh) {
    // hood / first-person
    _camPos.set(
      veh.pos.x + Math.sin(veh.heading) * (veh.kind === 'heli' ? 2.4 : 1.1),
      veh.pos.y + (veh.kind === 'heli' ? 1.6 : 1.25),
      veh.pos.z + Math.cos(veh.heading) * (veh.kind === 'heli' ? 2.4 : 1.1),
    );
    camera.position.copy(_camPos);
    _look.set(
      camera.position.x + Math.sin(camYaw) * Math.cos(camPitch),
      camera.position.y - Math.sin(camPitch) + recoilKick,
      camera.position.z + Math.cos(camYaw) * Math.cos(camPitch),
    );
    camera.lookAt(_look);
  } else {
    // Jarak dasar: scroll zoom (4–15 m); mode dekat membatasi, kendaraan
    // minimal 10,5 m + menjauh saat melaju; membidik mendekat.
    let baseDist = veh ? Math.max(zoomDist, 10.5) + speedBoost * 3.5 : zoomDist;
    if (state.cameraMode === 1 && !veh) baseDist = Math.min(baseDist, 5);
    if (aiming || touch.input.aim) baseDist = Math.max(3.2, baseDist - 3.2);
    camDist = lerp(camDist, baseDist, 1 - Math.exp(-6 * dt));
    const cx = target.x - Math.sin(camYaw) * Math.cos(camPitch) * camDist;
    const cz = target.z - Math.cos(camYaw) * Math.cos(camPitch) * camDist;
    let cy = target.y + 2.0 + Math.sin(camPitch) * camDist;
    cy = Math.max(cy, world.groundHeight(cx, cz) + 0.7, 1.2);
    _camPos.set(cx + shakeX, cy + shakeY, cz);
    // Lerp cepat tapi halus; snapCamera() menangani lompatan menu->main.
    camera.position.lerp(_camPos, 1 - Math.exp(-14 * dt));
    const shoulder = (aiming || touch.input.aim) && !veh ? 0.85 : 0;
    camera.lookAt(
      target.x + Math.cos(camYaw) * shoulder,
      target.y + 1.7 + recoilKick * 4,
      target.z - Math.sin(camYaw) * shoulder);
  }
  const targetFov = 62 + (veh && veh.nitroActive ? 11 : 0) + speedBoost * 5;
  if (Math.abs(camera.fov - targetFov) > 0.1) {
    camera.fov = lerp(camera.fov, targetFov, dt * 6);
    camera.updateProjectionMatrix();
  }
}
// Flag drag kamera (di-set bindInput) agar auto-align kendaraan tidak melawan drag.
let _dragging = false;
function draggingCamera() { return _dragging; }

// ---------------- loop utama ----------------
let last = performance.now(), acc = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const frame = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  acc += frame * (state.slowmo || 1);
  const stepDt = 1 / 60;
  let n = 0;
  while (acc >= stepDt && n < 4) {
    acc -= stepDt; // kurangi DULU: exception tidak membuat acc meledak
    n++;
    try { step(stepDt); } catch (err) {
      const nowMs = performance.now();
      if (!_errLogAt.loop || nowMs - _errLogAt.loop > 5000) {
        _errLogAt.loop = nowMs;
        console.error('[vice-ayam] step error (loop tetap jalan):', err);
      }
    }
  }
  if (n === 4) acc = 0;
  if (renderer && scene && camera) renderer.render(scene, camera);
  adaptQuality(frame);
  cullFarStatic(frame);
}

// Culling jarak untuk mesh statis kota: yang jauh di luar radius pandang
// efektif dimatikan (visible=false) supaya draw call turun drastis di HP.
// InstancedMesh berbentang kota (bounding besar) tidak pernah dimatikan.
let _cullList = null, _cullT = 0;
function cullFarStatic(frame) {
  if (!world || !world.root) return;
  _cullT -= frame;
  if (_cullT > 0) return;
  _cullT = 0.5;
  if (!_cullList) {
    _cullList = [];
    const v = new THREE.Vector3();
    world.root.updateWorldMatrix(true, true);
    world.root.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const r = o.geometry.boundingSphere ? o.geometry.boundingSphere.radius : 0;
      if (r > 90) return; // bentang besar: biarkan frustum culling bekerja
      o.getWorldPosition(v);
      _cullList.push({ o, x: v.x, z: v.z, r });
    });
  }
  const p = state.mode === 'menu' ? camera.position
    : (state.inVehicle ? state.inVehicle.pos : entities.player.pos);
  const R = isTouch ? 265 : 360;
  for (const it of _cullList) {
    const dx = it.x - p.x, dz = it.z - p.z;
    const lim = R + it.r;
    it.o.visible = (dx * dx + dz * dz) < lim * lim;
  }
}

// Kualitas adaptif (pola umum three.js: cap pixel ratio + shadow tier).
// FPS rata-rata jendela 2 dtk; turun tier bila <28, naik bila >55 stabil.
const _q = { tier: isTouch ? 1 : 2, acc: 0, frames: 0, cool: 0 };
const _qTiers = [
  { pr: 0.75, shadow: 0 },    // hemat: tanpa shadow map
  { pr: 1.0, shadow: 512 },
  { pr: 1.25, shadow: 1024 },
  { pr: 1.5, shadow: 1024 },
];
function applyQuality() {
  if (!renderer) return;
  const t = _qTiers[_q.tier];
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, t.pr));
  renderer.setSize(innerWidth, innerHeight);
  const wantShadow = t.shadow > 0;
  if (renderer.shadowMap.enabled !== wantShadow) {
    renderer.shadowMap.enabled = wantShadow;
    scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  }
  if (sun && wantShadow && sun.shadow.mapSize.x !== t.shadow) {
    sun.shadow.mapSize.set(t.shadow, t.shadow);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
}
function adaptQuality(frame) {
  if (!renderer || state.mode === 'menu') return;
  _q.acc += frame; _q.frames++; _q.cool -= frame;
  if (_q.acc < 2 || _q.cool > 0) return;
  const fps = _q.frames / _q.acc;
  _q.acc = 0; _q.frames = 0;
  const maxTier = isTouch ? 2 : 3;
  if (fps < 28 && _q.tier > 0) { _q.tier--; _q.cool = 4; applyQuality(); }
  else if (fps > 55 && _q.tier < maxTier) { _q.tier++; _q.cool = 6; applyQuality(); }
}
// Hook QA ringan: posisi pemain + statistik render untuk verifikasi.
window.__vicePos = () => entities ? { x: +entities.player.pos.x.toFixed(2), z: +entities.player.pos.z.toFixed(2), mode: state.mode } : null;
window.__viceStats = () => renderer ? { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, tier: _q.tier, pr: renderer.getPixelRatio() } : null;

init().catch((err) => {
  console.error(err);
  setLoading(100, 'Gagal memuat: ' + err.message + ' — muat ulang halaman.');
});
