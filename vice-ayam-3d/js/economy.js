// AYAM KOTA 3D — economy.js
// Economy: properti, bisnis pasif (income tiap 60 dtk), bursa mini 6 emiten random walk.
// Save: saveGame/loadGame/exportSaveCode/importSaveCode (base64 JSON + checksum).
// Catatan saldo: Economy mengubah state.money & save.money langsung, lalu emit bus
// 'money'(delta, alasan) sebagai NOTIFIKASI (HUD/audio) — main jangan menambah lagi.
import { PROPERTIES, BUSINESSES, SAVE_KEY, defaultSave, bus, state, clamp, formatMoney, rand } from './config.js';

export const STOCK_DEFS = [
  { symbol: 'AYAM', name: 'Ayam Goreng Nusantara', base: 1250, vol: 0.035, drift: 0.0012 },
  { symbol: 'CLUB', name: 'Garuda Nightlife Group', base: 3400, vol: 0.05, drift: 0.0008 },
  { symbol: 'SIGN', name: 'Papan Reklame & Lampu Kota', base: 860, vol: 0.045, drift: 0.0005 },
  { symbol: 'PALM', name: 'Palm Court Resorts', base: 2100, vol: 0.028, drift: 0.001 },
  { symbol: 'AUTO', name: 'Garuda Motors', base: 5600, vol: 0.04, drift: 0.0006 },
  { symbol: 'COCO', name: 'Coco Tropical Drinks', base: 640, vol: 0.06, drift: 0.0015 },
];
// Simbol lama (save versi sebelumnya) dipetakan ke simbol baru agar portofolio tidak hilang.
const LEGACY_SYMBOLS = { VICE: 'CLUB', NEON: 'SIGN', LEON: 'AUTO' };

const NEWS = [
  { text: '🐔 AYAM viral gara-gara patung ayam raksasa di alun-alun, sahamnya terbang!', symbol: 'AYAM', shock: 0.16 },
  { text: '🌴 PALM kebanjiran turis musim panas, investor sumringah.', symbol: 'PALM', shock: 0.11 },
  { text: '🚗 AUTO recall 10 ribu mobil, sahamnya nyungsep.', symbol: 'AUTO', shock: -0.14 },
  { text: '🥥 COCO launching rasa baru, antrean mengular di pantai timur!', symbol: 'COCO', shock: 0.13 },
  { text: '🎰 CLUB kena razia klub malam, pasar panik dikit.', symbol: 'CLUB', shock: -0.12 },
  { text: '💡 SIGN dapat proyek lampu jalan kota!', symbol: 'SIGN', shock: 0.1 },
  { text: '🐔 Flu ayam lewat doang, AYAM tetap santuy.', symbol: 'AYAM', shock: -0.07 },
  { text: '🌴 Badai kecil di pantai, PALM koreksi sehat.', symbol: 'PALM', shock: -0.08 },
];

export class Economy {
  constructor(save) {
    this.save = (save && typeof save === 'object' && !Array.isArray(save)) ? save : defaultSave();
    if (!Array.isArray(this.save.properties)) this.save.properties = [];
    if (!Array.isArray(this.save.businesses)) this.save.businesses = [];
    if (!this.save.stocks || typeof this.save.stocks !== 'object') this.save.stocks = {};
    for (const [oldSym, newSym] of Object.entries(LEGACY_SYMBOLS)) {
      if (this.save.stocks[oldSym] && !this.save.stocks[newSym]) this.save.stocks[newSym] = this.save.stocks[oldSym];
      delete this.save.stocks[oldSym];
      if (this.save.stockPrices && this.save.stockPrices[oldSym] && !this.save.stockPrices[newSym]) {
        this.save.stockPrices[newSym] = this.save.stockPrices[oldSym];
      }
      if (this.save.stockPrices) delete this.save.stockPrices[oldSym];
    }
    if (state && typeof state.money === 'number' && typeof this.save.money === 'number') {
      // Saldo live di state; save mengikuti.
      this.save.money = state.money;
    }
    this.incomeTimer = 60;
    this.stockTimer = 5;
    this.newsTimer = rand(50, 110);

    // Bursa: harga awal dari save bila ada, history di-seed random walk mundur.
    const savedPrices = this.save.stockPrices || {};
    this.stocks = STOCK_DEFS.map((d) => {
      let price = savedPrices[d.symbol] > 0 ? savedPrices[d.symbol] : d.base * rand(0.85, 1.2);
      const history = [];
      let p = price * rand(0.9, 1.05);
      for (let i = 0; i < 40; i++) {
        p = Math.max(10, p * (1 + rand(-d.vol, d.vol) + d.drift));
        history.push(Math.round(p));
      }
      price = Math.max(10, Math.round(price));
      history.push(price);
      return { symbol: d.symbol, name: d.name, price, history, vol: d.vol, drift: d.drift, base: d.base, change: 0 };
    });
    // Normalisasi portofolio save: {SYM:{qty,avg}} (toleran format lama {SYM:qty}).
    for (const s of this.stocks) {
      const e = this.save.stocks[s.symbol];
      if (typeof e === 'number') this.save.stocks[s.symbol] = { qty: Math.max(0, Math.floor(e)), avg: s.price };
      else if (!e || typeof e !== 'object') this.save.stocks[s.symbol] = { qty: 0, avg: 0 };
      else {
        e.qty = Math.max(0, Math.floor(e.qty || 0));
        e.avg = Math.max(0, e.avg || 0);
      }
    }
  }

