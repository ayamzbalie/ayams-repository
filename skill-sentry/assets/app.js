"use strict";

// Definisi kategori aturan. Bitmask dikirim ke mesin Rust saat pemindaian.
const KATEGORI = [
  { bit: 1, nama: "Eksekusi jarak jauh", desc: "Unduh lalu jalankan script dari jaringan" },
  { bit: 2, nama: "Eksfiltrasi kredensial", desc: "Akses token, kunci, dan rahasia lalu kirim keluar" },
  { bit: 4, nama: "Override instruksi", desc: "Prompt injection dan perintah menyembunyikan aksi" },
  { bit: 8, nama: "Obfuskasi", desc: "Base64 panjang, eval, escape, karakter tak terlihat" },
  { bit: 16, nama: "Izin & cakupan luas", desc: "Sudo, akses semua berkas, matikan pengaman" },
  { bit: 32, nama: "Jaringan & domain", desc: "URL, IP mentah, webhook, domain tak dikenal" },
];

function renderKategori() {
  const grid = document.getElementById("kategori-grid");
  grid.innerHTML = KATEGORI.map((k) => `
    <label class="kategori-item">
      <input type="checkbox" class="kat-toggle" value="${k.bit}" checked>
      <span><span class="kat-nama">${k.nama}</span><span class="kat-desc">${k.desc}</span></span>
    </label>`).join("");
}


// --- Keadaan aplikasi ---
const state = {
  wasm: null,
  hasil: null,
  nama: "",
  isiTerakhir: "",
  waktu: null,
};

const $ = (id) => document.getElementById(id);

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function bitmaskAktif() {
  let mask = 0;
  document.querySelectorAll(".kat-toggle:checked").forEach((el) => { mask |= Number(el.value); });
  return mask;
}

// --- Memuat mesin Rust/WebAssembly ---
async function muatMesin() {
  const status = $("status-mesin");
  try {
    const respons = await fetch("skill_sentry.wasm");
    if (!respons.ok) throw new Error("HTTP " + respons.status);
    const { instance } = await WebAssembly.instantiate(await respons.arrayBuffer(), {});
    state.wasm = instance.exports;
    status.textContent = "Mesin pemindai siap. Pemindaian berjalan lokal di browser ini.";
    status.classList.add("ready");
    return true;
  } catch (err) {
    status.textContent = "Mesin pemindai gagal dimuat (" + err.message + "). Muat ulang halaman untuk mencoba lagi.";
    status.classList.add("error");
    return false;
  }
}

function pindaiDenganWasm(teks, mask) {
  const ex = state.wasm;
  const bytes = new TextEncoder().encode(teks);
  if (bytes.length > ex.input_cap()) {
    throw new Error("Konten melebihi batas " + Math.round(ex.input_cap() / 1024) + " KB untuk satu pindaian.");
  }
  new Uint8Array(ex.memory.buffer, ex.input_ptr(), bytes.length).set(bytes);
  const panjang = ex.scan(bytes.length, mask);
  if (!panjang) throw new Error("Mesin pemindai tidak mengembalikan hasil.");
  const json = new TextDecoder().decode(new Uint8Array(ex.memory.buffer, ex.output_ptr(), panjang));
  return JSON.parse(json);
}

// --- Render skor, putusan, statistik, dan izin ---
const KELILING_GAUGE = 326.7;
const PENJELASAN_PUTUSAN = {
  Aman: "Tidak ada pola berisiko berarti yang terdeteksi. Tetap baca isinya sebelum memasang.",
  Waspada: "Ada pola yang perlu ditinjau manual. Periksa temuan dan cakupan izin di bawah sebelum memasang.",
  Berbahaya: "Pola berisiko tinggi terdeteksi. Jangan pasang sebelum sumbernya terverifikasi dan temuan kritis ditinjau.",
};

function kelasSkor(skor) {
  if (skor >= 60) return "berbahaya";
  if (skor >= 25) return "waspada";
  return "aman";
}

