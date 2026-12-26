"use strict";

// Ekspor laporan dan riwayat lokal. Isi konten yang dipindai tidak disimpan
// ke riwayat; hanya nama, waktu, skor, putusan, dan jumlah temuan.

function namaBerkasLaporan(ekstensi) {
  const dasar = (state.nama || "pindaian")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "pindaian";
  return "skillsentry-" + dasar + "." + ekstensi;
}

function unduhTeks(nama, teks, tipe) {
  const url = URL.createObjectURL(new Blob([teks], { type: tipe }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function laporanJson() {
  return JSON.stringify({
    alat: "SkillSentry",
    versi: "1.0.0",
    nama: state.nama,
    waktu: state.waktu ? state.waktu.toISOString() : null,
    skorRisiko: state.hasil.score,
    putusan: state.hasil.verdict,
    statistik: state.hasil.stats,
    izin: state.hasil.permissions,
    temuan: state.hasil.findings,
  }, null, 2);
}

function laporanMarkdown() {
  const h = state.hasil;
  const baris = [
    "# Laporan SkillSentry — " + state.nama,
    "",
    "- Waktu: " + (state.waktu ? state.waktu.toLocaleString("id-ID") : "-"),
    "- Skor risiko: **" + h.score + "/100**",
    "- Putusan: **" + h.verdict + "**",
    "- Temuan: " + h.findings.length,
    "- Baris diperiksa: " + h.stats.lines,
    "- URL terdeteksi: " + h.stats.urls,
    "- Domain: " + (h.stats.domains.join(", ") || "tidak ada"),
    "",
    "## Cakupan izin terdeteksi",
    "",
    h.permissions.length ? h.permissions.map((p) => "- " + p).join("\n") : "Tidak ada cakupan izin khusus yang terdeteksi.",
    "",
    "## Temuan",
    "",
  ];
  if (!h.findings.length) {
    baris.push("Tidak ada temuan.");
  } else {
    h.findings.forEach((f, i) => {
      baris.push(
        "### " + (i + 1) + ". [" + f.severity + "] Baris " + f.line + " — " + f.categoryLabel + " (" + f.ruleId + ")",
        "",
        "`" + String(f.snippet).replaceAll("`", "'") + "`",
        "",
        f.explanation,
        "",
        "**Saran:** " + f.suggestion,
        "",
      );
    });
  }
  baris.push("---", "Pemindaian statis lokal di browser; bukan pengganti audit keamanan menyeluruh.");
  return baris.join("\n");
}

function ringkasanTeks() {
  const h = state.hasil;
  const perTingkat = { kritis: 0, tinggi: 0, sedang: 0, rendah: 0 };
  h.findings.forEach((f) => { if (f.severity in perTingkat) perTingkat[f.severity] += 1; });
  return [
    "SkillSentry — " + state.nama,
    "Skor risiko " + h.score + "/100, putusan " + h.verdict + ".",
    "Temuan " + h.findings.length + " (kritis " + perTingkat.kritis +
      ", tinggi " + perTingkat.tinggi + ", sedang " + perTingkat.sedang +
      ", rendah " + perTingkat.rendah + ").",
    "Izin terdeteksi: " + (h.permissions.join(", ") || "tidak ada") + ".",
  ].join("\n");
}

async function salinRingkasan() {
  const status = $("status-mesin");
  try {
    await navigator.clipboard.writeText(ringkasanTeks());
    status.textContent = "Ringkasan tersalin ke clipboard.";
    status.className = "status-mesin ready";
  } catch {
    const area = document.createElement("textarea");
    area.value = ringkasanTeks();
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
    status.textContent = "Ringkasan tersalin ke clipboard.";
    status.className = "status-mesin ready";
  }
}

function initEkspor() {
  $("btn-ekspor-md").addEventListener("click", () => {
    if (state.hasil) unduhTeks(namaBerkasLaporan("md"), laporanMarkdown(), "text/markdown;charset=utf-8");
  });
  $("btn-ekspor-json").addEventListener("click", () => {
    if (state.hasil) unduhTeks(namaBerkasLaporan("json"), laporanJson(), "application/json;charset=utf-8");
  });
  $("btn-salin").addEventListener("click", () => { if (state.hasil) salinRingkasan(); });
}

// --- Riwayat lokal (tanpa isi konten) ---
const KUNCI_RIWAYAT = "skillsentry-riwayat-v1";
const MAKS_RIWAYAT = 12;

function bacaRiwayat() {
  try {
    const data = JSON.parse(localStorage.getItem(KUNCI_RIWAYAT) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function simpanRiwayat() {
  if (!state.hasil) return;
  const entri = {
    nama: state.nama,
    waktu: state.waktu ? state.waktu.toISOString() : new Date().toISOString(),
    skor: state.hasil.score,
    putusan: state.hasil.verdict,
    temuan: state.hasil.findings.length,
  };
  const daftar = [entri, ...bacaRiwayat()].slice(0, MAKS_RIWAYAT);
  try { localStorage.setItem(KUNCI_RIWAYAT, JSON.stringify(daftar)); } catch { /* penyimpanan penuh/nonaktif */ }
  renderRiwayat();
}

function renderRiwayat() {
  const box = $("riwayat");
  if (!box) return;
  const daftar = bacaRiwayat();
  if (!daftar.length) {
    box.innerHTML = '<p class="empty">Belum ada riwayat tersimpan di perangkat ini.</p>';
    return;
  }
  box.innerHTML = daftar.map((r, i) => `
    <div class="riwayat-item">
      <span class="skor-mini ${kelasSkor(r.skor)}">${r.skor}</span>
      <span class="riwayat-info">
        <span class="riwayat-nama">${escapeHtml(r.nama)}</span>
        <span class="riwayat-meta">${escapeHtml(r.putusan)} · ${r.temuan} temuan · ${new Date(r.waktu).toLocaleString("id-ID")}</span>
      </span>
      <button type="button" class="btn btn-ghost btn-small" data-hapus-riwayat="${i}">Hapus</button>
    </div>`).join("");
  box.querySelectorAll("[data-hapus-riwayat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sisa = bacaRiwayat();
      sisa.splice(Number(btn.dataset.hapusRiwayat), 1);
      try { localStorage.setItem(KUNCI_RIWAYAT, JSON.stringify(sisa)); } catch { /* abaikan */ }
      renderRiwayat();
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const tombol = $("btn-hapus-riwayat");
  if (tombol) tombol.addEventListener("click", () => {
    try { localStorage.removeItem(KUNCI_RIWAYAT); } catch { /* abaikan */ }
    renderRiwayat();
  });
});