  // ---------- saldo ----------
  get money() { return state && typeof state.money === 'number' ? state.money : (this.save.money || 0); }

  _changeMoney(delta, reason) {
    if (state && typeof state.money === 'number') state.money = Math.round(state.money + delta);
    this.save.money = this.money;
    bus.emit('moneyChanged', Math.round(delta)); // saldo sudah diubah di sini; 'money' = permintaan tambah dari modul lain
  }

  // ---------- properti & bisnis ----------
  ownsProperty(id) { return Array.isArray(this.save.properties) && this.save.properties.includes(id); }
  ownsBusiness(id) { return Array.isArray(this.save.businesses) && this.save.businesses.includes(id); }

  buyProperty(id) {
    const def = (PROPERTIES || []).find((p) => p.id === id);
    if (!def) return false;
    if (this.ownsProperty(id)) { bus.emit('toast', `${def.name} udah punyamu, bos.`); return false; }
    if (this.money < def.price) {
      bus.emit('toast', `Duit kurang, bos! ${def.name} harganya ${formatMoney(def.price)}, saldomu ${formatMoney(this.money)}.`);
      return false;
    }
    this._changeMoney(-def.price, `Beli properti ${def.name}`);
    this.save.properties.push(id);
    bus.emit('toast', `🏠 ${def.name} resmi jadi milikmu, bos! Safehouse baru kebuka.`);
    bus.emit('propertyBought', def);
    bus.emit('save');
    return true;
  }

  buyBusiness(id) {
    const def = (BUSINESSES || []).find((b) => b.id === id);
    if (!def) return false;
    if (this.ownsBusiness(id)) { bus.emit('toast', `${def.name} udah punyamu, bos.`); return false; }
    if (this.money < def.price) {
      bus.emit('toast', `Duit kurang, bos! ${def.name} harganya ${formatMoney(def.price)}, saldomu ${formatMoney(this.money)}.`);
      return false;
    }
    this._changeMoney(-def.price, `Beli bisnis ${def.name}`);
    this.save.businesses.push(id);
    bus.emit('toast', `🏢 ${def.name} dibeli! Cuan pasif ${formatMoney(def.incomePerMin)}/menit mulai ngalir.`);
    bus.emit('businessBought', def);
    bus.emit('save');
    return true;
  }

  incomePerMinute() {
    return (BUSINESSES || [])
      .filter((b) => this.ownsBusiness(b.id))
      .reduce((sum, b) => sum + (b.incomePerMin || 0), 0);
  }

  // ---------- bursa ----------
  _stock(symbol) { return this.stocks.find((s) => s.symbol === symbol) || null; }

  buyStock(symbol, qty) {
    const s = this._stock(symbol);
    qty = Math.floor(Number(qty) || 0);
    if (!s || qty <= 0) return false;
    const cost = s.price * qty;
    if (this.money < cost) {
      bus.emit('toast', `Saldo kurang buat beli ${qty} lot ${symbol} (${formatMoney(cost)}), bos.`);
      return false;
    }
    if (!this.save.stocks[symbol] || typeof this.save.stocks[symbol] !== 'object') {
      this.save.stocks[symbol] = { qty: 0, avg: 0 };
    }
    const hold = this.save.stocks[symbol];
    hold.avg = hold.qty > 0 ? (hold.avg * hold.qty + cost) / (hold.qty + qty) : s.price;
    hold.qty += qty;
    this._changeMoney(-cost, `Beli saham ${symbol}`);
    bus.emit('toast', `📈 Beli ${qty} ${symbol} @ ${formatMoney(s.price)} = ${formatMoney(cost)}`);
    bus.emit('stockTrade', { symbol, qty, price: s.price, side: 'buy' });
    return true;
  }

