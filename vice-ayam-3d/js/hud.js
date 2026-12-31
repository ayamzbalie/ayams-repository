// ============================================================
// VICE AYAM 3D — HUD + TouchControls.
// Minimap canvas berputar mengikuti camYaw, peta besar klik
// waypoint, toast/objective/banner/dialog/weapon wheel,
// overlay WASTED/BUSTED, joystick analog + tombol kontekstual.
//
// Konvensi TouchControls.input:
//   moveX: -1 kiri … +1 kanan
//   moveZ: -1 dorong ke ATAS (maju) … +1 ke bawah (mundur)
//   (sama kayak sumbu lokal Three.js: maju = -Z)
// ============================================================
import { clamp, formatMoney, bus, state } from './config.js';

// Batas dunia buat peta besar (kontrak: x[-520,780], z[-520,520]).
export const MAP_BOUNDS = { minX: -520, maxX: 780, minZ: -520, maxZ: 520 };
const ROADS = [-360, -240, -120, 0, 120, 240, 360];
const STARFISH = { x: 640, z: -80, r: 110 };

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const MARKER_STYLE = {
  mission:   { bg: '#f0b429', fg: '#3a2400', glyph: '!' },
  shop:      { bg: '#2e7d5b', fg: '#ffffff', glyph: '$' },
  ammu:      { bg: '#2e7d5b', fg: '#ffffff', glyph: 'A' },
  spray:     { bg: '#d9481c', fg: '#ffffff', glyph: 'A' },
  safehouse: { bg: '#5e9c8f', fg: '#1c2a10', glyph: '⌂' },
  property:  { bg: '#5e9c8f', fg: '#1c2a10', glyph: '⌂' },
  business:  { bg: '#0d2b33', fg: '#ffffff', glyph: '$' },
  hospital:  { bg: '#f5f0e6', fg: '#c22f1d', glyph: 'A' },
  police:    { bg: '#14707e', fg: '#ffffff', glyph: 'A' },
  ayam:      { bg: '#f0b429', fg: '#5a3a00', glyph: 'A' },
  race:      { bg: '#f5f0e6', fg: '#111111', glyph: 'A' },
  enemy:     { bg: '#c22f1d', fg: '#ffffff', glyph: 'A' },
  target:    { bg: '#c22f1d', fg: '#ffffff', glyph: '◎' },
  taxi:      { bg: '#f0b429', fg: '#3a3200', glyph: 'T' },
  heli:      { bg: '#7a9a8a', fg: '#10201a', glyph: 'H' },
  boat:      { bg: '#14707e', fg: '#ffffff', glyph: 'A' },
  waypoint:  { bg: '#f0b429', fg: '#3a2400', glyph: '◆' },
};
// Nama distrik dari config/world dinetralkan ke nama generik Kota Ayam.
const DISTRICT_NAMES = {
  'Ocean Beach': 'Pantai Timur',
  'Downtown Vice Ayam': 'Pusat Kota',
  'Pelabuhan Leonida': 'Pelabuhan Selatan',
  'Starfish Island': 'Pulau Kecil',
  'Bandara Ayam Intl': 'Bandara Kota Ayam',
};
export function cleanDistrictName(nama) {
  if (!nama) return nama;
  if (DISTRICT_NAMES[nama]) return DISTRICT_NAMES[nama];
  return String(nama).replace(/Leonida/g, 'Kota Ayam').replace(/Vice Ayam/g, 'Kota Ayam')
    .replace(/Ocean Beach/g, 'Pantai Timur').replace(/Starfish Island/g, 'Pulau Kecil');
}
const WEAPON_ICONS = {
  fists: 'TN', pistol: 'P9', smg: 'SMG', shotgun: 'SG', rifle: 'RF', rpg: 'RPG',
};

export class HUD {
  constructor(callbacks = {}) {
    this.cb = callbacks || {};
    this.mapOpen = false;
    this.waypoint = null;
    this._ctx = {};            // ctx update terakhir
    this._mapTimer = 0;
    this._cache = {};          // nilai DOM terakhir biar tidak churn
    this._timers = {};
    this._lastToast = { text: '', at: 0 };
    this._lastBanner = { kind: '', text: '', at: 0 };
    this._lastDistrict = '';

    this.el = {};
    ['hud', 'minimap', 'bigmap-wrap', 'bigmap', 'health-bar', 'armor-bar', 'money',
     'wanted', 'weapon-box', 'weapon-name', 'ammo', 'speedo', 'speed-value', 'altitude',
     'objective', 'toast', 'district-banner', 'radio-banner', 'dialog', 'dialog-name',
     'dialog-text', 'wasted', 'busted', 'weapon-wheel', 'interact-prompt', 'crosshair',
     'clock', 'shop', 'wardrobe', 'savecode-wrap', 'phone', 'howto', 'menu', 'pause',
    ].forEach((id) => { this.el[id] = $(id); });

    this._bindButtons();
    this._bindBigmap();
    this._bindBus();
    this._drawMinimap(); // gambar awal biar tidak kosong
  }

  // ---------- Binding tombol DOM (main isi callbacks-nya) ----------
  _on(id, fn) {
    const el = $(id);
    if (el) el.addEventListener('click', (e) => { e.preventDefault(); fn(e); });
  }

