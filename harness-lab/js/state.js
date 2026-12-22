"use strict";
HL.SLIDERS = [
  ["instruction","Kualitas instruksi","Kejelasan tujuan, batasan, dan kriteria selesai."],
  ["hooks","Hooks dan checks","Lint, type-check, dan test otomatis sebelum selesai."],
  ["sandbox","Kekuatan sandbox","Pembatasan filesystem, jaringan, dan perintah."],
  ["memory","Memori proyek","Konteks arsitektur dan keputusan yang selalu dimuat."],
  ["tools","Perkakas dan MCP","Pencarian kode, runner test, log CI, dan tool eksternal."],
  ["review","Review manusia","Persetujuan manusia sebelum perubahan diterima."],
];
HL.TOGGLES = [
  ["network_access","Izinkan akses jaringan"],
  ["auto_approve_tools","Setujui perkakas otomatis"],
  ["verbose_tracing","Tracing verbose untuk debugging"],
];
HL.DEFAULT_CONFIG = {
  preset:"Seimbang", instruction:70, hooks:60, sandbox:70, memory:55,
  tools:60, review:40, token_budget_k:160, retry:2, seed:42, trials:900,
  network_access:false, auto_approve_tools:false, verbose_tracing:true,
};
HL.PRESETS = {
  Minimal:{instruction:35,hooks:15,sandbox:30,memory:20,tools:35,review:5,token_budget_k:70,retry:0,network_access:true,auto_approve_tools:true,verbose_tracing:false},
  Seimbang:{instruction:70,hooks:60,sandbox:70,memory:55,tools:60,review:40,token_budget_k:160,retry:2,network_access:false,auto_approve_tools:false,verbose_tracing:true},
  Ketat:{instruction:88,hooks:92,sandbox:95,memory:75,tools:70,review:85,token_budget_k:260,retry:3,network_access:false,auto_approve_tools:false,verbose_tracing:true},
  Cepat:{instruction:58,hooks:35,sandbox:55,memory:40,tools:82,review:12,token_budget_k:110,retry:1,network_access:false,auto_approve_tools:true,verbose_tracing:false},
};
HL.PRESET_NOTES = {
  Minimal:"Gesekan paling kecil, cocok prototipe sekali pakai.",
  Seimbang:"Titik awal sehat untuk tim produk harian.",
  Ketat:"Kontrol maksimum untuk kode sensitif dan teregulasi.",
  Cepat:"Latensi rendah dengan perkakas kaya dan review ringan.",
};
HL.state = {config:{...HL.DEFAULT_CONFIG}, result:null, engineReady:false};
HL.sanitizeConfig = function (raw) {
  const cfg = {...HL.DEFAULT_CONFIG, ...(raw || {})};
  for (const [key] of HL.SLIDERS) cfg[key] = Math.min(100, Math.max(0, Number(cfg[key]) || 0));
  cfg.token_budget_k = Math.min(400, Math.max(20, Number(cfg.token_budget_k) || 160));
  cfg.retry = Math.min(5, Math.max(0, Math.round(Number(cfg.retry) || 0)));
  cfg.seed = Math.abs(Math.round(Number(cfg.seed) || 42));
  cfg.trials = [360,900,1800,3600].includes(Number(cfg.trials)) ? Number(cfg.trials) : 900;
  for (const [key] of HL.TOGGLES) cfg[key] = Boolean(cfg[key]);
  cfg.preset = String(cfg.preset || "Kustom").slice(0, 40);
  return cfg;
};
