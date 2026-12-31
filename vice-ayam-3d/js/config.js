// ============================================================
// VICE AYAM 3D — config.js
// Data inti game + util + event bus + state global.
// Konvensi dunia: X timur, Z selatan, Y atas.
// Heading: forward = (sin(h), 0, cos(h)), model menghadap +Z lokal.
// ============================================================

export const CONFIG = {
  worldHalf: 440,      // pulau utama x/z di [-440, 440]
  waterLevel: 0,       // permukaan air y=0
  groundY: 1,          // permukaan tanah/aspal y=1
  dayLengthSec: 1200,  // 1 hari penuh = 20 menit nyata (lebih lambat, tidak melompat)
  startHour: 10,       // mulai jam 10:00 pagi cerah, kota langsung kelihatan jelas
  gravity: 22,
  playerWalk: 6,
  playerSprint: 10.5,
  swimSpeed: 4,
};

// ------------------------------------------------------------
// Distrik — pusat + radius untuk deteksi nama area di HUD.
// ------------------------------------------------------------
// id distrik dipertahankan (dipakai logika lain), name hanya label tampilan.
export const DISTRICTS = [
  { id: 'beach',    name: 'Pantai Timur',       x: 370,  z: 0,    radius: 280 },
  { id: 'downtown', name: 'Downtown',           x: 0,    z: -240, radius: 230 },
  { id: 'port',     name: 'Pelabuhan',          x: 300,  z: 300,  radius: 210 },
  { id: 'airport',  name: 'Bandara Ayam',       x: -240, z: 300,  radius: 230 },
  { id: 'starfish', name: 'Perumahan Elit',     x: 640,  z: -80,  radius: 140 },
];

// ------------------------------------------------------------
// Senjata — 6 slot. fireRate = tembakan per detik.
// damage shotgun = per pellet. spread = radian acak maksimum.
// ------------------------------------------------------------
export const WEAPON_DEFS = [
  {
    id: 'fists', name: 'Tangan Kosong', slot: 1,
    damage: 14, fireRate: 2.4, range: 2.3, mag: 0, reloadSec: 0,
    price: 0, ammoPrice: 0, auto: false, spread: 0, pellets: 1,
    explosive: false, melee: true,
  },
  {
    id: 'pistol', name: 'Pistol Ayam-9', slot: 2,
    damage: 19, fireRate: 4.5, range: 95, mag: 12, reloadSec: 1.1,
    price: 400, ammoPrice: 30, auto: false, spread: 0.012, pellets: 1,
    explosive: false, melee: false,
  },
  {
    id: 'smg', name: 'SMG Klasik', slot: 3,
    damage: 13, fireRate: 10, range: 78, mag: 32, reloadSec: 1.6,
    price: 1200, ammoPrice: 60, auto: true, spread: 0.036, pellets: 1,
    explosive: false, melee: false,
  },
  {
    id: 'shotgun', name: 'Shotgun Kandang', slot: 4,
    damage: 11, fireRate: 1.15, range: 40, mag: 6, reloadSec: 2.4,
    price: 900, ammoPrice: 50, auto: false, spread: 0.085, pellets: 8,
    explosive: false, melee: false,
  },
  {
    id: 'rifle', name: 'Rifle Kota', slot: 5,
    damage: 33, fireRate: 7, range: 170, mag: 30, reloadSec: 2.0,
    price: 2500, ammoPrice: 90, auto: true, spread: 0.010, pellets: 1,
    explosive: false, melee: false,
  },
  {
    id: 'rpg', name: 'RPG Telur Ledak', slot: 6,
    damage: 130, fireRate: 0.7, range: 230, mag: 1, reloadSec: 2.8,
    price: 6000, ammoPrice: 400, auto: false, spread: 0.004, pellets: 1,
    explosive: true, melee: false,
  },
];

