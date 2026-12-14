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
let camYaw = Math.PI, camPitch = 0.32, camDist = 11;
let keys = {}, firing = false, aiming = false, panelOpen = null;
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
  setLoading(8, 'Nyiapin renderer neon…');
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.id = 'game';
  document.body.prepend(renderer.domElement);
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x2a1540, 220, 1150);
  camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 4200);
  camera.position.set(380, 60, -420);

  hemi = new THREE.HemisphereLight(0xffd9ec, 0x24304d, 0.75);
  scene.add(hemi);
  sun = new THREE.DirectionalLight(0xffe3b3, 2.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -70; sun.shadow.camera.right = 70;
  sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70;
  sun.shadow.camera.far = 420;
  scene.add(sun); scene.add(sun.target);
  await nextFrame();

  setLoading(22, 'Ngecat tekstur kota…');
  const textures = makeTextures();
  sky = createSky(); scene.add(sky.mesh);
  ocean = createOcean(4200); scene.add(ocean.mesh);
  await nextFrame();

  setLoading(42, 'Ngebangun 5 distrik Leonida…');
  world = new World(scene, textures);
  await nextFrame();

  setLoading(60, 'Parkir kendaraan & nyalain mesin…');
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

  setLoading(74, 'Ngebangunin warga & polisi…');
  entities = new EntityManager(scene, world, vehicles, textures);
  weapons = new WeaponManager(scene);
  if (entities.player.handR) weapons.attachTo(entities.player.handR);
  await nextFrame();

  setLoading(86, 'Nyiapin misi, bursa & radio…');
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

  setLoading(100, 'Gas, tuan muda! 🐥');
  setTimeout(() => {
    $('loading').classList.add('hidden');
    $('menu').classList.remove('hidden');
    state.mode = 'menu';
    if (!hasSave()) $('btn-continue').style.opacity = '.45';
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
  if (!silent) bus.emit('toast', ok ? '💾 Game tersimpan, bos.' : 'Gagal menyimpan.');
  return ok;
}

// ---------------- mulai / menu ----------------
function startGame(fresh) {
  audio.init(); audio.resume();
  if (fresh) {
    save = defaultSave();
    missions = new MissionManager(scene, save);
    economy = new Economy(save);
    entities.clearWanted();
    entities.respawnAt(356, -206, Math.PI);
    applySaveToState(false);
    state.health = 100; state.armor = 0; state.money = 500;
    camYaw = Math.PI;
  } else {
    const s = loadGame();
    if (s) { save = s; missions = new MissionManager(scene, save); economy = new Economy(save); }
    applySaveToState(true);
    camYaw = entities.player.heading;
  }
  exitVehicle(true);
  $('menu').classList.add('hidden');
  $('pause').classList.add('hidden');
  $('hud').classList.remove('hidden');
  state.mode = 'playing';
  started = true;
  touch.setMode('foot');
  hud.toast(fresh ? 'Selamat datang di Leonida, tuan muda! Ikuti pilar kuning buat misi pertama.' : 'Lanjut lagi, bos. Kota nungguin lo.');
  bus.emit('objective', 'Jelajahi kota, sikat misi, atau ngebut di Ocean Beach 🌴');
}
function quitToMenu() {
  doSave(true);
  exitVehicle(true);
  state.mode = 'menu';
  $('pause').classList.add('hidden');
  $('hud').classList.add('hidden');
  $('menu').classList.remove('hidden');
  closePanels();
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
    hud.toast('🔑 Kode save disalin!');
  },
  onImportCode: () => {
    const s = importSaveCode($('savecode-text').value.trim());
    if (!s) { hud.toast('Kode save nggak valid, bos.'); return; }
    save = s; saveGame(save);
    missions = new MissionManager(scene, save);
    economy = new Economy(save);
    applySaveToState(true);
    closePanels();
    hud.toast('✅ Progres dari kode save dimuat!');
  },
  onCloseShop: () => { panelOpen = null; },
  onCloseWardrobe: () => { panelOpen = null; },
  onCloseSaveCode: () => { panelOpen = null; },
  onClosePhone: () => { panelOpen = null; },
  onWaypoint: (x, z) => {
    state.waypoint = (x === null || x === undefined) ? null : { x, z };
    if (state.waypoint) hud.toast('📍 Waypoint dipasang. Ikuti garis ungu di minimap.');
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
  $('shop-title').textContent = '🔫 Ammu-Nation';
  const wrap = $('shop-items'); wrap.innerHTML = '';
  for (const def of WEAPON_DEFS.slice(1)) {
    const owned = weapons.owned[def.id];
    const label = owned
      ? `${def.name} — beli peluru x${def.mag * 2} · ${formatMoney(def.ammoPrice)}`
      : `${def.name} — ${formatMoney(def.price)}`;
    wrap.appendChild(shopItem(label, () => {
      const cost = owned ? def.ammoPrice : def.price;
      if (state.money < cost) { hud.toast('Duit kurang, bos. Sikat misi dulu.'); return; }
      state.money -= cost;
      weapons.give(def.id, owned ? def.mag * 2 : def.mag * 3);
      weapons.switchTo(WEAPON_DEFS.indexOf(def));
      hud.toast(`🔫 ${def.name} siap dipakai!`);
      openAmmu();
    }, state.money < (owned ? def.ammoPrice : def.price)));
  }
  wrap.appendChild(shopItem(`🛡️ Armor penuh — $400`, () => {
    if (state.money < 400) { hud.toast('Duit kurang, bos.'); return; }
    state.money -= 400; state.armor = 100; hud.toast('🛡️ Armor penuh!');
  }, state.money < 400 || state.armor >= 100));
  wrap.appendChild(shopItem(`❤️ Obat / health penuh — $150`, () => {
    if (state.money < 150) { hud.toast('Duit kurang, bos.'); return; }
    state.money -= 150; state.health = 100; hud.toast('❤️ Badan segar lagi!');
  }, state.money < 150 || state.health >= 100));
}
function openSpray() {
  openPanel('shop');
  $('shop-title').textContent = "🎨 Pay'n'Spray & Mod Shop";
  const wrap = $('shop-items'); wrap.innerHTML = '';
  const veh = state.inVehicle;
  wrap.appendChild(shopItem(`🔧 Perbaiki kendaraan + hapus bintang — $250`, () => {
    if (!veh) { hud.toast('Bawa kendaraan lo masuk dulu, bos.'); return; }
    if (state.money < 250) { hud.toast('Duit kurang, bos.'); return; }
    state.money -= 250; veh.repair(); veh.flatTires = false;
    entities.clearWanted();
    hud.toast("✨ Kinclong! Bintang polisi ilang.");
    closePanels();
  }, !veh || state.money < 250));
  const colors = ['#ff2e88', '#00e5ff', '#ffe600', '#7c4dff', '#00e676', '#ff6d00', '#f5f5f5', '#111111'];
  const names = ['Pink Vice', 'Cyan Neon', 'Kuning Leonida', 'Ungu Sunset', 'Hijau Palm', 'Oranye Api', 'Putih Krim', 'Hitam Malam'];
  colors.forEach((c, i) => {
    wrap.appendChild(shopItem(`<span class="swatch" style="background:${c}"></span> Cat ${names[i]} — $120`, () => {
      if (!veh) { hud.toast('Bawa kendaraan lo masuk dulu, bos.'); return; }
      if (state.money < 120) { hud.toast('Duit kurang, bos.'); return; }
      state.money -= 120; veh.setColor(c);
      hud.toast(`🎨 Cat ${names[i]} nempel!`);
    }, !veh || state.money < 120));
  });
  wrap.appendChild(shopItem(`🚀 Upgrade mesin + nitro permanen sesi ini — $800`, () => {
    if (!veh) { hud.toast('Bawa kendaraan lo masuk dulu, bos.'); return; }
    if (state.money < 800) { hud.toast('Duit kurang, bos.'); return; }
    state.money -= 800; veh.maxSpeed *= 1.18; veh.nitroFuel = 100;
    hud.toast('🚀 Mesin makin galak!');
  }, !veh || state.money < 800));
}
function openPropertyShop() {
  openPanel('shop');
  $('shop-title').textContent = '🏠 Properti & Bisnis Leonida';
  const wrap = $('shop-items'); wrap.innerHTML = '';
  for (const p of PROPERTIES) {
    const owned = economy.ownsProperty(p.id);
    wrap.appendChild(shopItem(
      `${owned ? '✅' : '🏠'} ${p.name} — ${owned ? 'punyamu (save + wardrobe)' : formatMoney(p.price)}<small>${p.desc || ''}</small>`,
      () => { if (economy.buyProperty(p.id)) { doSave(true); openPropertyShop(); } },
      owned));
  }
  for (const b of BUSINESSES) {
    const owned = economy.ownsBusiness(b.id);
    wrap.appendChild(shopItem(
      `${owned ? '✅' : '💼'} ${b.name} — ${owned ? `ngasih ${formatMoney(b.incomePerMin)}/menit` : formatMoney(b.price)}<small>${b.desc || ''}</small>`,
      () => { if (economy.buyBusiness(b.id)) { doSave(true); openPropertyShop(); } },
      owned));
  }
}
function renderWardrobe() {
  const wrap = $('wardrobe-items'); wrap.innerHTML = '';
  const names = ['Teal Pastel Vice', 'Pink Neon', 'Kemeja Palma', 'Jas Putih Kage', 'Ungu Sunset', 'Hitam Stealth'];
  names.forEach((n, i) => {
    const b = shopItem(`${state.outfit === i ? '✅' : '👔'} ${n}`, () => {
      state.outfit = i; entities.player.setOutfit(i); doSave(true); renderWardrobe();
      hud.toast(`👔 Outfit ${n} dipakai!`);
    });
    b.classList.add('wardrobe-item');
    wrap.appendChild(b);
  });
}
function renderPhone() {
  $('phone-money').innerHTML =
    `💵 ${formatMoney(state.money)} · Portofolio ${formatMoney(economy.portfolioValue())} · Bisnis ${formatMoney(economy.incomePerMinute())}/mnt`;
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
    hud.toast('🚗 Dibajak! Pemiliknya nggak senang…');
    veh.driver = null;
  }
  state.inVehicle = veh;
  veh.occupied = true; veh.driver = 'player';
  entities.player.group.visible = veh.kind === 'moto';
  camYaw = veh.heading;
  touch.setMode(veh.kind === 'heli' ? 'heli' : veh.kind === 'boat' ? 'boat' : 'car');
  audio.setRadioActive(true);
  audio.setRadio(state.radio);
  bus.emit('vehicleEnter', veh);
  hud.radioBanner(RADIO_STATIONS[state.radio] ? RADIO_STATIONS[state.radio].name || RADIO_STATIONS[state.radio] : 'Radio');
  if (veh.type === 'taxi') hud.toast('🚕 Tekan T buat mulai Taxi Driver');
  if (veh.type === 'police' || veh.type === 'swat') hud.toast('🚓 Tekan T buat mode Vigilante');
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
  if (!silent) bus.emit('vehicleExit', veh);
  touch.setMode('foot');
  audio.setRadioActive(false);
  audio.setEngine({ active: false });
}

// ---------------- interaksi titik ----------------
function nearestInteraction() {
  const p = state.inVehicle ? state.inVehicle.pos : entities.player.pos;
  const spots = [
    { kind: 'ammu', x: SHOP_POINTS.ammu.x, z: SHOP_POINTS.ammu.z, label: 'F — Masuk Ammu-Nation 🔫' },
    ...SHOP_POINTS.spray.map((s) => ({ kind: 'spray', x: s.x, z: s.z, label: "F — Pay'n'Spray & Mod Shop 🎨" })),
    ...PROPERTIES.map((pr) => ({ kind: 'property', x: pr.x, z: pr.z, label: economy.ownsProperty(pr.id) ? `F — Safehouse ${pr.name} (save+wardrobe)` : `F — Beli ${pr.name} ${formatMoney(pr.price)}` })),
    ...BUSINESSES.map((b) => ({ kind: 'property', x: b.x, z: b.z, label: economy.ownsBusiness(b.id) ? `💼 ${b.name} (milikmu)` : `F — Beli bisnis ${b.name} ${formatMoney(b.price)}` })),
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
      hud.toast('🚁 Mendarat dulu baru turun, bos!');
      return;
    }
    exitVehicle(false);
  } else if (veh) enterVehicle(veh);
}