  sellStock(symbol, qty) {
    const s = this._stock(symbol);
    qty = Math.floor(Number(qty) || 0);
    if (!s || qty <= 0) return false;
    const hold = this.save.stocks[symbol];
    if (!hold || hold.qty < qty) {
      bus.emit('toast', `Kamu cuma punya ${hold ? hold.qty : 0} ${symbol}, bos.`);
      return false;
    }
    const proceeds = s.price * qty;
    const profit = Math.round((s.price - hold.avg) * qty);
    hold.qty -= qty;
    if (hold.qty === 0) hold.avg = 0;
    this._changeMoney(proceeds, `Jual saham ${symbol}`);
    bus.emit('toast', profit >= 0
      ? `📈 Jual ${qty} ${symbol} @ ${formatMoney(s.price)} — cuan ${formatMoney(profit)}, goks!`
      : `📉 Jual ${qty} ${symbol} @ ${formatMoney(s.price)} — rugi ${formatMoney(-profit)}, sabar bos.`);
    bus.emit('stockTrade', { symbol, qty, price: s.price, side: 'sell', profit });
    return true;
  }

  portfolioValue() {
    let total = 0;
    for (const s of this.stocks) {
      const hold = this.save.stocks[s.symbol];
      if (hold) total += hold.qty * s.price;
    }
    return Math.round(total);
  }

  portfolioProfit() {
    let total = 0;
    for (const s of this.stocks) {
      const hold = this.save.stocks[s.symbol];
      if (hold && hold.qty > 0) total += (s.price - hold.avg) * hold.qty;
    }
    return Math.round(total);
  }

  netWorth() {
    const propValue = (PROPERTIES || []).filter((p) => this.ownsProperty(p.id)).reduce((a, p) => a + p.price, 0);
    const bizValue = (BUSINESSES || []).filter((b) => this.ownsBusiness(b.id)).reduce((a, b) => a + b.price, 0);
    return Math.round(this.money + this.portfolioValue() + propValue + bizValue);
  }

  _tickStocks() {
    for (const s of this.stocks) {
      const old = s.price;
      // Random walk + mean reversion ke harga dasar biar tidak meledak/habis.
      const reversion = clamp((s.base - s.price) / s.base, -0.6, 0.6) * 0.012;
      const shock = rand(-s.vol, s.vol) + s.drift + reversion;
      s.price = Math.max(10, Math.round(s.price * (1 + shock)));
      s.change = old > 0 ? (s.price - old) / old : 0;
      s.history.push(s.price);
      if (s.history.length > 80) s.history.shift();
    }
    this.save.stockPrices = {};
    for (const s of this.stocks) this.save.stockPrices[s.symbol] = s.price;
    bus.emit('stocks', this.stocks);
  }

  _tickNews() {
    const item = NEWS[Math.floor(rand(0, NEWS.length)) % NEWS.length];
    const s = this._stock(item.symbol);
    if (s) {
      s.price = Math.max(10, Math.round(s.price * (1 + item.shock)));
      s.change = item.shock;
      s.history.push(s.price);
      if (s.history.length > 80) s.history.shift();
      this.save.stockPrices = this.save.stockPrices || {};
      this.save.stockPrices[s.symbol] = s.price;
    }
    bus.emit('toast', `📰 ${item.text}`);
    bus.emit('stockNews', item);
  }

  // ---------- update ----------
  update(dt) {
    dt = Math.min(Math.max(0, Number(dt) || 0), 0.1);
    // Bisnis pasif: income tiap 60 detik permainan.
    this.incomeTimer -= dt;
    if (this.incomeTimer <= 0) {
      this.incomeTimer += 60;
      const income = this.incomePerMinute();
      if (income > 0) {
        this._changeMoney(income, 'Pendapatan bisnis');
        bus.emit('toast', `💸 Pendapatan bisnis masuk ${formatMoney(income)}, bos. Santuy cuan!`);
      }
    }
    // Bursa: harga bergerak tiap 5 detik.
    this.stockTimer -= dt;
    if (this.stockTimer <= 0) {
      this.stockTimer += 5;
      this._tickStocks();
    }
    this.newsTimer -= dt;
    if (this.newsTimer <= 0) {
      this.newsTimer = rand(60, 140);
      this._tickNews();
    }
  }
}