  _bindButtons() {
    const cb = this.cb;
    this._on('btn-play', () => cb.onPlay && cb.onPlay());
    this._on('btn-continue', () => cb.onContinue && cb.onContinue());
    this._on('btn-howto', () => {
      if (this.el.howto) this.el.howto.classList.toggle('hidden');
      if (cb.onHowto) cb.onHowto();
    });
    this._on('btn-resume', () => cb.onResume && cb.onResume());
    this._on('btn-save', () => cb.onSave && cb.onSave());
    this._on('btn-loadcode', () => {
      if (cb.onLoadCode) cb.onLoadCode();
      else this._show(this.el['savecode-wrap'], true);
    });
    this._on('btn-quit-menu', () => (cb.onMenu || cb.onQuit) && (cb.onMenu || cb.onQuit)());
    this._on('btn-mute', (e) => {
      const muted = cb.onMute ? cb.onMute() : false;
      e.currentTarget.textContent = muted ? ' SUARA: MATI' : ' SUARA: MENYALA';
    });
    this._on('btn-closemap', () => this.toggleMap(false));
    this._on('btn-closeshop', () => { this._show(this.el.shop, false); cb.onCloseShop && cb.onCloseShop(); });
    this._on('btn-closewardrobe', () => { this._show(this.el.wardrobe, false); cb.onCloseWardrobe && cb.onCloseWardrobe(); });
    this._on('btn-closesavecode', () => { this._show(this.el['savecode-wrap'], false); cb.onCloseSaveCode && cb.onCloseSaveCode(); });
    this._on('btn-closephone', () => { this._show(this.el.phone, false); cb.onClosePhone && cb.onClosePhone(); });
    this._on('btn-exportcode', () => cb.onExportCode && cb.onExportCode());
    this._on('btn-importcode', () => cb.onImportCode && cb.onImportCode());
  }

  _bindBus() {
    if (!bus || typeof bus.on !== 'function') return;
    bus.on('toast', (t) => this.toast(t));
    bus.on('objective', (t) => this.setObjective(t));
    bus.on('district', (n) => this.districtBanner(n));
    bus.on('radio', (n) => this.radioBanner(n));
    bus.on('dialog', (d) => { if (d) this.dialog(d.name, d.text); });
  }

  _show(el, visible) { if (el) el.classList.toggle('hidden', !visible); }

  showHUD(v = true) { this._show(this.el.hud, v); }
  hideHUD() { this._show(this.el.hud, false); }

  // ---------- Toast / objective / banner / dialog ----------
  _flash(el, key, ms) {
    if (!el) return;
    el.classList.remove('hidden', 'show');
    void el.offsetWidth; // restart animasi CSS
    el.classList.add('show');
    clearTimeout(this._timers[key]);
    this._timers[key] = setTimeout(() => {
      el.classList.add('hidden'); el.classList.remove('show');
    }, ms);
  }

  toast(teks, durMs = 3200) {
    if (!teks) return;
    const now = performance.now();
    if (teks === this._lastToast.text && now - this._lastToast.at < 450) return; // anti dobel bus+direct
    this._lastToast = { text: teks, at: now };
    if (this.el.toast) this.el.toast.textContent = teks;
    this._flash(this.el.toast, 'toast', durMs);
  }

  setObjective(teks) {
    if (teks === this._cache.objective) return;
    this._cache.objective = teks;
    if (!this.el.objective) return;
    this.el.objective.textContent = teks || '';
    this._show(this.el.objective, !!teks);
  }

  districtBanner(nama) {
    nama = cleanDistrictName(nama);
    if (!nama) return;
    const now = performance.now();
    if (this._lastBanner.kind === 'district' && this._lastBanner.text === nama
        && now - this._lastBanner.at < 1500) return;
    this._lastBanner = { kind: 'district', text: nama, at: now };
    if (this.el['district-banner']) this.el['district-banner'].textContent = nama;
    this._flash(this.el['district-banner'], 'district', 3600);
  }

  radioBanner(nama) {
    if (!nama) return;
    const now = performance.now();
    if (this._lastBanner.kind === 'radio' && this._lastBanner.text === nama
        && now - this._lastBanner.at < 900) return;
    this._lastBanner = { kind: 'radio', text: nama, at: now };
    if (this.el['radio-banner']) this.el['radio-banner'].textContent = nama;
    this._flash(this.el['radio-banner'], 'radio', 3000);
  }

  dialog(name, text, durMs = 5200) {
    if (this.el['dialog-name']) this.el['dialog-name'].textContent = name || '???';
    if (this.el['dialog-text']) this.el['dialog-text'].textContent = text || '';
    this._flash(this.el.dialog, 'dialog', durMs);
  }

  setInteract(teks) {
    if (teks === this._cache.interact) return;
    this._cache.interact = teks;
    if (!this.el['interact-prompt']) return;
    this.el['interact-prompt'].textContent = teks || '';
    this._show(this.el['interact-prompt'], !!teks);
  }

  setCrosshair(v) { this._show(this.el.crosshair, !!v); }

  // ---------- WASTED / BUSTED / weapon wheel ----------
  _overlay(el) {
    if (!el) return;
    el.classList.remove('hidden', 'show');
    void el.offsetWidth;
    el.classList.add('show');
  }
  showWasted() { this._show(this.el.busted, false); this._overlay(this.el.wasted); }
  showBusted() { this._show(this.el.wasted, false); this._overlay(this.el.busted); }

