"use strict";
window.HL = window.HL || {};
HL.fmt = {
  pct: v => `${Number(v).toFixed(1).replace(".", ",")}%`,
  num: (v, d = 1) => Number(v).toFixed(d).replace(".", ","),
  esc: s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])),
};
HL.download = function (name, text, type) {
  const url = URL.createObjectURL(new Blob([text], {type}));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 800);
};
