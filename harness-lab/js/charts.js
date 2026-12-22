"use strict";
HL.drawBars = function (canvasId, rows, valueKey, color) {
  const canvas = document.getElementById(canvasId);
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth || 640;
  const height = Number(canvas.getAttribute("height")) || 240;
  canvas.width = width * dpr; canvas.height = height * dpr;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);
  if (!rows.length) return;
  const labelW = Math.min(150, width * 0.34), right = 52;
  const barH = Math.min(26, (height - 24) / rows.length - 8);
  const gap = (height - 20) / rows.length;
  ctx.font = "12px system-ui, sans-serif";
  rows.forEach((row, i) => {
    const y = 12 + i * gap;
    const value = Math.max(0, Math.min(100, Number(row[valueKey]) || 0));
    ctx.fillStyle = "#9fb0c9"; ctx.textAlign = "right";
    ctx.fillText(row.label, labelW - 10, y + barH * 0.72);
    ctx.fillStyle = "#1c2a47";
    ctx.beginPath(); ctx.roundRect(labelW, y, width - labelW - right, barH, 6); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(labelW, y, (width - labelW - right) * value / 100, barH, 6); ctx.fill();
    ctx.fillStyle = "#eef2f8"; ctx.textAlign = "left";
    ctx.fillText(`${value.toFixed(1).replace(".", ",")}%`, width - right + 8, y + barH * 0.72);
  });
};
