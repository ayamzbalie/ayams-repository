/* Ekspor hasil bedah: JSON mentah, laporan Markdown, tangkapan PNG. */
window.JendelaExport = (() => {
  function download(name, blob) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function slug(title) {
    return (title || "halaman").toLowerCase().replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "").slice(0, 40) || "halaman";
  }

  function markdown(report, html) {
    const s = report.stats;
    const label = window.JendelaDrawer.labelOf;
    const lines = [];
    lines.push("# Laporan bedah: " + (report.title || "(tanpa judul)"));
    lines.push("");
    lines.push(`- Lebar viewport: ${report.viewport}px, tinggi dokumen: ${report.height}px`);
    lines.push(`- Simpul DOM: ${s.nodes} (${s.visible} terlihat), kedalaman ${s.depth}`);
    lines.push(`- Kata terbaca: ${s.words}, tautan: ${s.links}, gambar: ${s.images}, formulir: ${s.forms}`);
    lines.push(`- Aturan CSS dari <style>: ${s.rules}`);
    lines.push("");
    lines.push("## Temuan aksesibilitas");
    lines.push("");
    if (report.warnings.length) for (const w of report.warnings) lines.push("- " + w);
    else lines.push("Tidak ada temuan dasar.");
    lines.push("");
    lines.push("## Elemen terbesar");
    lines.push("");
    lines.push("| Elemen | x | y | lebar | tinggi |");
    lines.push("| --- | ---: | ---: | ---: | ---: |");
    const big = report.nodes
      .filter((n) => n.display !== 2 && n.tag !== "#root" && n.tag !== "#text" && n.w > 0)
      .sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 15);
    for (const n of big) lines.push(`| ${label(n)} | ${n.x} | ${n.y} | ${n.w} | ${n.h} |`);
    lines.push("");
    lines.push("## Tautan");
    lines.push("");
    const links = report.nodes.filter((n) => n.tag === "a" && n.href);
    if (links.length) for (const n of links) lines.push("- " + n.href);
    else lines.push("Tidak ada tautan.");
    lines.push("");
    lines.push("## Teks terbaca");
    lines.push("");
    lines.push(window.JendelaDrawer.readableText(report) || "(kosong)");
    lines.push("");
    lines.push("## Sumber HTML");
    lines.push("");
    lines.push("```html");
    lines.push(html.trim());
    lines.push("```");
    lines.push("");
    return lines.join("\n");
  }

  function bind(state, getReport) {
    const note = document.getElementById("exportNote");
    const say = (msg) => { note.textContent = msg; };
    document.getElementById("exportJsonBtn").addEventListener("click", () => {
      const r = getReport();
      download(slug(r.title) + "-bedah.json",
        new Blob([JSON.stringify(r, null, 2)], { type: "application/json" }));
      say("JSON diunduh: " + r.stats.nodes + " simpul beserta kotaknya.");
    });
    document.getElementById("exportMdBtn").addEventListener("click", () => {
      const r = getReport();
      download(slug(r.title) + "-laporan.md",
        new Blob([markdown(r, state.html)], { type: "text/markdown" }));
      say("Laporan Markdown diunduh.");
    });
    document.getElementById("exportPngBtn").addEventListener("click", () => {
      const r = getReport();
      const off = document.createElement("canvas");
      window.JendelaPaint.draw(off, r, { selected: -1, hover: -1, overlay: state.overlay, matches: null });
      off.toBlob((blob) => {
        download(slug(r.title) + "-tangkapan.png", blob);
        say(`PNG ${r.viewport}×${r.height} diunduh.`);
      }, "image/png");
    });
  }

  return { bind, markdown };
})();