// ------------------------------------------------------------
// Kendaraan — maxSpeed/accel/brake dalam m/s & m/s^2,
// handling = laju belok dasar (rad/s), grip 0..1.
// ------------------------------------------------------------
export const VEHICLE_DEFS = {
  hypercar: {
    name: 'Ayam GT Klasik', kind: 'car',
    maxSpeed: 62, accel: 26, brake: 34, handling: 1.9, grip: 0.92,
    health: 320, color: 0xd9481c, price: 85000,
  },
  muscle: {
    name: 'Muscle V8 Klasik', kind: 'car',
    maxSpeed: 48, accel: 20, brake: 28, handling: 1.55, grip: 0.78,
    health: 420, color: 0xe08a6d, price: 32000,
  },
  suv: {
    name: 'SUV Kota', kind: 'car',
    maxSpeed: 38, accel: 15, brake: 26, handling: 1.35, grip: 0.85,
    health: 560, color: 0x2e7d5b, price: 24000,
  },
  moto: {
    name: 'Motor Bebek Turbo', kind: 'moto',
    maxSpeed: 55, accel: 28, brake: 30, handling: 2.3, grip: 0.80,
    health: 180, color: 0xf0b429, price: 9000,
  },
  police: {
    name: 'Mobil Polisi Kota', kind: 'car',
    maxSpeed: 50, accel: 22, brake: 32, handling: 1.8, grip: 0.90,
    health: 460, color: 0xf4ecd8, price: 0,
  },
  swat: {
    name: 'Truk SWAT', kind: 'car',
    maxSpeed: 34, accel: 13, brake: 24, handling: 1.15, grip: 0.88,
    health: 950, color: 0x0d2b33, price: 0,
  },
  taxi: {
    name: 'Taksi Ayam Kuning', kind: 'car',
    maxSpeed: 40, accel: 16, brake: 27, handling: 1.6, grip: 0.86,
    health: 400, color: 0xf0b429, price: 12000,
  },
  heli: {
    name: 'Heli Wisata', kind: 'heli',
    maxSpeed: 55, accel: 18, brake: 16, handling: 1.4, grip: 1.0,
    health: 520, color: 0x14707e, price: 150000,
  },
  boat: {
    name: 'Perahu Cepat', kind: 'boat',
    maxSpeed: 30, accel: 12, brake: 10, handling: 1.25, grip: 0.65,
    health: 420, color: 0xf4ecd8, price: 45000,
  },
};

