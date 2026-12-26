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

document.addEventListener("DOMContentLoaded", renderKategori);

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
