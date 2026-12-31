// Menggambar graf dependensi sebagai diagram jalur: modul yang tidak
// bergantung pada siapa pun di kiri, pemanggilnya makin ke kanan.
(function () {
  var NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs) {
    var node = document.createElementNS(NS, tag);
    for (var k in attrs) node.setAttribute(k, attrs[k]);
    return node;
  }

  // Lapisan tiap modul = jalur terpanjang dari modul tanpa dependensi.
  function layers(modules) {
    var depth = {};
    var byName = {};
    modules.forEach(function (m) { byName[m.name] = m; });
    function depthOf(name, seen) {
      if (depth[name] !== undefined) return depth[name];
      if (seen[name]) return 0;
      seen[name] = true;
      var deps = (byName[name] && byName[name].dependsOn) || [];
      var d = deps.length ? 1 + Math.max.apply(null, deps.map(function (x) { return depthOf(x, seen); })) : 0;
      depth[name] = d;
      return d;
    }
    modules.forEach(function (m) { depthOf(m.name, {}); });
    return depth;
  }

  function lampColor(m) {
    if (m.diagnostics && m.diagnostics.length) return "#b3372a";
    return m.rechecked ? "#c98a12" : "#3e7a4e";
  }

  window.RambatGraph = {
    draw: function (svg, report) {
      var modules = report.modules || [];
      var depth = layers(modules);
      var cols = {};
      modules.forEach(function (m) {
        var d = depth[m.name];
        cols[d] = cols[d] || [];
        cols[d].push(m);
      });
      var colCount = Object.keys(cols).length || 1;
      var rowCount = Math.max.apply(null, Object.keys(cols).map(function (k) { return cols[k].length; }).concat([1]));
      var colW = 210, rowH = 104, padX = 26, padY = 30;
      var width = padX * 2 + colCount * colW - 40;
      var height = padY * 2 + rowCount * rowH - 30;
      svg.setAttribute("viewBox", "0 0 " + width + " " + height);
      svg.setAttribute("aria-label",
        "Graf dependensi: " + modules.map(function (m) {
          return m.name + (m.rechecked ? " dicek ulang" : " dari cache");
        }).join(", "));
      while (svg.firstChild) svg.removeChild(svg.firstChild);

      var pos = {};
      Object.keys(cols).forEach(function (d) {
        var list = cols[d];
        var offset = (rowCount - list.length) * rowH / 2;
        list.forEach(function (m, i) {
          pos[m.name] = { x: padX + Number(d) * colW, y: padY + offset + i * rowH };
        });
      });

      var hot = {};
      modules.forEach(function (m) { if (m.rechecked) hot[m.name] = true; });
      (report.edges || []).forEach(function (e) {
        var a = pos[e.to], b = pos[e.from];
        if (!a || !b) return;
        var x1 = a.x + 158, y1 = a.y + 30, x2 = b.x, y2 = b.y + 30;
        var mid = Math.max(24, (x2 - x1) / 2);
        var path = el("path", {
          d: "M" + x1 + " " + y1 + " C" + (x1 + mid) + " " + y1 + "," + (x2 - mid) + " " + y2 + "," + x2 + " " + y2,
          "class": "edge" + (hot[e.from] && hot[e.to] ? " hot" : "")
        });
        var title = el("title", {});
        title.textContent = e.from + " memanggil " + e.via + " dari " + e.to;
        path.appendChild(title);
        svg.appendChild(path);
        svg.appendChild(el("circle", { cx: x2, cy: y2, r: 4, fill: "#9b8a5f" }));
      });

      var waveIndex = {};
      (report.wave || []).forEach(function (name, i) { waveIndex[name] = i; });
      modules.forEach(function (m) {
        var p = pos[m.name];
        var g = el("g", { "class": "station" + (m.rechecked ? " wave" : "") });
        g.appendChild(el("rect", { x: p.x, y: p.y, width: 158, height: 60, rx: 5, "class": "station-plate" }));
        var lamp = el("circle", {
          cx: p.x + 24, cy: p.y + 30, r: 9,
          fill: lampColor(m), "class": "station-lamp"
        });
        if (m.rechecked && waveIndex[m.name] !== undefined) {
          lamp.style.animationDelay = (waveIndex[m.name] * 0.22) + "s";
        }
        g.appendChild(lamp);
        var name = el("text", { x: p.x + 44, y: p.y + 27, "class": "station-name" });
        name.textContent = m.name;
        g.appendChild(name);
        var fns = el("text", { x: p.x + 44, y: p.y + 47, "class": "station-fns" });
        var label = (m.functions || []).join(" · ");
        fns.textContent = label.length > 15 ? label.slice(0, 14) + "…" : label;
        g.appendChild(fns);
        svg.appendChild(g);
      });
    }
  };
})();
