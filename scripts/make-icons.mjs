import { createRequire } from "node:module";
import fs from "node:fs";

const { PNG } = createRequire(import.meta.url)("pngjs");

function setPixel(png, x, y, color) {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const index = (png.width * y + x) << 2;
  png.data[index] = color[0];
  png.data[index + 1] = color[1];
  png.data[index + 2] = color[2];
  png.data[index + 3] = color[3];
}

function fill(png, color) {
  for (let y = 0; y < png.height; y += 1) {
    for (let x = 0; x < png.width; x += 1) setPixel(png, x, y, color);
  }
}

function fillRect(png, x, y, w, h, color) {
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1) setPixel(png, x + i, y + j, color);
  }
}

function strokeRect(png, x, y, w, h, thickness, color) {
  for (let i = 0; i < w; i += 1) {
    for (let t = 0; t < thickness; t += 1) {
      setPixel(png, x + i, y + t, color);
      setPixel(png, x + i, y + h - 1 - t, color);
    }
  }
  for (let j = 0; j < h; j += 1) {
    for (let t = 0; t < thickness; t += 1) {
      setPixel(png, x + t, y + j, color);
      setPixel(png, x + w - 1 - t, y + j, color);
    }
  }
}

function corner(png, x, y, size, thickness, color, right, bottom) {
  const dx = right ? -1 : 1;
  const dy = bottom ? -1 : 1;
  for (let i = 0; i < size; i += 1) {
    for (let t = 0; t < thickness; t += 1) {
      setPixel(png, x + dx * i, y + dy * t, color);
      setPixel(png, x + dx * t, y + dy * i, color);
    }
  }
}

function render(size, maskable) {
  const png = new PNG({ width: size, height: size });
  const bg = [4, 12, 24, 255];
  const panel = [8, 28, 52, 255];
  const cyan = [138, 232, 255, 255];
  const dim = [46, 120, 160, 255];
  const white = [236, 249, 255, 255];
  fill(png, bg);
  const margin = Math.round(size * (maskable ? 0.2 : 0.09));
  const x = margin;
  const y = margin;
  const w = size - margin * 2;
  const h = size - margin * 2;
  const thickness = Math.max(2, Math.round(size * 0.018));
  fillRect(png, x, y, w, h, panel);
  strokeRect(png, x, y, w, h, thickness, cyan);
  const arm = Math.round(size * 0.08);
  const bold = Math.max(thickness + 1, Math.round(size * 0.03));
  corner(png, x, y, arm, bold, cyan, false, false);
  corner(png, x + w - 1, y, arm, bold, cyan, true, false);
  corner(png, x, y + h - 1, arm, bold, cyan, false, true);
  corner(png, x + w - 1, y + h - 1, arm, bold, cyan, true, true);
  const header = y + Math.round(h * 0.22);
  fillRect(png, x + thickness, header, w - thickness * 2, Math.max(2, Math.round(size * 0.012)), dim);
  const badge = Math.round(size * 0.14);
  const badgeX = x + w - thickness * 3 - badge;
  const badgeY = y + Math.round(h * 0.05);
  strokeRect(png, badgeX, badgeY, badge, badge, Math.max(1, thickness - 1), cyan);
  for (let i = 0; i < 3; i += 1) {
    const barY = header + Math.round(h * 0.14) + i * Math.round(h * 0.15);
    const barW = Math.round(w * (0.62 - i * 0.08));
    fillRect(png, x + Math.round(w * 0.1), barY, barW, Math.max(3, Math.round(size * 0.02)), i === 0 ? white : dim);
  }
  const barY = y + h - Math.round(h * 0.16);
  const barH = Math.max(4, Math.round(size * 0.03));
  fillRect(png, x + Math.round(w * 0.1), barY, Math.round(w * 0.8), barH, [16, 48, 78, 255]);
  fillRect(png, x + Math.round(w * 0.1), barY, Math.round(w * 0.48), barH, cyan);
  return PNG.sync.write(png);
}

fs.mkdirSync("public", { recursive: true });
fs.writeFileSync("public/icon-192.png", render(192, false));
fs.writeFileSync("public/icon-512.png", render(512, false));
fs.writeFileSync("public/icon-maskable-512.png", render(512, true));
fs.writeFileSync("public/apple-touch-icon.png", render(180, true));
console.log("icons ok");
