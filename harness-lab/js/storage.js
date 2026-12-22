"use strict";
HL.storage = {
  KEY: "harnesslab-config-v1",
  save(config) {
    try { localStorage.setItem(this.KEY, JSON.stringify(config)); return true; }
    catch { return false; }
  },
  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      return raw ? HL.sanitizeConfig(JSON.parse(raw)) : null;
    } catch { return null; }
  },
};