function cycleRadio() {
  if (!state.inVehicle) { hud.toast('📻 Radio cuma bunyi di kendaraan, bos.'); return; }
  const name = audio.cycleRadio();
  state.radio = audio.radio;
  hud.radioBanner(name);
  bus.emit('radio', name);
}
function cycleCamera() {
  state.cameraMode = (state.cameraMode + 1) % 3;
  hud.toast(['📷 Kamera jauh', '📷 Kamera dekat', '📷 Kamera kap (first-person)'][state.cameraMode]);
}

// ---------------- input ----------------
function bindInput() {
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if ([' ', 'tab', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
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
      else hud.toast('Mode T cuma di taksi / mobil polisi, bos.');
    }
    if (k === 'tab') hud.showWeaponWheel(
      WEAPON_DEFS.map((w) => ({ name: w.name, owned: !!weapons.owned[w.id] })), weapons.current);
  });
  addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
    if (e.key.toLowerCase() === 'tab') hud.hideWeaponWheel();
  });
  addEventListener('wheel', (e) => {
    if (state.mode === 'playing' && !panelOpen) weapons.next(e.deltaY > 0 ? 1 : -1);
  }, { passive: true });
  addEventListener('contextmenu', (e) => e.preventDefault());

  // mouse: drag putar kamera, klik kiri tembak, klik kanan bidik
  let dragging = false, moved = 0, lx = 0, ly = 0, downAt = 0;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => {
    audio.init(); audio.resume();
    if (e.pointerType === 'touch') { lx = e.clientX; ly = e.clientY; dragging = true; moved = 0; return; }
    if (e.button === 2) { aiming = true; return; }
    if (e.button === 0) {
      dragging = true; moved = 0; lx = e.clientX; ly = e.clientY; downAt = performance.now();
      firing = true;
    }
  });
  addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lx, dy = e.clientY - ly;
    lx = e.clientX; ly = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (state.mode === 'playing') {
      camYaw -= dx * 0.0052;
      camPitch = clamp(camPitch + dy * 0.004, -0.12, 1.15);
    }
  });
  addEventListener('pointerup', (e) => {
    if (e.button === 2) aiming = false;
    if (e.button === 0) { firing = false; dragging = false; }
    if (e.pointerType === 'touch') dragging = false;
  });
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
    state.health = 100;
    state.mode = 'playing';
    hud.toast('🏥 Bangun di rumah sakit. Biaya perawatan kepotong 10%.');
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
    state.health = 100;
    state.mode = 'playing';
    hud.toast('🚓 Bebas bersyarat. Senjata berat disita, denda 15%.');
    doSave(true);
  }, 3200);
}