function renderSkor(hasil) {
  const kelas = kelasSkor(hasil.score);
  $("gauge-score").textContent = hasil.score;
  const nilai = $("gauge-value");
  nilai.style.strokeDashoffset = String(KELILING_GAUGE * (1 - hasil.score / 100));
  nilai.style.stroke = kelas === "berbahaya" ? "var(--red)" : kelas === "waspada" ? "var(--amber)" : "var(--accent)";
  $("gauge").setAttribute("aria-label", "Skor risiko " + hasil.score + " dari 100, putusan " + hasil.verdict);
  const verdict = $("verdict");
  verdict.textContent = hasil.verdict;
  verdict.className = "verdict verdict-" + kelas;
  $("verdict-desc").textContent = PENJELASAN_PUTUSAN[hasil.verdict] || "";
  const s = hasil.stats;
  const perTingkat = { kritis: 0, tinggi: 0, sedang: 0, rendah: 0 };
  hasil.findings.forEach((f) => { if (f.severity in perTingkat) perTingkat[f.severity] += 1; });
  $("stats").innerHTML = [
    ["Temuan", hasil.findings.length],
    ["Kritis", perTingkat.kritis],
    ["Tinggi", perTingkat.tinggi],
    ["Baris", s.lines],
    ["Karakter", s.chars],
    ["URL", s.urls],
    ["Domain", s.domains.length],
    ["Perintah shell", s.shellCommands],
  ].map(([label, v]) => `<span class="stat">${label} <strong>${v}</strong></span>`).join("");
}

function renderIzin(hasil) {
  const box = $("izin");
  if (!hasil.permissions.length) {
    box.innerHTML = '<p class="empty">Tidak ada cakupan izin khusus yang terdeteksi.</p>';
    return;
  }
  box.innerHTML = hasil.permissions
    .map((p) => `<span class="izin">${escapeHtml(p)}</span>`).join("");
}

// --- Render temuan dan pratinjau bernomor baris ---
function renderTemuan() {
  const box = $("temuan");
  if (!state.hasil) { box.innerHTML = '<p class="empty">Belum ada temuan untuk ditampilkan.</p>'; return; }
  const filter = $("filter-severity").value;
  const daftar = state.hasil.findings.filter((f) => filter === "semua" || f.severity === filter);
  if (!daftar.length) {
    box.innerHTML = '<p class="empty">Tidak ada temuan pada tingkat ini.</p>';
    return;
  }
  box.innerHTML = daftar.map((f) => `
    <button type="button" class="temuan sev-${escapeHtml(f.severity)}" data-line="${f.line}">
      <span class="temuan-head">
        <span class="sev-badge">${escapeHtml(f.severity)}</span>
        <span class="temuan-meta">Baris ${f.line} · ${escapeHtml(f.categoryLabel)} · ${escapeHtml(f.ruleId)}</span>
      </span>
      <span class="temuan-snippet">${escapeHtml(f.snippet)}</span>
      <p>${escapeHtml(f.explanation)}</p>
      <p class="saran"><strong>Saran:</strong> ${escapeHtml(f.suggestion)}</p>
    </button>`).join("");
  box.querySelectorAll(".temuan").forEach((el) => {
    el.addEventListener("click", () => sorotBaris(Number(el.dataset.line)));
  });
}

function renderPratinjau(teks, findings) {
  const box = $("pratinjau");
  const barisBermasalah = new Set(findings.map((f) => f.line));
  const baris = teks.split("\n");
  box.innerHTML = baris.map((isi, i) => {
    const no = i + 1;
    const kelas = barisBermasalah.has(no) ? "baris ada-temuan" : "baris";
    return `<div class="${kelas}" data-line="${no}"><span class="no">${no}</span><span class="isi">${escapeHtml(isi) || " "}</span></div>`;
  }).join("");
}

