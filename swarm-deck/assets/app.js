// ==SECTION state-presets==
"use strict";
/* SwarmDeck — antarmuka. Seluruh penjadwalan dihitung inti Go (WebAssembly);
   berkas ini hanya mengelola masukan, memanggil inti, dan menggambar hasil. */

const TIERS = [["cepat", "Cepat"], ["seimbang", "Seimbang"], ["kuat", "Kuat"]];
const TYPES = [["frontend", "Frontend"], ["backend", "Backend"], ["test", "Test"],
  ["docs", "Docs"], ["refactor", "Refactor"], ["debug", "Debug"]];
let seq = 100;
const uid = (p) => p + (++seq);

const PRESETS = {
  sprint: {
    strategy: "seimbang", failureRate: 15, seed: 7,
    bots: [
      { id: "b-alpha", name: "Alpha", tier: "kuat", speed: 1, quota: 420, cost: 2.4, online: true },
      { id: "b-beta", name: "Beta", tier: "cepat", speed: 1.5, quota: 380, cost: 1, online: true },
      { id: "b-gamma", name: "Gamma", tier: "seimbang", speed: 1.15, quota: 350, cost: 1.6, online: true },
    ],
    tasks: [
      { id: "t-api", title: "API pembayaran", type: "backend", complexity: 8, priority: 5, dependsOn: "" },
      { id: "t-ui", title: "Halaman checkout", type: "frontend", complexity: 6, priority: 5, dependsOn: "t-api" },
      { id: "t-test", title: "Test integrasi", type: "test", complexity: 5, priority: 4, dependsOn: "t-api" },
      { id: "t-ref", title: "Rapikan modul auth", type: "refactor", complexity: 7, priority: 3, dependsOn: "" },
      { id: "t-doc", title: "Dokumentasi rilis", type: "docs", complexity: 3, priority: 2, dependsOn: "t-ui" },
      { id: "t-bug", title: "Perbaiki race di antrean", type: "debug", complexity: 6, priority: 4, dependsOn: "" },
    ],
  },
  migrasi: {
    strategy: "kualitas", failureRate: 10, seed: 21,
    bots: [
      { id: "b-alpha", name: "Alpha", tier: "kuat", speed: 1, quota: 700, cost: 2.4, online: true },
      { id: "b-beta", name: "Beta", tier: "kuat", speed: 0.95, quota: 500, cost: 2.2, online: true },
      { id: "b-gamma", name: "Gamma", tier: "seimbang", speed: 1.2, quota: 450, cost: 1.6, online: true },
      { id: "b-delta", name: "Delta", tier: "cepat", speed: 1.6, quota: 300, cost: 1, online: true },
    ],
    tasks: [
      { id: "t-skema", title: "Skema basis data baru", type: "backend", complexity: 9, priority: 5, dependsOn: "" },
      { id: "t-etl", title: "Pipeline migrasi data", type: "backend", complexity: 9, priority: 5, dependsOn: "t-skema" },
      { id: "t-api2", title: "Sesuaikan endpoint", type: "backend", complexity: 7, priority: 4, dependsOn: "t-skema" },
      { id: "t-ui2", title: "Perbarui dashboard", type: "frontend", complexity: 5, priority: 3, dependsOn: "t-api2" },
      { id: "t-load", title: "Load test migrasi", type: "test", complexity: 6, priority: 4, dependsOn: "t-etl" },
      { id: "t-rollback", title: "Rencana rollback", type: "docs", complexity: 4, priority: 3, dependsOn: "" },
      { id: "t-clean", title: "Hapus kode lama", type: "refactor", complexity: 6, priority: 2, dependsOn: "t-load" },
    ],
  },
  bugfix: {
    strategy: "tercepat", failureRate: 30, seed: 3,
    bots: [
      { id: "b-alpha", name: "Alpha", tier: "kuat", speed: 1.05, quota: 260, cost: 2.4, online: true },
      { id: "b-beta", name: "Beta", tier: "cepat", speed: 1.7, quota: 180, cost: 1, online: true },
      { id: "b-gamma", name: "Gamma", tier: "seimbang", speed: 1.2, quota: 150, cost: 1.6, online: false },
    ],
    tasks: [
      { id: "t-crash", title: "Crash saat login", type: "debug", complexity: 7, priority: 5, dependsOn: "" },
      { id: "t-500", title: "Error 500 di laporan", type: "debug", complexity: 5, priority: 5, dependsOn: "" },
      { id: "t-css", title: "Layout pecah di ponsel", type: "frontend", complexity: 3, priority: 4, dependsOn: "" },
      { id: "t-reg", title: "Test regresi", type: "test", complexity: 4, priority: 3, dependsOn: "t-crash" },
      { id: "t-note", title: "Catatan rilis patch", type: "docs", complexity: 2, priority: 2, dependsOn: "t-reg" },
    ],
  },
};

let state = structuredClone(PRESETS.sprint);
let lastResult = null;
let wasmReady = false;

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n, d = 0) => Number(n).toLocaleString("id-ID",
  { minimumFractionDigits: d, maximumFractionDigits: d });