  hideOverlays() {
    [this.el.wasted, this.el.busted, this.el.toast, this.el.dialog,
     this.el['district-banner'], this.el['radio-banner']].forEach((el) => {
      if (el) { el.classList.add('hidden'); el.classList.remove('show'); }
    });
    this.hideWeaponWheel();
    if (this.mapOpen) this.toggleMap(false);
  }

  showWeaponWheel(items = [], selected = 0) {
    const wheel = this.el['weapon-wheel'];
    if (!wheel || !items.length) return;
    const n = items.length;
    const sel = clamp(selected, 0, n - 1);
    let html = '';
    items.forEach((item, i) => {
      const it = typeof item === 'string' ? { name: item } : (item || {});
      const icon = it.icon || WEAPON_ICONS[it.id] || '';
      const ammo = it.ammo === undefined || it.ammo === null ? ''
        : (it.ammo === Infinity ? '∞' : String(it.ammo));
      const cls = ['wheel-slot', i === sel ? 'selected' : '',
        (it.owned === false || it.locked) ? 'locked' : ''].join(' ');
      html += `<div class="${cls}" style="--a:${(i * 360 / n).toFixed(1)}deg">`
        + `<span class="wheel-icon">${esc(icon)}</span>`
        + `<span class="wheel-name">${esc(it.name || '')}</span>`
        + (ammo ? `<span class="wheel-ammo">${esc(ammo)}</span>` : '')
        + '</div>';
    });
    const cur = typeof items[sel] === 'string' ? { name: items[sel] } : (items[sel] || {});
    const curAmmo = cur.ammo === undefined || cur.ammo === null ? ''
      : `<small>${esc(cur.ammo === Infinity ? '∞ peluru' : cur.ammo + ' peluru')}</small>`;
    html += `<div class="wheel-center">${esc(cur.name || '')}${curAmmo}</div>`;
    wheel.innerHTML = html;
    wheel.classList.remove('hidden');
  }

  hideWeaponWheel() { this._show(this.el['weapon-wheel'], false); }

  // ---------- Update per frame ----------
  update(dt, ctx = {}) {
    this._ctx = { ...this._ctx, ...ctx };
    const c = this._ctx;
    const cache = this._cache;

    // Health / armor
    const hp = clamp(c.health ?? 100, 0, 100);
    if (cache.hp !== hp && this.el['health-bar']) {
      cache.hp = hp;
      this.el['health-bar'].style.width = hp + '%';
      this.el['health-bar'].classList.toggle('low', hp <= 25);
    }
    const armor = clamp(c.armor ?? 0, 0, 100);
    if (cache.armor !== armor && this.el['armor-bar']) {
      cache.armor = armor;
      this.el['armor-bar'].style.width = armor + '%';
    }

    // Duit
    if (c.money !== undefined && cache.money !== c.money && this.el.money) {
      cache.money = c.money;
      this.el.money.textContent = formatMoney(c.money);
      this.el.money.classList.toggle('negative', c.money < 0);
    }

    // Wanted bintang
    const wanted = clamp(Math.round(c.wanted ?? 0), 0, 5);
    if (cache.wanted !== wanted && this.el.wanted) {
      cache.wanted = wanted;
      let stars = '';
      for (let i = 0; i < 5; i++) {
        stars += i < wanted ? '<span class="star-on"></span>' : '<span></span>';
      }
      this.el.wanted.innerHTML = stars;
      this.el.wanted.classList.toggle('hot', wanted >= 3);
      this.el.wanted.style.visibility = wanted > 0 ? 'visible' : 'hidden';
    }

    // Senjata + ammo (ammo bisa angka, string, atau {mag,reserve})
    if (c.weaponName !== undefined && cache.weaponName !== c.weaponName
        && this.el['weapon-name']) {
      cache.weaponName = c.weaponName;
      this.el['weapon-name'].textContent = c.weaponName;
    }
    let ammoText = null, ammoLow = false;
    if (c.ammo !== undefined && c.ammo !== null) {
      if (typeof c.ammo === 'object') {
        ammoText = `${c.ammo.mag ?? 0} / ${c.ammo.reserve ?? 0}`;
        ammoLow = (c.ammo.mag ?? 0) <= 3 && (c.ammo.reserve ?? 0) <= 12;
      } else if (c.ammo === Infinity) ammoText = '∞';
      else { ammoText = String(c.ammo); ammoLow = Number(c.ammo) <= 6; }
    }
    if (ammoText !== null && cache.ammo !== ammoText && this.el.ammo) {
      cache.ammo = ammoText;
      this.el.ammo.textContent = ammoText;
      this.el.ammo.classList.toggle('low', ammoLow);
    }

    // Speedometer + altitude
    const speed = Math.round(Math.abs(c.speedKmh ?? 0));
    const showSpeed = !!c.inVehicle || speed > 2;
    if (cache.showSpeed !== showSpeed) {
      cache.showSpeed = showSpeed;
      this._show(this.el.speedo, showSpeed);
    }
    if (showSpeed && cache.speed !== speed && this.el['speed-value']) {
      cache.speed = speed;
      this.el['speed-value'].textContent = String(speed);
    }
    const alt = Math.round(c.altitude ?? 0);
    if (cache.alt !== alt && this.el.altitude) {
      cache.alt = alt;
      this.el.altitude.textContent = alt > 3 ? `ALT ${alt} m` : '';
      this._show(this.el.altitude, alt > 3);
    }

    // Jam dunia
    const hour = c.hour ?? (state ? state.hour : undefined);
    if (hour !== undefined && this.el.clock) {
      const h = Math.floor(hour) % 24;
      const m = Math.floor((hour - Math.floor(hour)) * 60);
      const text = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      if (cache.clock !== text) { cache.clock = text; this.el.clock.textContent = text; }
    }

    if (c.objective !== undefined) this.setObjective(c.objective);
    if (c.interact !== undefined || c.prompt !== undefined) {
      this.setInteract(c.interact ?? c.prompt ?? null);
    }
    if (c.aiming !== undefined) this.setCrosshair(!!c.aiming);
    if (c.waypoint !== undefined) this.waypoint = c.waypoint;
    if (c.district) c.district = cleanDistrictName(c.district);
    if (c.district && c.district !== this._lastDistrict) {
      const first = this._lastDistrict === '';
      this._lastDistrict = c.district;
      if (!first) this.districtBanner(c.district);
    }

    // Minimap ~18fps cukup & jauh lebih hemat di HP.
    this._mapTimer += dt || 0;
    if (this._mapTimer >= 1 / 18) {
      this._mapTimer = 0;
      this._drawMinimap();
      if (this.mapOpen) this._drawBigmap();
    }
  }

