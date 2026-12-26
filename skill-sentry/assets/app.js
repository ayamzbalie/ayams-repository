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