// ------------------------------------------------------------
// Misi cerita — 8 misi multi-stage, misi terakhir heist bank.
// Koordinat mengikuti grid jalan & POI di kontrak dunia.
// Stage type: goto | collect | destroy | race | escape | deliver
// ------------------------------------------------------------
export const MISSION_DEFS = [
  {
    id: 'welcome', title: 'Selamat Datang di Kota Ayam',
    desc: 'Kamu baru tiba di Pantai Timur dengan satu tas dan uang pas-pasan. Ada paket kecil menunggu di trotoar jalan pantai; antar ke Klub Musik Ayam di downtown sebelum isinya keburu dicari orang.',
    reward: 500, x: 380, z: -240,
    stages: [
      { type: 'goto',    label: 'Jalan ke trotoar jalan pantai, lihat-lihat dulu sekitar motel', x: 360, z: -120 },
      { type: 'collect', label: 'Ambil paket cokelat di trotoar, di samping bangku', x: 360, z: 0 },
      { type: 'deliver', label: 'Antar paket ke Klub Musik Ayam', x: 240, z: -120, timeLimit: 150 },
    ],
  },
  {
    id: 'kurir-neon', title: 'Kurir Tengah Malam',
    desc: 'Pengelola klub menitipkan satu koper di antara kontainer pelabuhan. Ambil malam ini, antar ke dealer mobil, lalu kembali melapor sebelum klub tutup.',
    reward: 1200, x: 240, z: -120,
    stages: [
      { type: 'goto',    label: 'Pergi ke Pelabuhan', x: 300, z: 300 },
      { type: 'collect', label: 'Ambil koper hitam di antara kontainer baris kedua', x: 360, z: 240 },
      { type: 'deliver', label: 'Antar koper ke Dealer Mobil', x: -240, z: -240, timeLimit: 240 },
      { type: 'goto',    label: 'Kembali ke Klub Musik Ayam dan laporkan kirimannya', x: 240, z: -120 },
    ],
  },
  {
    id: 'balapan-ocean', title: 'Balapan Jalan Pantai',
    desc: 'Seorang pembalap jalan pantai menantang adu cepat dari ujung utara Pantai Timur sampai gerbang pelabuhan. Palem dan mobil parkir di sepanjang rute tidak akan minggir untukmu.',
    reward: 2000, x: 360, z: -360,
    stages: [
      { type: 'race', label: 'Checkpoint 1 — jalan pantai utara', x: 360, z: -240, timeLimit: 45 },
      { type: 'race', label: 'Checkpoint 2 — depan motel pantai', x: 360, z: -120, timeLimit: 35 },
      { type: 'race', label: 'Checkpoint 3 — tengah Pantai Timur', x: 360, z: 0, timeLimit: 35 },
      { type: 'race', label: 'Checkpoint 4 — belok ke avenue 240', x: 240, z: 120, timeLimit: 40 },
      { type: 'race', label: 'FINISH — gerbang pelabuhan', x: 360, z: 360, timeLimit: 50 },
    ],
  },
  {
    id: 'bersihkan-pelabuhan', title: 'Bersihkan Pelabuhan',
    desc: 'Kelompok bersenjata menguasai deretan kontainer dan menagih uang keamanan dari sopir truk. Hancurkan persediaan bahan bakar mereka, ambil uang setoran yang mereka kumpulkan, lalu serahkan ke Studio Game.',
    reward: 3500, x: 300, z: 300,
    stages: [
      { type: 'goto',    label: 'Masuk ke area kontainer lewat gerbang barat', x: 240, z: 300 },
      { type: 'destroy', label: 'Hancurkan tong bahan bakar pertama', x: 300, z: 360 },
      { type: 'destroy', label: 'Hancurkan tong bahan bakar kedua', x: 360, z: 300 },
      { type: 'destroy', label: 'Hancurkan gudang senjata geng', x: 360, z: 360 },
      { type: 'collect', label: 'Ambil tas uang setoran di dekat gudang', x: 300, z: 240 },
      { type: 'deliver', label: 'Setor uangnya ke Studio Game', x: 0, z: 120, timeLimit: 200 },
    ],
  },
  {
    id: 'terbang-malam', title: 'Terbang Malam',
    desc: 'Seorang tamu di Perumahan Elit minta dijemput dengan heli, bukan mobil. Ambil heli di landasan bandara, mendarat di helipad downtown untuk menjemputnya, lalu antar pulang ke vilanya.',
    reward: 5000, x: -240, z: 330,
    stages: [
      { type: 'goto',    label: 'Ambil heli di landasan bandara', x: -300, z: 330 },
      { type: 'goto',    label: 'Mendarat di helipad downtown', x: -120, z: -300, timeLimit: 240 },
      { type: 'collect', label: 'Jemput tamu yang menunggu di helipad', x: -120, z: -300 },
      { type: 'deliver', label: 'Antar klien ke vila Perumahan Elit', x: 640, z: -80, timeLimit: 240 },
    ],
  },
  {
    id: 'panas', title: 'Kota Lagi Panas',
    desc: 'Seseorang meninggalkan mobil curian tepat di depan kantor polisi dan menyebut namamu. Rusak mobil patroli yang parkir di sana, lalu hilangkan jejak sebelum polisi sempat mengepung jalan.',
    reward: 4500, x: 120, z: -240,
    stages: [
      { type: 'goto',    label: 'Datang ke depan Kantor Polisi', x: 120, z: -240 },
      { type: 'destroy', label: 'Hancurkan mobil patroli yang parkir', x: 120, z: -300 },
      { type: 'escape',  label: 'Menjauh dari downtown sampai polisi kehilangan jejakmu', x: -240, z: 120, timeLimit: 300 },
      { type: 'goto',    label: 'Bersembunyi di safehouse downtown sampai keadaan tenang', x: -120, z: -120 },
    ],
  },
  {
    id: 'deal-starfish', title: 'Deal di Perumahan Elit',
    desc: 'Di tepi kolam sebuah vila di Perumahan Elit ada koper berlian yang harus pindah tangan malam ini. Antar ke Studio Game tanpa menarik perhatian patroli di jembatan.',
    reward: 8000, x: 640, z: -80,
    stages: [
      { type: 'goto',    label: 'Pergi ke vila Perumahan Elit', x: 640, z: -80 },
      { type: 'collect', label: 'Ambil koper berlian di kursi tepi kolam', x: 600, z: -140 },
      { type: 'deliver', label: 'Antar berlian ke Studio Game', x: 0, z: 120, timeLimit: 300 },
      { type: 'escape',  label: 'Patroli mulai curiga; ganti cat mobil di bengkel timur', x: 240, z: 240, timeLimit: 240 },
    ],
  },
  {
    id: 'heist-bank', title: 'HEIST: Bank Ayam Sentral',
    desc: 'Rencana terakhir: masuk Bank Ayam Sentral di downtown, ledakkan pintu brankas, ambil uang tunai di dalamnya, lalu tembus barikade SWAT dan antar hasilnya ke vila di Perumahan Elit.',
    reward: 25000, x: 0, z: -360,
    stages: [
      { type: 'goto',    label: 'Kumpul di depan Bank Ayam Sentral', x: 0, z: -360 },
      { type: 'destroy', label: 'Ledakkan pintu brankas bank', x: 0, z: -390 },
      { type: 'collect', label: 'Ambil semua uang tunai di dalam brankas', x: 0, z: -400, timeLimit: 120 },
      { type: 'destroy', label: 'Hancurkan barikade SWAT di jalan keluar', x: 0, z: -300 },
      { type: 'escape',  label: 'Keluar dari downtown dan hilangkan kejaran polisi', x: -240, z: 120, timeLimit: 420 },
      { type: 'deliver', label: 'Antar hasil heist ke vila Perumahan Elit', x: 640, z: -80, timeLimit: 300 },
    ],
  },
  {
    id: 'konvoi-pesisir', title: 'Konvoi Pesisir',
    desc: 'Rombongan tamu klub minta diantar berkeliling sebelum tengah malam: jemput di jalan pantai, lewat downtown, dan akhiri perjalanan di gerbang pelabuhan.',
    reward: 6500, x: 360, z: 120,
    stages: [
      { type: 'goto',    label: 'Jemput rombongan di jalan pantai', x: 360, z: 120 },
      { type: 'collect', label: 'Jemput tamu utama di depan motel pantai', x: 360, z: -120, timeLimit: 120 },
      { type: 'race',    label: 'Checkpoint — avenue downtown', x: 0, z: -120, timeLimit: 90 },
      { type: 'race',    label: 'Checkpoint — depan Studio Game', x: 0, z: 120, timeLimit: 90 },
      { type: 'deliver', label: 'Antar rombongan ke gerbang pelabuhan', x: 360, z: 360, timeLimit: 150 },
    ],
  },
];