  // ---------- Gambar dunia (dipakai minimap & peta besar) ----------
  // transform(x,z) -> [sx,sy]; scale = piksel per meter.
  _drawWorld(g, transform, scale, labels) {
    const poly = (pts, fill) => {
      g.beginPath();
      pts.forEach(([x, z], i) => {
        const [sx, sy] = transform(x, z);
        if (i === 0) g.moveTo(sx, sy); else g.lineTo(sx, sy);
      });
      g.closePath(); g.fillStyle = fill; g.fill();
    };
    const rect = (x1, z1, x2, z2, fill) =>
      poly([[x1, z1], [x2, z1], [x2, z2], [x1, z2]], fill);
    const circle = (x, z, r, fill) => {
      const [sx, sy] = transform(x, z);
      g.beginPath(); g.arc(sx, sy, Math.max(1, r * scale), 0, Math.PI * 2);
      g.fillStyle = fill; g.fill();
    };
    const line = (x1, z1, x2, z2, widthM, color, dash) => {
      const [ax, ay] = transform(x1, z1), [bx, by] = transform(x2, z2);
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by);
      g.lineWidth = Math.max(1, widthM * scale);
      g.strokeStyle = color;
      g.setLineDash(dash || []);
      g.stroke(); g.setLineDash([]);
    };

    // Pulau utama: pasir -> kota -> pantai timur
    rect(-452, -452, 452, 452, '#e8cf9a');
    rect(-440, -440, 440, 440, '#5d7a52');
    rect(-440, -440, 360, 440, '#8a7f63');          // area kota
    rect(360, -440, 440, 440, '#e8d5a3');           // Pantai Timur
    rect(392, -440, 440, 440, '#f7e8c0');
    // Downtown lebih padat, pelabuhan & bandara tint khusus
    rect(-360, -440, 300, -120, '#97876a');
    rect(180, 180, 360, 440, '#6b6250');            // pelabuhan
    rect(-440, 180, -60, 440, '#66755c');           // airport
    rect(-420, 316, -60, 344, '#33363f');           // landasan z=330
    line(-420, 330, -60, 330, 1.6, '#f5f5f5', [14 * scale, 10 * scale]);
    // Taman-taman hijau biar tidak monoton
    [[-180, -60], [60, 180], [-300, 60], [180, -300]].forEach(([x, z]) =>
      rect(x - 42, z - 42, x + 42, z + 42, '#4e7d46'));

    // Pulau Kecil + jembatan
    rect(440, -92, 560, -68, '#8a8f9c');
    line(440, -80, 560, -80, 2, '#ffd166', [10 * scale, 8 * scale]);
    circle(STARFISH.x, STARFISH.z, STARFISH.r + 10, '#e8cf9a');
    circle(STARFISH.x, STARFISH.z, STARFISH.r, '#4e7d46');
    circle(STARFISH.x, STARFISH.z, 34, '#4a7a8a'); // kolam vila tengah

    // Grid jalan: casing terang lalu aspal, marka tengah di peta besar
    ROADS.forEach((x) => line(x, -440, x, 440, 25, '#b8a888'));
    ROADS.forEach((z) => line(-440, z, 440, z, 25, '#b8a888'));
    ROADS.forEach((x) => line(x, -440, x, 440, 22, '#2e323d'));
    ROADS.forEach((z) => line(-440, z, 440, z, 22, '#2e323d'));
    if (labels) {
      ROADS.forEach((x) => line(x, -440, x, 440, 1.4, 'rgba(255,209,102,.75)', [12 * scale, 10 * scale]));
      ROADS.forEach((z) => line(-440, z, 440, z, 1.4, 'rgba(255,209,102,.75)', [12 * scale, 10 * scale]));
      // Jalan lingkar Pulau Kecil
      const [cx, cy] = transform(STARFISH.x, STARFISH.z);
      g.beginPath(); g.arc(cx, cy, 74 * scale, 0, Math.PI * 2);
      g.lineWidth = Math.max(2, 16 * scale); g.strokeStyle = '#2e323d'; g.stroke();
    }

