(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const presets = window.ContractPresets;
  const history = [];
  let lastResult = null, sessionRuns = 0, activePreset = null;

  function loadPreset(p) {
    activePreset = p.id;
    $("fnBody").value = p.fnBody;
    $("requires").value = p.requires;
    $("ensures").value = p.ensures;
    $("generator").value = p.generator;
    $("presetNote").textContent = p.note;
    document.querySelectorAll(".chip").forEach((c) =>
      c.classList.toggle("active", c.dataset.id === p.id));
  }

  presets.forEach((p) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.dataset.id = p.id;
    b.textContent = p.name; b.setAttribute("role", "option");
    b.addEventListener("click", () => loadPreset(p));
    $("presetList").appendChild(b);
  });

  function spec() {
    return {
      fnBody: $("fnBody").value, requires: $("requires").value,
      ensures: $("ensures").value, generator: $("generator").value,
