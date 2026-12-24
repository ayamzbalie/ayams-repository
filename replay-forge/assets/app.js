/*
"use strict";
/* Antarmuka ReplayForge. Seluruh simulasi, pencarian seed, invariant,
   dan shrinking dihitung inti C (replay.wasm); berkas ini hanya
   meneruskan masukan dan menggambar hasilnya. */
const $ = (id) => document.getElementById(id);
const ACTOR_COLORS = ["#2dd4bf", "#ffc93c", "#fb7185", "#93c5fd", "#c4b5fd", "#86efac"];
const SCENARIOS = [
  {
    name: "Transfer saldo",
    ops: ["baca saldo A", "baca saldo B", "tulis A = bacaan − 30", "tulis B = bacaan + 30"],
    fields: [
      { label: "Saldo A", max: 160, unit: "" },
      { label: "Saldo B", max: 220, unit: "" },
      { label: "Total wajib", max: 220, unit: "" },
    ],
    verdict: (x, y, z) => x + y === z
      ? `Invariant utuh: total saldo ${x + y}.`
      : `Invariant dilanggar: total saldo ${x + y}, seharusnya ${z}. Selisih ${Math.abs(x + y - z)} hilang atau tercipta dari race.`,
  },
  {
    name: "Stok inventori",
    ops: ["baca stok", "cek stok > 0", "tulis stok = bacaan − 1", "catat terjual +1"],
    fields: [
      { label: "Stok tersisa", max: 6, unit: "" },
      { label: "Terjual", max: 7, unit: "" },
      { label: "Stok awal", max: 6, unit: "" },
    ],
    verdict: (x, y, z) => y <= z && x + y === z
      ? `Invariant utuh: terjual ${y} dari stok ${z}.`
      : `Invariant dilanggar: terjual ${y} padahal stok awal ${z}, sisa tercatat ${x}.`,
  },
  {
    name: "Counter bersama",
    ops: ["baca counter", "tambah 1 di register", "tulis counter", "tandai selesai"],
    fields: [
      { label: "Nilai counter", max: 7, unit: "" },
      { label: "Aktor selesai", max: 7, unit: "" },
      { label: "Target akhir", max: 7, unit: "" },
    ],
    verdict: (x, y, z) => x === z
      ? `Invariant utuh: counter mencapai ${z}.`
      : `Invariant dilanggar: ${z} aktor menaikkan counter, hasil akhir hanya ${x}. Kenaikan hilang tertimpa.`,
  },
];

let core = null;          // ekspor WebAssembly
let scenario = 0;
let actors = 3;
let trace = [];           // [{actor, op, value, x, y, z}]
let keySteps = 0;         // langkah pilihan eksplisit (sisanya penuntasan)
let cursor = 0;           // posisi scrubber: 0 = sebelum langkah pertama
let playTimer = null;
let currentSeed = null;
let shrunk = false;

async function loadCore() {
  const response = await fetch("replay.wasm");
  if (!response.ok) throw new Error("replay.wasm tidak termuat");
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer(), {});
  return instance.exports;
}
function fmt(n) { return n.toLocaleString("id-ID"); }
/*function readControls() {
  actors = Number($("actors").value);
  $("actors-out").textContent = String(actors);
  return {
    seed: Math.max(0, Math.floor(Number($("seed").value) || 0)),
    runs: Number($("runs").value),
  };
}
document.querySelectorAll(".scenario").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".scenario").forEach((b) => {
      b.classList.toggle("is-active", b === btn);
      b.setAttribute("aria-checked", b === btn ? "true" : "false");
    });
    scenario = Number(btn.dataset.scenario);
    runSearch();
  });
});
$("actors").addEventListener("input", readControls);
$("search").addEventListener("click", runSearch);
/*