// ------------------------------------------------------------
// Properti (safehouse) yang bisa dibeli.
// ------------------------------------------------------------
export const PROPERTIES = [
  {
    id: 'safe-beach', name: 'Apartemen Pantai Timur', district: 'Pantai Timur',
    x: 380, z: -240, price: 8000,
    desc: 'Apartemen lantai atas dengan balkon menghadap laut. Motel, diner, dan boardwalk semuanya dalam jarak jalan kaki.',
  },
  {
    id: 'safe-downtown', name: 'Loft Downtown', district: 'Downtown',
    x: -120, z: -120, price: 15000,
    desc: 'Loft di tengah downtown, dua blok dari toko senjata dan tidak jauh dari helipad Menara Ayam.',
  },
  {
    id: 'safe-starfish', name: 'Vila Perumahan Elit', district: 'Perumahan Elit',
    x: 640, z: -80, price: 60000,
    desc: 'Vila dengan kolam pribadi dan halaman luas di Perumahan Elit, jauh dari keramaian downtown.',
  },
];

// ------------------------------------------------------------
// Bisnis — pendapatan pasif per menit permainan.
// ------------------------------------------------------------
export const BUSINESSES = [
  {
    id: 'klub-neon', name: 'Klub Musik Ayam', x: 240, z: -120,
    price: 20000, incomePerMin: 220,
    desc: 'Klub musik dengan panggung kecil dan band lokal hampir tiap malam. Pengunjungnya tidak pernah benar-benar sepi.',
  },
  {
    id: 'dealer-mobil', name: 'Dealer Mobil Ayam Motor', x: -240, z: -240,
    price: 30000, incomePerMin: 340,
    desc: 'Showroom mobil sport dan muscle di barat downtown. Pemiliknya mendapat potongan harga untuk kendaraan berikutnya.',
  },
  {
    id: 'studio-game', name: 'Studio Game AyamSoft', x: 0, z: 120,
    price: 45000, incomePerMin: 520,
    desc: 'Studio game kecil di Kota Tengah. Satu judul mereka sedang ramai dimainkan, dan royalti bulanannya cukup untuk menutup biaya operasional.',
  },
];

