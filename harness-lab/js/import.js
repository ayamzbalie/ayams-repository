"use strict";
HL.importConfigFile = async function (file) {
  const text = await file.text();
  const data = JSON.parse(text);
  const raw = data.config || data;
  HL.state.config = HL.sanitizeConfig(raw);
  HL.syncControls(); HL.renderPresets();
  return HL.state.config;
};
