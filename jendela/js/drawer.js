/* Isi laci pemeriksaan: DOM, tabel kotak, teks/tautan, aksesibilitas. */
window.JendelaDrawer = (() => {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function labelOf(n) {
    if (n.tag === "#text") return '"' + n.text.slice(0, 44) + (n.text.length > 44 ? "…" : "") + '"';
    let s = n.tag;
    if (n.elId) s += "#" + n.elId;
    if (n.cls) s += "." + n.cls.trim().split(/\s+/).join(".");
    return s;
  }

  function renderDom(el, report, selected, onSelect) {
    el.innerHTML = "";
    for (const n of report.nodes) {
      if (n.tag === "#root") continue;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dom-node" + (n.display === 2 ? " hidden-node" : "") +
        (n.id === selected ? " selected" : "");
      btn.style.paddingLeft = 8 + (n.depth - 1) * 18 + "px";
      btn.dataset.nodeId = n.id;
      if (n.tag === "#text") {
        btn.innerHTML = `<span class="txt">${esc(labelOf(n))}</span>`;
      } else {
        let attrs = "";
        if (n.elId) attrs += ` <span class="attr">id="${esc(n.elId)}"</span>`;
        if (n.cls) attrs += ` <span class="attr">class="${esc(n.cls)}"</span>`;
        if (n.href) attrs += ` <span class="attr">href="${esc(n.href)}"</span>`;
        btn.innerHTML = `<span class="tag">&lt;${esc(n.tag)}&gt;</span>${attrs}` +
          (n.display !== 2 && n.w > 0 ? `<span class="dims">${n.w}×${n.h} @ ${n.x},${n.y}</span>` : "");
      }
      btn.addEventListener("click", () => onSelect(n.id, true));
      el.appendChild(btn);
      if (n.id === selected) {
        requestAnimationFrame(() => btn.scrollIntoView({ block: "nearest" }));
      }
    }
  }

  function renderBoxes(tbody, report, selected, onSelect) {
    const rows = report.nodes
      .filter((n) => n.display !== 2 && n.tag !== "#root" && n.tag !== "#text" && n.w > 0 && n.h > 0)
      .sort((a, b) => b.w * b.h - a.w * a.h)
      .slice(0, 40);
    tbody.innerHTML = "";
    for (const n of rows) {
      const tr = document.createElement("tr");
      if (n.id === selected) tr.className = "selected";
      tr.innerHTML = `<td>${esc(labelOf(n))}</td><td>${n.x}</td><td>${n.y}</td>` +
        `<td>${n.w}</td><td>${n.h}</td><td>${(n.w * n.h).toLocaleString("id-ID")}</td>`;
      tr.addEventListener("click", () => onSelect(n.id, true));
      tbody.appendChild(tr);
    }
  }

  function readableText(report) {
    const blocks = new Set(["p","h1","h2","h3","h4","h5","h6","li","blockquote","td","th","button","label"]);
    const lines = [];
    let current = "";
    const flush = () => { if (current.trim()) lines.push(current.trim()); current = ""; };
    for (const n of report.nodes) {
      if (n.display === 2) continue;
      if (n.tag === "#text") current += (current ? " " : "") + n.text;
      else if (blocks.has(n.tag)) flush();
    }
    flush();
    return lines.join("\n\n");
  }

  function renderText(report) {
    document.getElementById("readableText").textContent =
      readableText(report) || "(tidak ada teks terbaca)";
    const ul = document.getElementById("linkList");
    ul.innerHTML = "";
    let any = false;
    for (const n of report.nodes) {
      if (n.tag === "a" && n.href) {
        any = true;
        const li = document.createElement("li");
        li.innerHTML = `<span class="kind">tautan</span>${esc(n.href)}`;
        ul.appendChild(li);
      }
      if (n.tag === "img") {
        any = true;
        const li = document.createElement("li");
        li.innerHTML = `<span class="kind">gambar</span>${esc(n.src || "(tanpa src)")}` +
          (n.alt ? ` — alt: ${esc(n.alt)}` : " — tanpa alt");
        ul.appendChild(li);
      }
    }
    if (!any) ul.innerHTML = "<li>Tidak ada tautan atau gambar.</li>";
  }

  function renderA11y(report, onSelect) {
    const ul = document.getElementById("warningList");
    ul.innerHTML = "";
    if (report.warnings.length === 0) {
      ul.innerHTML = `<li class="ok">Tidak ada temuan dasar. Judul, heading, alt gambar, dan href tautan beres.</li>`;
    } else {
      for (const w of report.warnings) {
        const li = document.createElement("li");
        li.textContent = w;
        ul.appendChild(li);
      }
    }
    const tree = document.getElementById("a11yTree");
    tree.innerHTML = "";
    for (const n of report.nodes) {
      if (n.display === 2 || n.tag === "#root" || n.tag === "#text") continue;
      if (n.role === "generic" && !n.elId) continue;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dom-node";
      btn.style.paddingLeft = 8 + Math.max(n.depth - 1, 0) * 14 + "px";
      btn.innerHTML = `<span class="tag">${esc(n.role)}</span> <span class="txt">${esc(labelOf(n))}</span>`;
      btn.addEventListener("click", () => onSelect(n.id, true));
      tree.appendChild(btn);
    }
    if (!tree.children.length) tree.textContent = "Tidak ada peran semantik yang terdeteksi.";
  }

  return { renderDom, renderBoxes, renderText, renderA11y, readableText, labelOf, esc };
})();