// ------------------------------------------------------------
// Stunt jumps — posisi ramp + heading arah lompatan.
// forward = (sin(h), cos(h)): h=0 ke selatan (+Z), h=PI ke utara,
// h=PI/2 ke timur (+X), h=-PI/2 ke barat (-X).
// ------------------------------------------------------------
export const STUNT_JUMPS = [
  { x: 360,  z: -330, heading: 0 },              // jalan pantai, lompat ke selatan
  { x: 360,  z: 330,  heading: Math.PI },        // ujung selatan beach ke utara
  { x: 415,  z: -120, heading: Math.PI / 2 },    // ramp pantai lompat ke laut timur
  { x: 415,  z: 120,  heading: Math.PI / 2 },    // ramp pantai kedua
  { x: 0,    z: -415, heading: 0 },              // downtown utara
  { x: -360, z: -360, heading: Math.PI / 4 },    // pojok barat laut, diagonal
  { x: 120,  z: -180, heading: Math.PI },        // dekat kantor polisi
  { x: -120, z: 0,    heading: Math.PI / 2 },    // tengah kota ke timur
  { x: 240,  z: 60,   heading: 0 },              // avenue 240 ke selatan
  { x: 330,  z: 360,  heading: -Math.PI / 2 },   // pelabuhan, lompat antar kontainer
  { x: 360,  z: 240,  heading: Math.PI },        // gerbang pelabuhan ke utara
  { x: -420, z: 330,  heading: Math.PI / 2 },    // ujung landasan bandara ke timur
  { x: -60,  z: 330,  heading: -Math.PI / 2 },   // ujung timur landasan ke barat
  { x: -300, z: 240,  heading: 0 },              // area hanggar ke selatan
  { x: 500,  z: -80,  heading: Math.PI / 2 },    // tengah jembatan Perumahan Elit ke timur
];

// ------------------------------------------------------------
// Golden Ayam — 25 patung ayam emas tersembunyi.
// y = ketinggian patung (tanah ~2.2, atap lebih tinggi).
// ------------------------------------------------------------
export const GOLDEN_AYAM = [
  { x: 425,  z: -400, y: 2.2 },   // ujung pantai utara
  { x: 425,  z: 400,  y: 2.2 },   // ujung pantai selatan
  { x: 380,  z: -240, y: 2.2 },   // depan safehouse beach
  { x: 395,  z: 60,   y: 3.0 },   // di atas pos penjaga pantai
  { x: 300,  z: -360, y: 2.2 },   // taman beach utara
  { x: 0,    z: -300, y: 2.2 },   // depan rumah sakit
  { x: 120,  z: -240, y: 2.2 },   // depan kantor polisi (berani amat)
  { x: -120, z: -300, y: 63.2 },  // helipad atap gedung downtown
  { x: -60,  z: -180, y: 18.0 },  // atap gedung rendah downtown
  { x: 60,   z: -60,  y: 2.2 },   // plaza tengah kota
  { x: 120,  z: 0,    y: 2.2 },   // depan Ammu-Nation
  { x: 240,  z: -120, y: 6.0 },   // atap Klub Musik Ayam
  { x: -240, z: -240, y: 2.2 },   // Dealer Mobil
  { x: -240, z: 120,  y: 2.2 },   // Pay'n'Spray barat
  { x: 240,  z: 240,  y: 2.2 },   // Pay'n'Spray timur
  { x: 0,    z: 120,  y: 8.0 },   // atap Studio Game
  { x: -180, z: 60,   y: 2.2 },   // gang barat tengah
  { x: 180,  z: 180,  y: 2.2 },   // perbatasan port
  { x: 360,  z: 360,  y: 7.5 },   // atas tumpukan kontainer pelabuhan
  { x: 300,  z: 415,  y: 2.2 },   // ujung dermaga selatan
  { x: -420, z: 330,  y: 2.2 },   // ujung landasan bandara
  { x: -300, z: 270,  y: 10.0 },  // atap hanggar bandara
  { x: -360, z: 415,  y: 2.2 },   // pojok bandara barat daya
  { x: 500,  z: -80,  y: 4.0 },   // tengah jembatan Perumahan Elit
  { x: 640,  z: -80,  y: 2.2 },   // halaman vila Perumahan Elit
];