function sorotBaris(no) {
  document.querySelectorAll("#pratinjau .baris.sorot").forEach((el) => el.classList.remove("sorot"));
  const target = document.querySelector(`#pratinjau .baris[data-line="${no}"]`);
  if (!target) return;
  target.classList.add("sorot");
  target.scrollIntoView({ block: "center", behavior: "smooth" });
}

// --- Alur pindaian ---
function perbaruiInfoKonten() {
  const isi = $("konten").value;
  const baris = isi ? isi.split("\n").length : 0;
  $("info-konten").textContent = isi
    ? baris + " baris · " + isi.length + " karakter"
    : "";
}

async function jalankanPindai() {
  const isi = $("konten").value;
  const status = $("status-mesin");
  if (!isi.trim()) {
    status.textContent = "Isi konten terlebih dahulu, atau pilih salah satu contoh di atas.";
    status.className = "status-mesin error";
    $("konten").focus();
    return;
  }
  if (!state.wasm && !(await muatMesin())) return;
  try {
    const hasil = pindaiDenganWasm(isi, bitmaskAktif());
    state.hasil = hasil;
    state.nama = $("nama-scan").value.trim() || "Pindaian tanpa nama";
    state.isiTerakhir = isi;
    state.waktu = new Date();
    renderSkor(hasil);
    renderIzin(hasil);
    renderTemuan();
    renderPratinjau(isi, hasil.findings);
    ["btn-ekspor-md", "btn-ekspor-json", "btn-salin"].forEach((id) => { $(id).disabled = false; });
    status.textContent = "Pemindaian selesai: " + hasil.findings.length + " temuan, skor risiko " + hasil.score + "/100.";
    status.className = "status-mesin ready";
    if (typeof simpanRiwayat === "function") simpanRiwayat();
  } catch (err) {
    status.textContent = "Pemindaian gagal: " + err.message;
    status.className = "status-mesin error";
  }
}

function muatPreset(kunci) {
  const preset = (window.SKILL_SENTRY_PRESETS || {})[kunci];
  if (!preset) return;
  $("nama-scan").value = preset.nama;
  $("konten").value = preset.isi;
  perbaruiInfoKonten();
  jalankanPindai();
}

async function muatBerkas(file) {
  if (!file) return;
  if (file.size > 256 * 1024) {
    $("status-mesin").textContent = "Berkas terlalu besar untuk satu pindaian (maksimal 256 KB).";
    $("status-mesin").className = "status-mesin error";
    return;
  }
  const teks = await file.text();
  $("nama-scan").value = file.name;
  $("konten").value = teks;
  perbaruiInfoKonten();
  jalankanPindai();
}

// --- Inisialisasi interaksi ---
function init() {
  renderKategori();
  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => muatPreset(btn.dataset.preset));
  });
  $("btn-pindai").addEventListener("click", jalankanPindai);
  $("konten").addEventListener("input", perbaruiInfoKonten);
  $("filter-severity").addEventListener("change", renderTemuan);
  $("berkas").addEventListener("change", (e) => muatBerkas(e.target.files[0]));
  $("btn-bersihkan").addEventListener("click", () => {
    $("konten").value = "";
    $("nama-scan").value = "Pindaian tanpa nama";
    perbaruiInfoKonten();
    $("konten").focus();
  });
  const zona = $("drop-zone");
  ["dragenter", "dragover"].forEach((ev) => zona.addEventListener(ev, (e) => {
    e.preventDefault(); zona.classList.add("dragging");
  }));
  ["dragleave", "drop"].forEach((ev) => zona.addEventListener(ev, (e) => {
    e.preventDefault(); zona.classList.remove("dragging");
  }));
  zona.addEventListener("drop", (e) => muatBerkas(e.dataTransfer.files[0]));
  if (typeof initEkspor === "function") initEkspor();
  if (typeof renderRiwayat === "function") renderRiwayat();
  muatMesin().then((siap) => { if (siap) muatPreset("aman"); });
}

document.addEventListener("DOMContentLoaded", init);
