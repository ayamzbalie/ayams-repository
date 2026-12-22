"use strict";
HL.renderComparison = function (rows) {
  const f = HL.fmt;
  document.getElementById("compareTable").innerHTML = `
    <thead><tr><th>Preset</th><th>Skor</th><th>Grade</th><th>Pass rate</th><th>Token/tugas</th><th>Menit</th><th>Risiko</th></tr></thead>
    <tbody>${rows.map((r, i) => `<tr class="${i === 0 ? "best" : ""}">
      <td>${f.esc(r.preset)}</td><td>${f.num(r.score)}</td><td>${f.esc(r.grade)}</td>
      <td>${f.pct(r.pass_rate)}</td><td>${f.num(r.avg_cost_k)} rb</td>
      <td>${f.num(r.avg_minutes)}</td><td>${f.pct(r.security_risk)}</td>
    </tr>`).join("")}</tbody>`;
};
