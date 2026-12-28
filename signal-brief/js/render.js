"use strict";
window.SB = window.SB || {};

SB.esc = function (value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
};

SB.fmtHours = function (hours) {
  if (hours < 1) return "baru saja";
  if (hours < 24) return Math.round(hours) + " jam lalu";
  return Math.round(hours / 24) + " hari lalu";
};

SB.renderSummary = function (stats) {
  document.getElementById("statItems").textContent = stats.items;
  document.getElementById("statClusters").textContent = stats.clusters;
  document.getElementById("statDup").textContent = stats.duplicates;
  var cards = [
    [stats.items, "item masuk", ""],
    [stats.sources, "sumber berbeda", ""],
    [stats.clusters, "topik hasil klaster", "accent"],
    [stats.duplicates, "duplikat dekat disisihkan", "warn"],
    [stats.minutesBefore + " → " + stats.minutesAfter, "menit baca sebelum → sesudah", "accent"]
  ];
  document.getElementById("summaryCards").innerHTML = cards.map(function (c) {
    return '<div class="summary-card ' + c[2] + '"><b>' + SB.esc(c[0]) +
      "</b><span>" + SB.esc(c[1]) + "</span></div>";
  }).join("");
};

SB.clusterMatches = function (cl, query, category) {
  if (category && cl.category !== category) return false;
  if (!query) return true;
  var hay = (cl.representative.title + " " + cl.representative.summary + " " +
    cl.terms.join(" ") + " " + cl.sources.join(" ")).toLowerCase();
  return hay.indexOf(query.toLowerCase()) !== -1;
};

SB.renderClusters = function (clusters, query, category) {
  var shown = clusters.filter(function (cl) {
    return SB.clusterMatches(cl, query, category);
  });
  document.getElementById("emptyState").hidden = shown.length > 0;
  document.getElementById("clusters").innerHTML = shown.map(function (cl) {
    var head = cl.representative;
    var title = head.url
      ? '<a href="' + SB.esc(head.url) + '" target="_blank" rel="noopener noreferrer">' + SB.esc(head.title) + "</a>"
      : SB.esc(head.title);
    var members = cl.members.map(function (m) {
      return "<li><span>" + SB.esc(m.title) + '</span><span class="src">' +
        SB.esc(m.source) + " · " + SB.fmtHours(m.hoursAgo) + " · skor " +
        Math.round(m.score) + "</span></li>";
    }).join("");
    var terms = cl.terms.map(function (t) {
      return "<code>" + SB.esc(t) + "</code>";
    }).join("");
    return '<article class="cluster">' +
      '<div class="cluster-head"><span class="rank" aria-label="Peringkat ' + cl.rank + '">' + cl.rank + "</span>" +
      "<div><h3>" + title + "</h3>" +
      '<div class="meta"><span class="tag cat">' + SB.esc(cl.category) + "</span>" +
      '<span class="tag score">skor klaster ' + Math.round(cl.score) + "</span>" +
      '<span class="tag">' + cl.members.length + " liputan</span>" +
      '<span class="tag">' + SB.esc(cl.sources.join(", ")) + "</span></div></div></div>" +
      (head.summary ? "<p>" + SB.esc(head.summary) + "</p>" : "") +
      '<div class="terms" aria-label="Istilah kunci">' + terms + "</div>" +
      '<div class="scorebar" aria-hidden="true"><i style="width:' +
        Math.max(4, Math.min(100, cl.score)) + '%"></i></div>' +
      '<ul class="members">' + members + "</ul></article>";
  }).join("");
  return shown.length;
};
