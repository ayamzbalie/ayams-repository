"use strict";
HL.renderResult = function (result) {
  const s = result.summary, f = HL.fmt;
  document.getElementById("resultMeta").textContent =
    `${result.config.preset} · seed ${result.config.seed} · ${s.trials} trial`;
  const kpis = [
    ["Skor harness", `${f.num(s.score)} <small>/ 100</small>`, `Grade ${s.grade}`, "grade"],
    ["Pass rate", f.pct(s.pass_rate), "Tugas selesai dan lolos verifikasi", ""],
    ["Risiko keamanan", f.pct(s.security_risk), "Semakin kecil semakin baik", ""],
    ["Biaya rata-rata", `${f.num(s.avg_cost_k)} rb`, "Token per tugas termasuk retry", ""],
    ["Latensi rata-rata", `${f.num(s.avg_minutes)} mnt`, "Termasuk waktu review manusia", ""],
    ["Efisiensi biaya", f.pct(s.cost_efficiency), `Kecepatan ${f.pct(s.speed)}`, ""],
  ];
  document.getElementById("kpis").innerHTML = kpis.map(([label,value,note,cls]) =>
    `<div class="kpi ${cls}"><small>${label}</small><b>${value}</b><span>${note}</span></div>`).join("");
  HL.drawBars("categoryChart",
    result.categories.map(c => ({label:c.category, value:c.pass_rate})), "value", "#2dd4bf");
  HL.drawBars("failureChart",
    result.failures.map(x => ({label:x.label, value:x.share})), "value", "#f97066");
  document.getElementById("failureList").innerHTML = result.failures.map(x =>
    `<li><b>${f.esc(x.label)}</b> — ${x.count} kegagalan (${f.pct(x.share)} dari semua kegagalan)</li>`).join("")
    || "<li>Tidak ada kegagalan pada simulasi ini.</li>";
  document.getElementById("recommendations").innerHTML = result.recommendations.map(r =>
    `<li><b>${f.esc(r.title)}</b><p>${f.esc(r.detail)}</p><p class="impact">${f.esc(r.impact)}</p></li>`).join("");
  HL.renderTasks(result.tasks);
};
HL.renderTasks = function (tasks) {
  const f = HL.fmt;
  document.getElementById("taskTable").innerHTML = `
    <thead><tr><th>Tugas</th><th>Kategori</th><th>Pass rate</th><th>Token</th><th>Menit</th><th>Risiko</th></tr></thead>
    <tbody>${tasks.slice(0, 10).map(t => `<tr>
      <td>${f.esc(t.title)}</td><td>${f.esc(t.category)}</td><td>${f.pct(t.pass_rate)}</td>
      <td>${f.num(t.avg_cost_k)} rb</td><td>${f.num(t.avg_minutes)}</td><td>${f.pct(t.risk)}</td>
    </tr>`).join("")}</tbody>`;
};
HL.renderPlaceholder = function () {
  document.getElementById("kpis").innerHTML =
    `<div class="kpi"><small>Status</small><b>—</b><span>Mesin Python sedang dimuat, hasil pertama tampil otomatis.</span></div>`;
  document.getElementById("recommendations").innerHTML =
    "<li><b>Menunggu simulasi pertama</b><p>Rekomendasi muncul setelah mesin selesai menghitung.</p></li>";
};