    if (labels) {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const label = (x, z, text, size, color) => {
        const [sx, sy] = transform(x, z);
        g.font = `italic 800 ${size}px Georgia, serif`;
        g.fillStyle = 'rgba(0,0,0,.55)';
        g.fillText(text, sx + 2, sy + 2);
        g.fillStyle = color;
        g.fillText(text, sx, sy);
      };
      const base = Math.max(13, 30 * scale);
      label(402, 60, 'Pantai Timur', base, '#fff3d6');
      label(-30, -300, 'Pusat Kota', base * 1.15, '#fff3d6');
      label(272, 330, 'Pelabuhan Selatan', base, '#f0e2c4');
      label(-240, 262, 'Bandara Kota Ayam', base, '#e8f0d0');
      label(STARFISH.x, STARFISH.z + 52, 'Pulau Kecil', base, '#ffe9b8');
      label(0, 60, 'Kota Ayam', base * 0.9, 'rgba(255,248,230,.9)');
    }
  }

  _drawMarker(g, sx, sy, kind, r) {
    const st = MARKER_STYLE[kind] || { bg: '#ffffff', fg: '#222222', glyph: '•' };
    g.save();
    if (kind === 'waypoint') { // belah ketupat ungu
      g.beginPath();
      g.moveTo(sx, sy - r * 1.35); g.lineTo(sx + r, sy);
      g.lineTo(sx, sy + r * 1.35); g.lineTo(sx - r, sy);
      g.closePath();
      g.fillStyle = st.bg; g.fill();
      g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
    } else {
      g.beginPath(); g.arc(sx, sy, r, 0, Math.PI * 2);
      g.fillStyle = st.bg; g.fill();
      g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.92)'; g.stroke();
      g.fillStyle = st.fg;
      g.font = `800 ${Math.round(r * 1.25)}px "Segoe UI", sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(st.glyph, sx, sy + r * 0.06);
    }
    g.restore();
  }

  _drawPolice(g, sx, sy, r) {
    const flash = Math.floor(performance.now() / 280) % 2 === 0;
    g.beginPath(); g.arc(sx, sy, r, 0, Math.PI * 2);
    g.fillStyle = flash ? '#c0392b' : '#14707e'; g.fill();
    g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
    g.beginPath(); g.arc(sx, sy, r * 0.42, 0, Math.PI * 2);
    g.fillStyle = '#fff'; g.fill();
  }

  _drawPlayerArrow(g, sx, sy, angle, size) {
    g.save();
    g.translate(sx, sy); g.rotate(angle);
    g.beginPath();
    g.moveTo(0, -size);
    g.lineTo(size * 0.72, size * 0.85);
    g.lineTo(0, size * 0.38);
    g.lineTo(-size * 0.72, size * 0.85);
    g.closePath();
    g.fillStyle = '#ffffff'; g.fill();
    g.lineWidth = 2.4; g.strokeStyle = '#2e2118'; g.stroke();
    g.restore();
  }

  _fitCanvas(canvas, cssW, cssH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(64, Math.round(cssW * dpr));
    const h = Math.max(64, Math.round(cssH * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
    }
    return dpr;
  }

  // ---------- Minimap berputar mengikuti camYaw ----------
  _drawMinimap() {
    const canvas = this.el.minimap;
    if (!canvas) return;
    const c = this._ctx;
    const css = canvas.clientWidth || 196;
    this._fitCanvas(canvas, css, css);
    const g = canvas.getContext('2d');
    const S = canvas.width, cx = S / 2, cy = S / 2, R = S / 2;
    const pos = c.playerPos || { x: 0, z: 0 };
    const yaw = c.camYaw ?? c.heading ?? 0;
    const viewRadius = c.inVehicle ? 230 : 175; // meter yang kelihatan
    const scale = R / viewRadius;
    // forward=(sin,cos), right=(-cos,sin) di bidang XZ (konvensi kontrak)
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const rx = -Math.cos(yaw), rz = Math.sin(yaw);
    const transform = (x, z) => {
      const dx = x - pos.x, dz = z - pos.z;
      return [cx + (dx * rx + dz * rz) * scale, cy - (dx * fx + dz * fz) * scale];
    };
    const clampToEdge = (sx, sy, margin) => {
      const dx = sx - cx, dy = sy - cy;
      const d = Math.hypot(dx, dy), max = R - margin;
      if (d <= max || d === 0) return [sx, sy, false];
      return [cx + dx / d * max, cy + dy / d * max, true];
    };

    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
    // Air
    const water = g.createRadialGradient(cx, cy, R * 0.1, cx, cy, R);
    water.addColorStop(0, '#2e6b7a'); water.addColorStop(1, '#173d47');
    g.fillStyle = water; g.fillRect(0, 0, S, S);
    this._drawWorld(g, transform, scale, false);

    // Rute ke waypoint
    const wp = this.waypoint;
    if (wp) {
      const [wx, wy] = clampToEdge(...transform(wp.x, wp.z), R * 0.1);
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(wx, wy);
      g.lineWidth = Math.max(2, S * 0.012);
      g.strokeStyle = 'rgba(232,185,60,.95)';
      g.setLineDash([S * 0.035, S * 0.025]);
      g.stroke(); g.setLineDash([]);
    }

    // Marker (yang jauh ditempel di tepi lingkaran)
    (c.markers || []).forEach((m) => {
      if (!m || m.x === undefined) return;
      const [sx, sy, edge] = clampToEdge(...transform(m.x, m.z), R * 0.11);
      g.globalAlpha = edge ? 0.82 : 1;
      this._drawMarker(g, sx, sy, m.kind || 'mission', S * (edge ? 0.03 : 0.036));
      g.globalAlpha = 1;
    });
    if (wp) {
      const [wx, wy] = clampToEdge(...transform(wp.x, wp.z), R * 0.1);
      this._drawMarker(g, wx, wy, 'waypoint', S * 0.038);
      const dist = Math.round(Math.hypot(wp.x - pos.x, wp.z - pos.z));
      g.font = `800 ${Math.round(S * 0.052)}px "Segoe UI", sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(0,0,0,.6)';
      g.fillText(dist + 'm', wx + 1, wy + S * 0.085 + 1);
      g.fillStyle = '#ffe9b8';
      g.fillText(dist + 'm', wx, wy + S * 0.085);
    }
    // Polisi kedip merah/biru
    (c.policePos || []).forEach((p) => {
      if (!p) return;
      const [sx, sy] = clampToEdge(...transform(p.x, p.z), R * 0.09);
      this._drawPolice(g, sx, sy, S * 0.032);
    });

    // Panah pemain di tengah, selalu nunjuk ke atas layar
    this._drawPlayerArrow(g, cx, cy, 0, S * 0.055);
    g.restore();

    // Indikator utara (U = Utara, arah -Z)
    const [nx, ny] = transform(pos.x, pos.z - viewRadius);
    const nd = Math.hypot(nx - cx, ny - cy) || 1;
    const ux = cx + (nx - cx) / nd * (R - S * 0.085);
    const uy = cy + (ny - cy) / nd * (R - S * 0.085);
    g.beginPath(); g.arc(ux, uy, S * 0.062, 0, Math.PI * 2);
    g.fillStyle = 'rgba(38,28,18,.85)'; g.fill();
    g.lineWidth = 1.6; g.strokeStyle = 'rgba(232,185,60,.9)'; g.stroke();
    g.fillStyle = '#ffe9b8';
    g.font = `800 ${Math.round(S * 0.075)}px "Segoe UI", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('U', ux, uy + 1);
  }

  // ---------- Peta besar ----------
  toggleMap(force) {
    this.mapOpen = force !== undefined ? !!force : !this.mapOpen;
    this._show(this.el['bigmap-wrap'], this.mapOpen);
    if (this.cb.onMapToggle) this.cb.onMapToggle(this.mapOpen);
    if (this.mapOpen) {
      // Tunggu layout biar clientWidth valid, lalu gambar.
      requestAnimationFrame(() => this._drawBigmap());
      this._drawBigmap();
    }
    return this.mapOpen;
  }

  _bindBigmap() {
    const canvas = this.el.bigmap;
    if (!canvas) return;
    canvas.addEventListener('click', (e) => {
      const rect = canvas.getBoundingClientRect();
      const u = (e.clientX - rect.left) / rect.width;
      const v = (e.clientY - rect.top) / rect.height;
      const x = MAP_BOUNDS.minX + u * (MAP_BOUNDS.maxX - MAP_BOUNDS.minX);
      const z = MAP_BOUNDS.minZ + v * (MAP_BOUNDS.maxZ - MAP_BOUNDS.minZ);
      this.setWaypointFromMap(x, z);
    });
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.waypoint = null;
      if (this.cb.onClearWaypoint) this.cb.onClearWaypoint();
      else if (this.cb.onWaypoint) this.cb.onWaypoint(null, null);
      this.toast('Waypoint dihapus.');
      this._drawBigmap();
    });
  }

  // Dipanggil klik peta besar; main menerima lewat callbacks.onWaypoint.
  setWaypointFromMap(x, z) {
    const wx = clamp(x, MAP_BOUNDS.minX, MAP_BOUNDS.maxX);
    const wz = clamp(z, MAP_BOUNDS.minZ, MAP_BOUNDS.maxZ);
    this.waypoint = { x: wx, z: wz };
    if (this.cb.onWaypoint) this.cb.onWaypoint(wx, wz);
    this.toast('Penanda dipasang. Ikuti garis kuning di minimap!');
    this._drawBigmap();
  }

  _drawBigmap() {
    const canvas = this.el.bigmap;
    if (!canvas) return;
    const c = this._ctx;
    const cssW = canvas.clientWidth || 900;
    const cssH = cssW * (MAP_BOUNDS.maxZ - MAP_BOUNDS.minZ)
      / (MAP_BOUNDS.maxX - MAP_BOUNDS.minX);
    this._fitCanvas(canvas, cssW, cssH);
    const g = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const scale = W / (MAP_BOUNDS.maxX - MAP_BOUNDS.minX);
    const transform = (x, z) => [
      (x - MAP_BOUNDS.minX) * scale,
      (z - MAP_BOUNDS.minZ) * scale,
    ];

    const water = g.createLinearGradient(0, 0, W, H);
    water.addColorStop(0, '#2e6b7a'); water.addColorStop(0.55, '#1d4a54');
    water.addColorStop(1, '#122f36');
    g.fillStyle = water; g.fillRect(0, 0, W, H);
    // Garis pantai tipis
    this._drawWorld(g, transform, scale, true);

    const pos = c.playerPos || { x: 0, z: 0 };
    const wp = this.waypoint;
    if (wp) {
      const [px, py] = transform(pos.x, pos.z);
      const [wx, wy] = transform(wp.x, wp.z);
      g.beginPath(); g.moveTo(px, py); g.lineTo(wx, wy);
      g.lineWidth = Math.max(2.5, W * 0.004);
      g.strokeStyle = 'rgba(232,185,60,.95)';
      g.setLineDash([W * 0.014, W * 0.01]);
      g.stroke(); g.setLineDash([]);
      this._drawMarker(g, wx, wy, 'waypoint', W * 0.0125);
    }
    (c.markers || []).forEach((m) => {
      if (!m || m.x === undefined) return;
      const [sx, sy] = transform(m.x, m.z);
      this._drawMarker(g, sx, sy, m.kind || 'mission', W * 0.011);
      if (m.label) {
        g.font = `700 ${Math.round(W * 0.015)}px "Segoe UI", sans-serif`;
        g.textAlign = 'center'; g.textBaseline = 'top';
        g.fillStyle = 'rgba(0,0,0,.65)';
        g.fillText(m.label, sx + 1, sy + W * 0.017 + 1);
        g.fillStyle = '#ffffff';
        g.fillText(m.label, sx, sy + W * 0.017);
      }
    });
    (c.policePos || []).forEach((p) => {
      if (!p) return;
      const [sx, sy] = transform(p.x, p.z);
      this._drawPolice(g, sx, sy, W * 0.01);
    });
    // Panah pemain sesuai heading dunia (0 = +Z = bawah peta)
    const heading = c.heading ?? c.camYaw ?? 0;
    const [px, py] = transform(pos.x, pos.z);
    const angle = Math.atan2(Math.sin(heading), -Math.cos(heading));
    this._drawPlayerArrow(g, px, py, angle, W * 0.016);
    // Lingkaran denyut di pemain
    const pulse = (performance.now() % 1400) / 1400;
    g.beginPath(); g.arc(px, py, W * 0.02 + pulse * W * 0.03, 0, Math.PI * 2);
    g.lineWidth = 2.5;
    g.strokeStyle = `rgba(232,185,60,${0.75 * (1 - pulse)})`;
    g.stroke();
  }
}

// ============================================================
// TouchControls — joystick analog + tombol kontekstual.
// input.moveX: kanan +, input.moveZ: atas/maju -, bawah/mundur +.
// Tombol aksi sekali-tekan (weapon/map/pause/radio/camera)
// tersedia sebagai flag momentary di input + callback opsional:
//   new TouchControls({onWeapon,onMap,onPause,onRadio,onCamera})
// ============================================================
const TOUCH_BUTTONS = {
  fire: 't-fire', aim: 't-aim', jump: 't-jump', interact: 't-interact',
  sprint: 't-sprint', brake: 't-brake', nitro: 't-nitro', up: 't-up',
  down: 't-down', weapon: 't-weapon', map: 't-map', pause: 't-pause',
  radio: 't-radio', camera: 't-camera',
};
// Tombol yang tampil per mode (pause/map/camera selalu tampil).
const MODE_BUTTONS = {
  foot: ['fire', 'aim', 'jump', 'sprint', 'interact', 'weapon'],
  car: ['fire', 'interact', 'brake', 'nitro', 'weapon', 'radio'],
  heli: ['interact', 'up', 'down', 'radio', 'weapon'],
  boat: ['fire', 'interact', 'brake', 'weapon', 'radio'],
};

export class TouchControls {
  constructor(callbacks = {}) {
    this.cb = callbacks || {};
    this.input = {
      moveX: 0, moveZ: 0,
      sprint: false, jump: false, fire: false, aim: false,
      interact: false, brake: false, nitro: false, up: false, down: false,
      weapon: false, map: false, pause: false, radio: false, camera: false,
    };
    this.mode = 'foot';
    this.isTouch = (window.matchMedia
        && window.matchMedia('(pointer: coarse)').matches)
      || 'ontouchstart' in window;
    if (this.isTouch) document.body.classList.add('touch');

    this.root = $('touch-ui');
    this.joy = $('joy');
    this.knob = $('joy-knob');
    this._joyPointer = null;
    this._bindJoystick();
    this._bindButtons();
    if (this.root) {
      this.root.addEventListener('contextmenu', (e) => e.preventDefault());
      this.root.classList.add('hidden'); // tampil lagi via setMode()/show() saat main
    }
    window.addEventListener('blur', () => this._resetInput());
  }

  show() {
    if (this.root && this.isTouch) this.root.classList.remove('hidden');
  }

  hide() {
    if (this.root) this.root.classList.add('hidden');
    this._resetInput();
  }

  setMode(mode) {
    this.mode = MODE_BUTTONS[mode] ? mode : 'foot';
    const visible = new Set([...MODE_BUTTONS[this.mode], 'pause', 'map', 'camera']);
    Object.entries(TOUCH_BUTTONS).forEach(([key, id]) => {
      const el = $(id);
      if (el) el.classList.toggle('hidden', !visible.has(key));
    });
    this._resetInput();
    this.show();
  }

  _resetInput() {
    const i = this.input;
    i.moveX = 0; i.moveZ = 0;
    ['sprint', 'jump', 'fire', 'aim', 'interact', 'brake', 'nitro',
     'up', 'down', 'weapon', 'map', 'pause', 'radio', 'camera',
    ].forEach((k) => { i[k] = false; });
    this._joyPointer = null;
    if (this.knob) this.knob.style.transform = 'translate(-50%,-50%)';
    if (this.root) {
      this.root.querySelectorAll('.t-btn.active')
        .forEach((el) => el.classList.remove('active'));
    }
  }

  _bindJoystick() {
    if (!this.joy) return;
    const joy = this.joy;
    const radius = () => (joy.clientWidth || 132) / 2;

    const updateFromEvent = (e) => {
      const rect = joy.getBoundingClientRect();
      let dx = e.clientX - (rect.left + rect.width / 2);
      let dy = e.clientY - (rect.top + rect.height / 2);
      const max = radius() - 14;
      const dist = Math.hypot(dx, dy);
      if (dist > max) { dx = dx / dist * max; dy = dy / dist * max; }
      // Deadzone 12% + rescale biar analog tetap halus.
      const mag = Math.min(1, Math.hypot(dx, dy) / max);
      const scaled = mag < 0.12 ? 0 : (mag - 0.12) / 0.88;
      const ang = Math.atan2(dy, dx);
      this.input.sprintEdge = scaled > 0.92;
      this.input.moveX = Math.cos(ang) * scaled;
      this.input.moveZ = Math.sin(ang) * scaled; // atas = negatif = maju
      if (this.knob) {
        this.knob.style.transform =
          `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px))`;
      }
    };
    const end = (e) => {
      if (this._joyPointer !== e.pointerId) return;
      this._joyPointer = null;
      this.input.moveX = 0; this.input.moveZ = 0; this.input.sprintEdge = false;
      if (this.knob) this.knob.style.transform = 'translate(-50%,-50%)';
    };

    joy.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this._joyPointer = e.pointerId;
      try { joy.setPointerCapture(e.pointerId); } catch (_) { /* abaikan */ }
      updateFromEvent(e);
    });
    // Joystick melayang: sentuhan di paruh kiri layar (di luar tombol)
    // memindahkan pangkal joystick ke titik sentuh, jadi jempol tidak
    // perlu mencari posisi tetap. Lepas sentuhan = kembali ke posisi awal.
    if (this.root) {
      this.root.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'touch' || this._joyPointer !== null) return;
        if (e.target !== this.root) return; // tombol/joystick menangani sendiri
        if (e.clientX > innerWidth * 0.45 || e.clientY < innerHeight * 0.35) return;
        const r = joy.getBoundingClientRect();
        joy.style.left = `${e.clientX - r.width / 2}px`;
        joy.style.top = `${e.clientY - r.height / 2}px`;
        joy.style.bottom = 'auto';
        this._joyPointer = e.pointerId;
        try { this.root.setPointerCapture(e.pointerId); } catch (_) { /* abaikan */ }
        updateFromEvent(e);
      });
      this.root.addEventListener('pointermove', (e) => {
        if (this._joyPointer === e.pointerId && e.target === this.root) {
          e.preventDefault(); updateFromEvent(e);
        }
      });
      const joyEnd = (e) => {
        if (this._joyPointer !== e.pointerId) return;
        end(e);
        joy.style.left = ''; joy.style.top = ''; joy.style.bottom = '';
      };
      this.root.addEventListener('pointerup', joyEnd);
      this.root.addEventListener('pointercancel', joyEnd);
    }
    joy.addEventListener('pointermove', (e) => {
      if (this._joyPointer === e.pointerId) { e.preventDefault(); updateFromEvent(e); }
    });
    joy.addEventListener('pointerup', end);
    joy.addEventListener('pointercancel', end);
  }

  _bindButtons() {
    const hold = (key) => {
      const el = $(TOUCH_BUTTONS[key]);
      if (!el) return;
      const on = (e) => {
        e.preventDefault();
        this.input[key] = true;
        el.classList.add('active');
        try { el.setPointerCapture(e.pointerId); } catch (_) { /* abaikan */ }
      };
      const off = (e) => {
        e.preventDefault();
        this.input[key] = false;
        el.classList.remove('active');
      };
      el.addEventListener('pointerdown', on);
      el.addEventListener('pointerup', off);
      el.addEventListener('pointercancel', off);
      el.addEventListener('pointerleave', off);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    ['fire', 'aim', 'jump', 'sprint', 'interact', 'brake', 'nitro', 'up', 'down']
      .forEach(hold);

    // Tombol sekali-tekan: flag momentary + callback.
    const tap = (key, cbName) => {
      const el = $(TOUCH_BUTTONS[key]);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.input[key] = true;
        el.classList.add('active');
        if (this.cb[cbName]) this.cb[cbName]();
      });
      const off = (e) => {
        e.preventDefault();
        this.input[key] = false;
        el.classList.remove('active');
      };
      el.addEventListener('pointerup', off);
      el.addEventListener('pointercancel', off);
      el.addEventListener('pointerleave', off);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    tap('weapon', 'onWeapon');
    tap('map', 'onMap');
    tap('pause', 'onPause');
    tap('radio', 'onRadio');
    tap('camera', 'onCamera');
  }
}
