// ============================================================
// AYAM KOTA 3D — AudioEngine: 100% Web Audio prosedural.
// Engine RPM, skid, sirine Doppler, tembakan, ledakan, crash,
// splash, langkah, klakson, pickup, UI click, 4 stasiun radio
// (sequencer 16th: hip-hop 90-an / rock klasik / country / off).
// Tanpa aset eksternal sama sekali, semua pola orisinal.
// ============================================================

export const RADIO_STATIONS = [
  'Hip-Hop 90-an FM',
  'Rock Klasik FM',
  'Country Highway FM',
  'Radio Off',
];

// Frekuensi nada dari nomor MIDI.
const mf = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp01 = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0; };
const finite = (v, fb) => { const n = Number(v); return Number.isFinite(n) ? n : fb; };

// Progresi akor per stasiun (root MIDI per bar, 4 bar loop).
const STATIONS = [
  { // 0 — Hip-Hop 90-an: Am Am F G, boom-bap swing, bass funky, stab piano elektrik
    bpm: 92, roots: [33, 33, 29, 31], // A1 A1 F1 G1
    chords: [[57, 60, 64], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
    arp: [69, 72, 76, 74, 72, 69, 67, 64], // melodi pentatonik minor jarang-jarang
  },
  { // 1 — Rock Klasik: E A D A, power chord 8th, drum lurus
    bpm: 118, roots: [40, 45, 38, 45], // E2 A2 D2 A2
    chords: [[52, 59, 64], [57, 64, 69], [50, 57, 62], [57, 64, 69]],
    arp: [64, 67, 69, 71, 69, 67, 64, 62],
  },
  { // 2 — Country: G C D G, bass root-quint, petikan akustik
    bpm: 104, roots: [43, 48, 50, 43], // G2 C3 D3 G2
    chords: [[59, 62, 67], [60, 64, 67], [62, 66, 69], [59, 62, 67]],
    arp: [67, 71, 74, 71, 72, 76, 74, 71],
  },
];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.radio = 0;            // indeks stasiun aktif
    this.radioActive = false;  // hanya bunyi saat di kendaraan (main yang atur)
    this.master = null;
    this.sfx = null;
    this.music = null;
    this.noiseBuf = null;
    // Engine
    this._engine = null;       // node-node engine
    this._rpm = 0; this._rpmTarget = 0;
    this._engineActive = false; this._engineType = 'car'; this._engineSpeed = 0;
    // Skid & sirine
    this._skid = null; this._skidLevel = 0; this._skidTarget = 0;
    this._siren = null; this._sirenDist = 999; this._sirenPrevDist = 999;
    this._sirenActive = false; this._sirenPhase = 0; this._doppler = 1;
    // Sequencer radio
    this._step = 0; this._nextNoteTime = 0;
    this._stepAlt = false;     // langkah kaki kiri/kanan
  }

  // Buat AudioContext + graph utama. Panggil dari gesture user (klik Play).
  init() {
    if (this.ctx) { this.resume(); return this.ctx; }
    const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    let ctx;
    try { ctx = new AC(); } catch (e) { console.error('[audio] AudioContext gagal dibuat:', e); return null; }
    this.ctx = ctx;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 22;
    comp.ratio.value = 8; comp.attack.value = 0.004; comp.release.value = 0.18;
    comp.connect(ctx.destination);

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(comp);

    this.sfx = ctx.createGain(); this.sfx.gain.value = 1; this.sfx.connect(this.master);
    this.music = ctx.createGain(); this.music.gain.value = 0.62; this.music.connect(this.master);

    // Buffer noise putih 2 detik, dipakai semua efek noise.
    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this._buildEngine();
    this._buildSkid();
    this._buildSiren();
    this._nextNoteTime = ctx.currentTime + 0.1;
    this.resume();
    return ctx;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      const p = this.ctx.resume();
      if (p && p.catch) p.catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  // ---------- Node kontinu: engine, skid, sirine ----------
  _buildEngine() {
    const ctx = this.ctx;
    const oscA = ctx.createOscillator(); oscA.type = 'sawtooth'; oscA.frequency.value = 55;
    const oscB = ctx.createOscillator(); oscB.type = 'square'; oscB.frequency.value = 28;
    const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = 28;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass';
    filter.frequency.value = 420; filter.Q.value = 2.2;
    const gain = ctx.createGain(); gain.gain.value = 0;
    const gB = ctx.createGain(); gB.gain.value = 0.55;
    const gSub = ctx.createGain(); gSub.gain.value = 0.8;
    oscA.connect(filter); oscB.connect(gB); gB.connect(filter);
    sub.connect(gSub); gSub.connect(filter);
    filter.connect(gain); gain.connect(this.sfx);
    oscA.start(); oscB.start(); sub.start();
    this._engine = { oscA, oscB, sub, filter, gain };
  }

  _buildSkid() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = 1400; bp.Q.value = 1.6;
    const gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(bp); bp.connect(gain); gain.connect(this.sfx);
    src.start();
    this._skid = { src, bp, gain };
  }

  _buildSiren() {
    const ctx = this.ctx;
    const osc = ctx.createOscillator(); osc.type = 'triangle'; osc.frequency.value = 760;
    const osc2 = ctx.createOscillator(); osc2.type = 'sine'; osc2.frequency.value = 1520;
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    const gain = ctx.createGain(); gain.gain.value = 0;
    osc.connect(gain); osc2.connect(g2); g2.connect(gain); gain.connect(this.sfx);
    osc.start(); osc2.start();
    this._siren = { osc, osc2, gain };
  }

  // ---------- API kontinu (dipanggil main tiap frame) ----------
  setEngine(opts = {}) {
    const { rpm01 = 0, speed = 0, type = 'car', active = false } = opts || {};
    this._rpmTarget = clamp01(rpm01);
    this._engineSpeed = Math.abs(finite(speed, 0));
    this._engineType = type || 'car';
    this._engineActive = !!active;
  }

  skid(active, intensity = 0.6) {
    this._skidTarget = active ? clamp01(intensity) : 0;
  }

  siren(distance = 999, active = false) {
    this._sirenPrevDist = this._sirenDist;
    this._sirenDist = Math.max(1, finite(distance, 999));
    this._sirenActive = !!active;
  }

  // ---------- Helper bunyi sekali ----------
  _noise({ time = 0, dur = 0.2, vol = 0.5, type = 'lowpass', freq = 1200,
           freqEnd = null, q = 0.8, dest = null, playbackRate = 1 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = time || ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf; src.loop = true; src.playbackRate.value = playbackRate;
    src.playbackRate.setValueAtTime(playbackRate, t);
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(Math.max(30, freq), t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(f); f.connect(g); g.connect(dest || this.sfx);
    src.start(t, Math.random() * 1.2);
    src.stop(t + dur + 0.05);
  }

  _tone({ freq = 440, freqEnd = null, type = 'sine', time = 0, dur = 0.25,
          vol = 0.3, attack = 0.005, dest = null, filterFreq = null } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = time || ctx.currentTime;
    const osc = ctx.createOscillator(); osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0008, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    let head = osc;
    if (filterFreq) {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq;
      osc.connect(f); head = f;
    }
    head.connect(g); g.connect(dest || this.sfx);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  // ---------- SFX ----------
  shoot(kind = 'pistol') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    switch (kind) {
      case 'fists': case 'melee': // ayunan + gedebuk
        this._noise({ time: t, dur: 0.14, vol: 0.16, type: 'bandpass', freq: 500, freqEnd: 1600, q: 1.4 });
        this._tone({ time: t + 0.05, freq: 120, freqEnd: 55, type: 'sine', dur: 0.13, vol: 0.32 });
        break;
      case 'smg':
        this._noise({ time: t, dur: 0.09, vol: 0.4, type: 'highpass', freq: 900 });
        this._noise({ time: t, dur: 0.07, vol: 0.3, freq: 2600, freqEnd: 700 });
        this._tone({ time: t, freq: 190, freqEnd: 70, type: 'triangle', dur: 0.07, vol: 0.3 });
        break;
      case 'shotgun':
        this._noise({ time: t, dur: 0.34, vol: 0.85, freq: 3400, freqEnd: 240 });
        this._tone({ time: t, freq: 130, freqEnd: 42, type: 'sine', dur: 0.32, vol: 0.7 });
        this._noise({ time: t + 0.16, dur: 0.1, vol: 0.12, type: 'bandpass', freq: 2200, q: 2 }); // pump
        break;
      case 'rifle':
        this._noise({ time: t, dur: 0.22, vol: 0.62, freq: 4200, freqEnd: 320 });
        this._tone({ time: t, freq: 165, freqEnd: 48, type: 'triangle', dur: 0.2, vol: 0.5 });
        this._noise({ time: t + 0.03, dur: 0.3, vol: 0.1, type: 'bandpass', freq: 3100, freqEnd: 1800, q: 6 }); // crack ekor
        break;
      case 'rpg': // whoosh roket
        this._noise({ time: t, dur: 0.65, vol: 0.55, type: 'bandpass', freq: 420, freqEnd: 2400, q: 1.1 });
        this._tone({ time: t, freq: 90, freqEnd: 210, type: 'sawtooth', dur: 0.5, vol: 0.14, filterFreq: 900 });
        break;
      case 'pistol': default:
        this._noise({ time: t, dur: 0.13, vol: 0.52, freq: 3600, freqEnd: 500 });
        this._tone({ time: t, freq: 175, freqEnd: 62, type: 'triangle', dur: 0.11, vol: 0.42 });
        break;
    }
  }

  explosion(dist = 12) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const vol = clamp01(1.15 - finite(dist, 12) / 140);
    if (vol <= 0.02) return;
    this._noise({ time: t, dur: 1.15, vol: 0.95 * vol, freq: 2600, freqEnd: 55 });
    this._noise({ time: t, dur: 0.5, vol: 0.5 * vol, type: 'bandpass', freq: 800, freqEnd: 140, q: 0.7 });
    this._tone({ time: t, freq: 96, freqEnd: 26, type: 'sine', dur: 1.05, vol: 0.9 * vol });
    // Reruntuhan kecil setelah ledakan
    for (let i = 0; i < 2; i++) {
      this._noise({ time: t + 0.25 + Math.random() * 0.55, dur: 0.07, vol: 0.1 * vol,
        type: 'bandpass', freq: 900 + Math.random() * 1800, q: 3 });
    }
  }

  crash(intensity = 0.5) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, v = clamp01(intensity);
    if (v <= 0.03) return;
    this._noise({ time: t, dur: 0.28 + v * 0.3, vol: 0.35 + v * 0.55, freq: 2200, freqEnd: 160 });
    this._tone({ time: t, freq: 88, freqEnd: 38, type: 'sine', dur: 0.3, vol: 0.4 * v + 0.1 });
    // Denting logam: partial inharmonik
    [523, 847, 1244, 1893].forEach((f, i) => {
      this._tone({ time: t + i * 0.012, freq: f * (0.92 + Math.random() * 0.16),
        type: 'square', dur: 0.16 - i * 0.025, vol: (0.09 - i * 0.016) * (0.4 + v),
        filterFreq: 3400 });
    });
    if (v > 0.55) { // kaca pecah
      for (let i = 0; i < 3; i++) { // kaca pecah
        this._tone({ time: t + 0.03 + Math.random() * 0.16,
          freq: 2600 + Math.random() * 3200, type: 'sine', dur: 0.09, vol: 0.05 });
      }
    }
  }

  splash() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise({ time: t, dur: 0.55, vol: 0.4, type: 'bandpass', freq: 620, freqEnd: 1800, q: 0.9 });
    this._noise({ time: t + 0.08, dur: 0.45, vol: 0.22, freq: 2400, freqEnd: 700 });
    for (let i = 0; i < 3; i++) { // tetesan
      this._tone({ time: t + 0.12 + Math.random() * 0.4, freq: 900 + Math.random() * 900,
        freqEnd: 500, type: 'sine', dur: 0.08, vol: 0.05 });
    }
  }

  step(run = false) {
    if (!this.ctx) return;
    this._stepAlt = !this._stepAlt;
    const base = this._stepAlt ? 210 : 180;
    this._noise({ dur: 0.07, vol: run ? 0.16 : 0.1, freq: run ? 900 : 650, freqEnd: 220 });
    this._tone({ freq: base, freqEnd: base * 0.55, type: 'sine', dur: 0.07, vol: run ? 0.12 : 0.07 });
  }

  horn() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [370, 466].forEach((f) => {
      this._tone({ time: t, freq: f, type: 'sawtooth', dur: 0.42, vol: 0.11, attack: 0.02, filterFreq: 1600 });
    });
  }

  pickup() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [880, 1174.7, 1568].forEach((f, i) => {
      this._tone({ time: t + i * 0.07, freq: f, type: 'sine', dur: 0.22, vol: 0.16 });
      this._tone({ time: t + i * 0.07, freq: f * 2, type: 'sine', dur: 0.12, vol: 0.05 });
    });
  }

  uiClick() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone({ time: t, freq: 1320, freqEnd: 880, type: 'sine', dur: 0.07, vol: 0.12 });
    this._noise({ time: t, dur: 0.03, vol: 0.06, type: 'highpass', freq: 3000 });
  }

  // Bonus kecil yang kepakai main: bunyi uang / misi selesai.
  cash() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [1568, 2093].forEach((f, i) =>
      this._tone({ time: t + i * 0.09, freq: f, type: 'triangle', dur: 0.28, vol: 0.15 }));
  }

  // ---------- Radio ----------
  setRadio(i) {
    const n = Number(i);
    this.radio = Number.isFinite(n) ? ((Math.round(n) % 4) + 4) % 4 : 0;
    this._step = 0;
    if (this.ctx) this._nextNoteTime = this.ctx.currentTime + 0.06;
    return RADIO_STATIONS[this.radio];
  }

  cycleRadio() { return this.setRadio(this.radio + 1); }

  radioName() { return RADIO_STATIONS[this.radio]; }

  // Main menyalakan radio hanya saat pemain di kendaraan.
  setRadioActive(active) {
    const was = this.radioActive;
    this.radioActive = !!active;
    if (this.radioActive && !was && this.ctx) {
      this._step = 0;
      this._nextNoteTime = this.ctx.currentTime + 0.06;
    }
  }

  // --- Instrumen sequencer ---
  _kick(t, vol = 0.75) {
    this._tone({ time: t, freq: 150, freqEnd: 42, type: 'sine', dur: 0.24, vol, dest: this.music });
    this._noise({ time: t, dur: 0.03, vol: 0.12, type: 'highpass', freq: 2400, dest: this.music });
  }
  _snare(t, vol = 0.34) {
    this._noise({ time: t, dur: 0.16, vol, type: 'bandpass', freq: 1900, q: 0.8, dest: this.music });
    this._tone({ time: t, freq: 196, freqEnd: 150, type: 'triangle', dur: 0.09, vol: vol * 0.5, dest: this.music });
  }
  _hat(t, open = false, vol = 0.13) {
    this._noise({ time: t, dur: open ? 0.28 : 0.045, vol, type: 'highpass', freq: 7600, dest: this.music });
  }
  _shaker(t, vol = 0.07) {
    this._noise({ time: t, dur: 0.07, vol, type: 'bandpass', freq: 6200, q: 1.2, dest: this.music });
  }
  _bass(t, midi, dur, vol = 0.3, type = 'sawtooth') {
    this._tone({ time: t, freq: mf(midi), type, dur, vol, attack: 0.008,
      filterFreq: 620, dest: this.music });
    this._tone({ time: t, freq: mf(midi - 12), type: 'sine', dur, vol: vol * 0.75, dest: this.music });
  }
  _pad(t, chord, dur) { // organ/pad lembut: 1 osc per nada (hemat node)
    chord.forEach((m) => {
      this._tone({ time: t, freq: mf(m), type: 'triangle', dur, vol: 0.055,
        attack: Math.min(0.4, dur * 0.25), filterFreq: 1400, dest: this.music });
    });
  }
  _epiano(t, chord, vol = 0.11) { // stab piano elektrik hip-hop 90-an
    chord.forEach((m) => {
      this._tone({ time: t, freq: mf(m), type: 'triangle', dur: 0.42, vol, dest: this.music });
      this._tone({ time: t, freq: mf(m + 12), type: 'sine', dur: 0.2, vol: vol * 0.35, dest: this.music });
    });
  }
  _powerChord(t, root, dur, vol = 0.13) { // gitar rock klasik: root+quint+oktaf sawtooth terfilter
    [0, 7, 12].forEach((iv) => {
      this._tone({ time: t, freq: mf(root + 12 + iv), type: 'sawtooth', dur,
        vol: vol * (iv === 7 ? 0.7 : 1), attack: 0.004, filterFreq: 1900, dest: this.music });
    });
  }
  _leadGuitar(t, midi, vol = 0.1) {
    this._tone({ time: t, freq: mf(midi), type: 'sawtooth', dur: 0.3, vol,
      attack: 0.01, filterFreq: 2600, dest: this.music });
  }
  _pluck(t, midi, vol = 0.18) { // petikan akustik country
    this._tone({ time: t, freq: mf(midi), type: 'triangle', dur: 0.36, vol, dest: this.music });
    this._tone({ time: t, freq: mf(midi) * 2, type: 'sine', dur: 0.12, vol: vol * 0.3, dest: this.music });
    this._noise({ time: t, dur: 0.02, vol: 0.035, type: 'bandpass', freq: 3200, dest: this.music });
  }

  // Mainkan satu langkah 16th pada waktu t.
  _playStep(step, t) {
    const st = STATIONS[this.radio];
    if (!st || !Array.isArray(st.roots) || !Array.isArray(st.chords)) return;
    const bar = Math.floor(step / 16) % 4;
    const s = step % 16;
    const root = st.roots[bar];
    const chord = st.chords[bar];
    const stepDur = 60 / st.bpm / 4;

    if (this.radio === 0) { // ---- Hip-Hop 90-an FM (boom bap) ----
      const tt = t + (s % 2 === 1 ? stepDur * 0.16 : 0); // swing 16th ganjil
      if (s === 0 || s === 7 || s === 10) this._kick(tt, 0.85);
      if (s === 4 || s === 12) this._snare(tt, 0.42);
      if (s % 2 === 0) this._hat(tt, s === 14, 0.12);
      else if (s === 15) this._hat(tt, false, 0.06);
      if (s === 0 || s === 3 || s === 6 || s === 10 || s === 12) {
        this._bass(tt, root + 12, stepDur * 2.4, 0.34, 'triangle');
      }
      if (s === 0 || s === 10) this._epiano(tt, chord);
      if (s === 6 || s === 14) this._pluck(tt, st.arp[(s / 2 + bar) % st.arp.length], 0.09);
    } else if (this.radio === 1) { // ---- Rock Klasik FM ----
      if (s === 0 || s === 8) this._kick(t, 0.8);
      if (s === 4 || s === 12) this._snare(t, 0.38);
      if (s % 2 === 0) this._hat(t, s === 14, 0.1);
      if (s === 0 && bar === 0) this._hat(t, true, 0.16); // crash awal loop
      if (s % 2 === 0) {
        this._powerChord(t, root, stepDur * 1.8);
        this._bass(t, root, stepDur * 1.9, 0.26);
      }
      if (bar === 3 && (s === 12 || s === 14)) {
        this._leadGuitar(t, st.arp[(s / 2) % st.arp.length] + 12);
      }
    } else if (this.radio === 2) { // ---- Country Highway FM ----
      if (s === 0 || s === 8) this._kick(t, 0.45);
      if (s === 4 || s === 12) this._snare(t, 0.15); // brush lembut
      if (s % 2 === 0) this._shaker(t, s % 4 === 2 ? 0.09 : 0.055);
      if (s === 0) this._bass(t, root, stepDur * 3.4, 0.24, 'triangle');
      if (s === 8) this._bass(t, root + 7, stepDur * 3.4, 0.22, 'triangle'); // quint
      if (s % 2 === 0) { // petikan arpeggio chord
        const notes = [chord[0], chord[1], chord[2], chord[1]];
        this._pluck(t, notes[(s / 2) % 4] + 12, 0.13);
      }
      if (s === 14) this._pluck(t, st.arp[bar % st.arp.length] + 12, 0.1);
    }
  }

  // ---------- Update per frame ----------
  update(dt) {
    if (!this.ctx || this.ctx.state === 'closed') return;
    const ctx = this.ctx, now = ctx.currentTime;
    dt = Math.min(Math.max(0, finite(dt, 0.016)), 0.1);

    // Engine: haluskan RPM, pitch & filter mengikuti.
    if (this._engine) {
      const k = 1 - Math.exp(-dt * 7);
      this._rpm += (this._rpmTarget - this._rpm) * k;
      const typePitch = { moto: 1.65, heli: 0.72, boat: 0.8, car: 1 }[this._engineType] || 1;
      const base = (46 + this._rpm * 165) * typePitch;
      const wobble = this._engineType === 'heli'
        ? 1 + Math.sin(now * 52) * 0.06   // chop rotor
        : 1 + Math.sin(now * 31) * 0.012; // getaran mesin
      const e = this._engine;
      e.oscA.frequency.setTargetAtTime(base * wobble, now, 0.03);
      e.oscB.frequency.setTargetAtTime(base * 0.5 * wobble, now, 0.03);
      e.sub.frequency.setTargetAtTime(base * 0.5, now, 0.03);
      e.filter.frequency.setTargetAtTime(320 + this._rpm * 1900, now, 0.05);
      const vol = this._engineActive ? 0.055 + this._rpm * 0.085 : 0;
      e.gain.gain.setTargetAtTime(vol, now, 0.06);
    }

    // Skid: level halus + frekuensi geser sedikit biar hidup.
    if (this._skid) {
      const k = 1 - Math.exp(-dt * 10);
      this._skidLevel += (this._skidTarget - this._skidLevel) * k;
      this._skid.gain.gain.setTargetAtTime(this._skidLevel * 0.16, now, 0.03);
      this._skid.bp.frequency.setTargetAtTime(
        1150 + this._skidLevel * 750 + Math.sin(now * 23) * 90, now, 0.05);
    }

    // Sirine dua nada + volume jarak + Doppler dari laju perubahan jarak.
    if (this._siren) {
      const closing = (this._sirenPrevDist - this._sirenDist) / Math.max(dt, 0.001);
      const targetDoppler = Math.max(0.82, Math.min(1.22, 1 + closing / 340));
      this._doppler += (targetDoppler - this._doppler) * (1 - Math.exp(-dt * 4));
      this._sirenPrevDist = this._sirenDist;
      this._sirenPhase += dt;
      const hi = Math.floor(this._sirenPhase / 0.36) % 2 === 0;
      const freq = (hi ? 960 : 660) * this._doppler;
      this._siren.osc.frequency.setTargetAtTime(freq, now, 0.025);
      this._siren.osc2.frequency.setTargetAtTime(freq * 2, now, 0.025);
      const vol = this._sirenActive
        ? clamp01(1 - this._sirenDist / 220) * 0.11
        : 0;
      this._siren.gain.gain.setTargetAtTime(vol, now, 0.08);
    }

    // Sequencer radio: jadwalkan langkah sampai 0.16 detik ke depan.
    if (this.radioActive && this.radio !== 3 && !this.muted && STATIONS[this.radio]) {
      const st = STATIONS[this.radio];
      const stepDur = 60 / st.bpm / 4;
      if (this._nextNoteTime < now - 0.25) this._nextNoteTime = now + 0.05; // tab sempat tidur
      let guard = 0;
      while (this._nextNoteTime < now + 0.16 && guard++ < 32) {
        this._playStep(this._step, this._nextNoteTime);
        this._step = (this._step + 1) % 64;
        this._nextNoteTime += stepDur;
      }
    } else if (this.ctx) {
      // Jaga jadwal tetap segar supaya saat radio nyala lagi tidak meledak.
      this._nextNoteTime = Math.max(this._nextNoteTime, now + 0.05);
    }
  }
}
