"use strict";
HL.exportMarkdown = function () {
  const r = HL.state.result;
  if (!r) return;
  const s = r.summary, c = r.config;
  const lines = [
    "# Laporan HarnessLab", "",
    `Preset: **${c.preset}** · Seed: ${c.seed} · Trial: ${s.trials}`, "",
    "## Ringkasan", "",
    `- Skor: **${s.score}/100 (grade ${s.grade})**`,
    `- Pass rate: ${s.pass_rate}%`,
    `- Biaya rata-rata: ${s.avg_cost_k} ribu token/tugas`,
    `- Latensi rata-rata: ${s.avg_minutes} menit/tugas`,
    `- Risiko keamanan: ${s.security_risk}%`, "",
    "## Konfigurasi", "",
    "```json", JSON.stringify(c, null, 2), "```", "",
    "## Pass rate per kategori", "",
    ...r.categories.map(x => `- ${x.category}: ${x.pass_rate}%`),
    "", "## Mode kegagalan", "",
    ...r.failures.map(x => `- ${x.label}: ${x.count} (${x.share}%)`),
    "", "## Rekomendasi", "",
    ...r.recommendations.map((x, i) => `${i + 1}. **${x.title}** — ${x.detail} ${x.impact}`),
    "", "_Estimasi simulasi untuk membandingkan konfigurasi; validasi pada tugas nyata sebelum diterapkan._",
  ];
  HL.download("harnesslab-laporan.md", lines.join("\n"), "text/markdown");
};
HL.exportJson = function () {
  if (!HL.state.result) return;
  HL.download("harnesslab-hasil.json",
    JSON.stringify(HL.state.result, null, 2), "application/json");
};