// ================= save / load / kode ekspor =================

function checksum(str) {
  // FNV-1a 32-bit -> hex 8 digit.
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

// Gabungkan data mentah ke defaultSave() + validasi tipe, biar save korup tidak bikin crash.
function sanitizeSave(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const save = defaultSave();
  const num = (v, fb) => (typeof v === 'number' && Number.isFinite(v) ? v : fb);
  save.money = Math.round(num(raw.money, save.money));
  save.health = clamp(num(raw.health, save.health), 0, 100);
  save.armor = clamp(num(raw.armor, save.armor), 0, 100);
  save.outfit = Math.max(0, Math.floor(num(raw.outfit, 0)));
  save.wanted = clamp(Math.floor(num(raw.wanted, 0)), 0, 5);
  save.playSec = Math.max(0, num(raw.playSec, 0));
  if (typeof raw.currentWeapon === 'string') save.currentWeapon = raw.currentWeapon;
  else if (typeof raw.currentWeapon === 'number' && Number.isFinite(raw.currentWeapon)) {
    save.currentWeapon = Math.max(0, Math.floor(raw.currentWeapon));
  }
  if (raw.weapons && typeof raw.weapons === 'object') {
    save.weapons = {};
    for (const [id, e] of Object.entries(raw.weapons)) {
      if (e && typeof e === 'object') {
        save.weapons[id] = { owned: !!e.owned, ammo: Math.max(0, Math.floor(num(e.ammo, 0))) };
      }
    }
    if (!save.weapons.fists) save.weapons.fists = { owned: true, ammo: 0 };
  }
  for (const key of ['properties', 'businesses', 'missionsDone', 'stuntsDone', 'ayamFound']) {
    if (Array.isArray(raw[key])) {
      save[key] = [...new Set(raw[key].filter((v) => typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v))))];
    }
  }
  if (raw.stocks && typeof raw.stocks === 'object') {
    save.stocks = {};
    for (const [sym, e] of Object.entries(raw.stocks)) {
      if (typeof e === 'number') save.stocks[sym] = { qty: Math.max(0, Math.floor(e)), avg: 0 };
      else if (e && typeof e === 'object') {
        save.stocks[sym] = { qty: Math.max(0, Math.floor(num(e.qty, 0))), avg: Math.max(0, num(e.avg, 0)) };
      }
    }
  }
  if (raw.stockPrices && typeof raw.stockPrices === 'object') {
    save.stockPrices = {};
    for (const [sym, p] of Object.entries(raw.stockPrices)) {
      if (typeof p === 'number' && p > 0) save.stockPrices[sym] = p;
    }
  }
  if (raw.pos && typeof raw.pos === 'object') {
    save.pos = {
      x: clamp(num(raw.pos.x, save.pos ? save.pos.x : 380), -900, 900),
      z: clamp(num(raw.pos.z, save.pos ? save.pos.z : -240), -900, 900),
      heading: num(raw.pos.heading, 0),
    };
  }
  return save;
}

export function saveGame(save) {
  const clean = sanitizeSave(save);
  if (!clean) return false;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(clean));
    return true;
  } catch (e) {
    return false; // storage penuh / diblokir browser
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return sanitizeSave(JSON.parse(raw));
  } catch (e) {
    return null;
  }
}

export function hasSave() {
  try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
}

export function deleteSave() {
  try { localStorage.removeItem(SAVE_KEY); return true; } catch (e) { return false; }
}

const CODE_PREFIX = 'AYAMKOTA1';
const LEGACY_CODE_PREFIX = 'VICEAYAM1'; // kode save lama tetap bisa diimpor

export function exportSaveCode(save) {
  const clean = sanitizeSave(save) || defaultSave();
  const json = JSON.stringify(clean);
  // Base64 aman Unicode: encode UTF-8 dulu.
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  const payload = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${CODE_PREFIX}.${payload}.${checksum(payload)}`;
}

export function importSaveCode(code) {
  if (!code || typeof code !== 'string') return null;
  const parts = code.trim().replace(/\s+/g, '').split('.');
  if (parts.length !== 3 || (parts[0] !== CODE_PREFIX && parts[0] !== LEGACY_CODE_PREFIX)) return null;
  const payload = parts[1];
  if (checksum(payload) !== parts[2].toLowerCase()) return null; // kode rusak / diubah
  try {
    let b64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    return sanitizeSave(JSON.parse(json));
  } catch (e) {
    return null;
  }
}
