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