// ------------------------------------------------------------
// Titik layanan kota.
// ------------------------------------------------------------
export const SHOP_POINTS = {
  ammu: { x: 120, z: 0 },
  spray: [
    { x: -240, z: 120 },
    { x: 240, z: 240 },
  ],
  hospital: { x: 0, z: -300 },
  policeStation: { x: 120, z: -240 },
};

export const SAVE_KEY = 'vice-ayam-3d-save-v1';

// Save baru — selalu objek segar, tidak berbagi referensi.
export function defaultSave() {
  return {
    money: 500,
    health: 100,
    armor: 0,
    weapons: {
      fists:   { owned: true,  ammo: 0 },
      pistol:  { owned: false, ammo: 0 },
      smg:     { owned: false, ammo: 0 },
      shotgun: { owned: false, ammo: 0 },
      rifle:   { owned: false, ammo: 0 },
      rpg:     { owned: false, ammo: 0 },
    },
    currentWeapon: 'fists',
    properties: [],
    businesses: [],
    missionsDone: [],
    stuntsDone: [],
    ayamFound: [],
    outfit: 0,
    stocks: {},
    pos: { x: 348, z: -206, heading: Math.PI }, // trotoar barat jalan pantai (avenue 360), terbuka, hadap utara: motel kiri, laut kanan
    wanted: 0,
    playSec: 0,
  };
}

// ------------------------------------------------------------
// Util matematika.
// ------------------------------------------------------------
export function clamp(v, a, b) {
  return v < a ? a : (v > b ? b : v);
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function rand(a, b) {
  return a + Math.random() * (b - a);
}

// Bilangan bulat acak inklusif di [a, b].
export function randInt(a, b) {
  return Math.floor(rand(a, b + 1));
}

export function dist2D(ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  return Math.sqrt(dx * dx + dz * dz);
}

// Interpolasi sudut lewat jalur terpendek (t 0..1).
export function angleLerp(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

// 1234567 -> "$1,234,567" ; negatif -> "-$500"
export function formatMoney(n) {
  const neg = n < 0;
  const s = Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '-$' : '$') + s;
}

// ------------------------------------------------------------
// Event bus global antar-modul.
// Event: 'toast', 'objective', 'wanted', 'explosion', 'gunshot',
// 'playerDamage', 'playerDead', 'playerBusted', 'money',
// 'district', 'radio', 'missionDone', 'collectAyam', 'stunt',
// 'vehicleEnter', 'vehicleExit', 'save', dll.
// ------------------------------------------------------------
export class Emitter {
  constructor() {
    this._handlers = new Map();
  }

  on(ev, fn) {
    if (!this._handlers.has(ev)) this._handlers.set(ev, []);
    this._handlers.get(ev).push(fn);
    return fn;
  }

  off(ev, fn) {
    const list = this._handlers.get(ev);
    if (!list) return;
    const i = list.indexOf(fn);
    if (i >= 0) list.splice(i, 1);
    if (list.length === 0) this._handlers.delete(ev);
  }

  emit(ev, data) {
    const list = this._handlers.get(ev);
    if (!list || list.length === 0) return;
    // Salin daftar supaya handler boleh on/off saat emit berjalan.
    for (const fn of list.slice()) {
      try {
        fn(data);
      } catch (err) {
        console.error('[bus] handler error untuk event "' + ev + '":', err);
      }
    }
  }
}

export const bus = new Emitter();

// ------------------------------------------------------------
// State global mutable yang dibaca/ditulis semua modul.
// ------------------------------------------------------------
export const state = {
  mode: 'menu',        // 'menu' | 'playing' | 'paused' | 'dead' | 'busted'
  hour: CONFIG.startHour,
  money: 500,
  health: 100,
  armor: 0,
  wanted: 0,           // 0..5 bintang
  wantedHeat: 0,       // akumulasi panas sebelum bintang naik/turun
  inVehicle: null,     // objek kendaraan atau null
  weaponIndex: 0,
  outfit: 0,
  waypoint: null,      // {x, z} atau null
  radio: 0,
  cameraMode: 0,
  slowmo: 1,           // skala waktu (1 = normal)
  district: '',
  objective: '',
  stats: { kills: 0, stunts: 0, ayam: 0 },
};