function onResize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}

// ---------------- update per langkah fisika ----------------
function step(dt) {
  // jam dunia
  state.hour = (state.hour + dt * 24 / CONFIG.dayLengthSec) % 24;
  const t = performance.now() / 1000;
  sky.update(state.hour, t);
  ocean.update(t, sky.sunDir, sky.nightFactor);
  const focus = state.inVehicle ? state.inVehicle.pos : entities.player.pos;
  sky.mesh.position.set(focus.x, 0, focus.z);
  sun.position.set(focus.x + sky.sunDir.x * 220, Math.max(28, sky.sunDir.y * 220), focus.z + sky.sunDir.z * 220);
  sun.target.position.set(focus.x, 0, focus.z);
  sun.intensity = lerp(0.12, 2.1, clamp(sky.sunDir.y * 1.6, 0, 1));
  sun.color.copy(sky.sunColor);
  hemi.intensity = lerp(0.32, 0.85, sky.ambient);
  scene.fog.color.setHSL(0.78, 0.55, lerp(0.05, 0.42, sky.ambient));
  scene.fog.near = lerp(150, 260, sky.ambient);
  scene.fog.far = lerp(760, 1250, sky.ambient);

  if (state.mode === 'menu') {
    menuT += dt;
    const a = menuT * 0.07;
    camera.position.set(Math.sin(a) * 330, 92 + Math.sin(menuT * 0.23) * 26, Math.cos(a) * 330 - 60);
    camera.lookAt(120, 12, -120);
    world.update(dt, camera.position, state.hour);
    vehicles.update(dt, { playerPos: camera.position, waveHeight: (x, z) => ocean.waveHeight(x, z, t), nightFactor: sky.nightFactor });
    entities.update(dt, { input: { moveX: 0, moveZ: 0 }, camYaw: 0, driving: true, waveHeight: (x, z) => ocean.waveHeight(x, z, t) });
    return;
  }
  if (state.mode !== 'playing') return;

  // --- input gabungan PC + sentuh ---
  const ti = touch.input;
  const fwd = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
  const side = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  const touchFwd = clamp(-(ti.moveZ || 0), -1, 1);
  const touchSide = clamp(ti.moveX || 0, -1, 1);
  const moveZ = clamp(fwd + touchFwd, -1, 1);
  const moveX = clamp(side + touchSide, -1, 1);
  const sprint = !!(keys.shift || ti.sprint);
  const jump = !!(keys[' '] || ti.jump);
  const veh = state.inVehicle;

  if (veh) {
    const c = veh.controls;
    c.throttle = moveZ;
    c.steer = -moveX; // D = kanan layar = steer negatif (konvensi vehicles.js)
    c.brake = (keys[' '] || ti.brake) ? 1 : (moveZ < 0 && veh.speed > 2 ? 1 : 0);
    c.handbrake = !!(keys[' '] || ti.brake);
    c.nitro = !!(keys.shift || ti.nitro);
    c.up = (keys.shift || ti.up) ? 1 : 0;
    c.down = (keys[' '] || ti.down) ? 1 : 0;
    c.yaw = ((keys.q ? 1 : 0) - (keys.e ? 1 : 0)) + (veh.kind === 'heli' ? -moveX * 0 : 0);
    if (veh.kind === 'heli') { c.throttle = moveZ; c.steer = moveX; }
    // pemain menempel di kendaraan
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
  if (ti.interact) { ti.interact = false; doInteract(); }

  entities.update(dt, {
    input: { moveX, moveZ, sprint, jump },
    camYaw, driving: !!veh,
    waveHeight: (x, z) => ocean.waveHeight(x, z, t),
  });
  vehicles.update(dt, {
    playerPos: focus, waveHeight: (x, z) => ocean.waveHeight(x, z, t),
    nightFactor: sky.nightFactor, hour: state.hour,
    onExplode: (v) => { if (state.inVehicle === v) { exitVehicle(true); entities.damagePlayer(35); } },
  });
  world.update(dt, focus, state.hour);

  // --- senjata ---
  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);
  const origin = (veh ? veh.pos.clone().add(new THREE.Vector3(0, 1.6, 0))
    : entities.player.pos.clone().add(new THREE.Vector3(0, 1.55, 0)));
  weapons.update(dt, {
    firing: (firing || ti.fire) && !panelOpen,
    aiming: aiming || ti.aim,
    origin, direction: camDir,
    targets: [...entities.getTargets(), ...extraTargets],
    inVehicle: !!veh, playerPos: entities.player.pos,
    reload: !!keys.r && !veh ? false : false, // R = radio; reload otomatis
    onShoot: () => entities.player.playAnim && entities.player.playAnim('shoot'),
  });
  state.weaponIndex = weapons.current;

  // --- misi & ekonomi ---
  extraTargets = [];
  missions.update(dt, {
    playerPos: focus, inVehicle: !!veh, vehicleType: veh ? veh.type : null,
    speed: veh ? veh.speed : entities.player.speed || 0,
    vehicles, extraTargets,
    addMoney: (n) => { state.money = Math.round(state.money + n); },
    setWaypoint: (x, z) => { state.waypoint = { x, z }; },
    clearWaypoint: () => { state.waypoint = null; },
  });
  economy.update(dt);
  audio.update(dt);

  // --- distrik & prompt ---
  districtT -= dt;
  if (districtT <= 0) {
    districtT = 0.6;
    const d = world.districtAt(focus.x, focus.z);
    if (d && d !== lastDistrict) { lastDistrict = d; state.district = d; hud.districtBanner(d); }
    const spot = nearestInteraction();
    const nearVeh = !veh && vehicles.nearest(entities.player.pos, 5.5);
    const prompt = $('interact-prompt');
    if (spot && !panelOpen) { prompt.textContent = spot.label; prompt.classList.remove('hidden'); }
    else if (nearVeh) { prompt.textContent = `F — Naik ${nearVeh.def.name}`; prompt.classList.remove('hidden'); }
    else if (veh && veh.type === 'taxi') { prompt.textContent = 'T — Mulai Taxi Driver 🚕'; prompt.classList.remove('hidden'); }
    else if (veh && (veh.type === 'police' || veh.type === 'swat')) { prompt.textContent = 'T — Mode Vigilante 🚓'; prompt.classList.remove('hidden'); }
    else prompt.classList.add('hidden');
  }

  // autosave
  autosaveT += dt;
  if (autosaveT > 20) { autosaveT = 0; doSave(true); }
  if (panelOpen === 'phone') renderPhoneThrottled(dt);

  updateCamera(dt);
  hud.update(dt, {
    playerPos: focus, heading: veh ? veh.heading : entities.player.heading, camYaw,
    health: state.health, armor: state.armor, money: state.money, wanted: state.wanted,
    weaponName: weapons.def.name, ammo: weapons.ammoText(),
    speedKmh: veh ? Math.abs(veh.speed) * 3.6 : 0,
    altitude: veh && veh.kind === 'heli' ? veh.pos.y : null,
    inVehicle: !!veh, waypoint: state.waypoint,
    markers: missions.getMarkers ? missions.getMarkers() : [],
    policePos: entities.police.map((p) => p.veh ? p.veh.pos : p.pos).filter(Boolean),
    district: state.district, hour: state.hour,
    aiming: aiming || ti.aim,
  });
  const hh = Math.floor(state.hour), mm = Math.floor((state.hour - hh) * 60);
  if (clockEl()) clockEl().textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

let phoneT = 0;
function renderPhoneThrottled(dt) { phoneT -= dt; if (phoneT <= 0) { phoneT = 1; renderPhone(); } }

function updateCamera(dt) {
  const veh = state.inVehicle;
  const target = veh ? veh.pos : entities.player.pos;
  const speedBoost = veh ? clamp(Math.abs(veh.speed) / 55, 0, 1) : 0;
  if (!keys.w && veh && Math.abs(veh.speed) > 6) {
    // kamera perlahan menyelaraskan diri ke arah kendaraan
    camYaw = angleLerp(camYaw, veh.heading, dt * 1.6);
  }
  recoilKick = Math.max(0, recoilKick - dt * 0.25);
  shake = Math.max(0, shake - dt * 2.2);
  const shakeX = (Math.random() - 0.5) * shake * 0.5;
  const shakeY = (Math.random() - 0.5) * shake * 0.5;

  if (state.cameraMode === 2 && veh) {
    // hood / first-person
    const f = new THREE.Vector3(Math.sin(veh.heading), 0, Math.cos(veh.heading));
    camera.position.copy(veh.pos).addScaledVector(f, veh.kind === 'heli' ? 2.4 : 1.1);
    camera.position.y += veh.kind === 'heli' ? 1.6 : 1.25;
    const look = camera.position.clone().add(new THREE.Vector3(
      Math.sin(camYaw) * Math.cos(camPitch), -Math.sin(camPitch) + recoilKick, Math.cos(camYaw) * Math.cos(camPitch)));
    camera.lookAt(look);
  } else {
    const baseDist = state.cameraMode === 1 ? 6.5 : (veh ? 12.5 : 10);
    camDist = lerp(camDist, baseDist + speedBoost * 3.5 - ((aiming || touch.input.aim) ? 3.2 : 0), dt * 5);
    const cx = target.x - Math.sin(camYaw) * Math.cos(camPitch) * camDist;
    const cz = target.z - Math.cos(camYaw) * Math.cos(camPitch) * camDist;
    let cy = target.y + 2.1 + Math.sin(camPitch) * camDist;
    cy = Math.max(cy, world.groundHeight(cx, cz) + 0.7, 1.2);
    camera.position.lerp(new THREE.Vector3(cx + shakeX, cy + shakeY, cz), 1 - Math.pow(0.0001, dt));
    camera.lookAt(target.x, target.y + 1.7 + recoilKick * 4, target.z);
  }
  const targetFov = 62 + (veh && veh.nitroActive ? 11 : 0) + speedBoost * 5;
  if (Math.abs(camera.fov - targetFov) > 0.1) {
    camera.fov = lerp(camera.fov, targetFov, dt * 6);
    camera.updateProjectionMatrix();
  }
}

// ---------------- loop utama ----------------
let last = performance.now(), acc = 0;
function loop(now) {
  requestAnimationFrame(loop);
  let frame = Math.min(0.1, (now - last) / 1000);
  last = now;
  const scale = state.slowmo || 1;
  acc += frame * scale;
  const stepDt = 1 / 60;
  let n = 0;
  while (acc >= stepDt && n < 4) { step(stepDt); acc -= stepDt; n++; }
  if (n === 4) acc = 0;
  renderer.render(scene, camera);
}

init().catch((err) => {
  console.error(err);
  setLoading(100, 'Waduh, gagal muat: ' + err.message + ' — coba refresh, bos.');
});
