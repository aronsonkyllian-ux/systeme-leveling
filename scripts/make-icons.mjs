// Génère les icônes de Mes Finances (verre dépoli bleu nuit → violet, barres montantes).
import { createRequire } from "node:module";
import fs from "node:fs";

const { PNG } = createRequire(import.meta.url)("pngjs");

const mix = (a, b, t) => a.map((value, index) => value + (b[index] - value) * t);
const over = (base, color, alpha) => mix(base, color, alpha);

function roundedRect(px, py, x, y, w, h, r) {
  const cx = Math.max(x + r, Math.min(px, x + w - r));
  const cy = Math.max(y + r, Math.min(py, y + h - r));
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= r * r;
}

function shade(u, v, maskable) {
  // Fond : dégradé diagonal + deux halos.
  let color = mix([11, 16, 38], [42, 17, 85], Math.min(1, (u + v) / 2 + 0.1));
  const glow = (gx, gy, radius, tint, strength) => {
    const d = Math.hypot(u - gx, v - gy) / radius;
    if (d < 1) color = over(color, tint, strength * (1 - d) * (1 - d));
  };
  glow(0.15, 0.1, 0.7, [34, 211, 238], 0.55);
  glow(0.95, 0.95, 0.75, [167, 139, 250], 0.6);

  const m = maskable ? 0.2 : 0.12;
  const card = { x: m, y: m, w: 1 - 2 * m, h: 1 - 2 * m, r: 0.16 * (1 - 2 * m) + 0.02 };
  if (roundedRect(u, v, card.x, card.y, card.w, card.h, card.r)) {
    color = over(color, [255, 255, 255], 0.13);
    const inner = roundedRect(u, v, card.x + 0.008, card.y + 0.008, card.w - 0.016, card.h - 0.016, card.r - 0.008);
    if (!inner) color = over(color, [255, 255, 255], 0.35);
    // Trois barres montantes.
    const bars = [
      { h: 0.32, c: [52, 211, 153] },
      { h: 0.5, c: [34, 211, 238] },
      { h: 0.7, c: [167, 139, 250] },
    ];
    const base = card.y + card.h * 0.8;
    const bw = card.w * 0.15;
    const gap = card.w * 0.08;
    const start = card.x + (card.w - (bw * 3 + gap * 2)) / 2;
    bars.forEach((bar, index) => {
      const bx = start + index * (bw + gap);
      const bh = card.h * bar.h * 0.85;
      if (roundedRect(u, v, bx, base - bh, bw, bh, bw * 0.3)) {
        const t = (base - v) / bh;
        color = mix(mix(bar.c, [255, 255, 255], 0.35 * t), bar.c, 0.6);
      }
    });
    // Ligne de base.
    if (v > base + card.h * 0.03 && v < base + card.h * 0.055 && u > card.x + card.w * 0.18 && u < card.x + card.w * 0.82) {
      color = over(color, [255, 255, 255], 0.55);
    }
  }
  return color;
}

function render(size, maskable) {
  const png = new PNG({ width: size, height: size });
  const samples = 4;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let acc = [0, 0, 0];
      for (let sy = 0; sy < samples; sy += 1) {
        for (let sx = 0; sx < samples; sx += 1) {
          const c = shade((x + (sx + 0.5) / samples) / size, (y + (sy + 0.5) / samples) / size, maskable);
          acc = acc.map((value, index) => value + c[index]);
        }
      }
      const index = (size * y + x) << 2;
      png.data[index] = Math.round(acc[0] / samples ** 2);
      png.data[index + 1] = Math.round(acc[1] / samples ** 2);
      png.data[index + 2] = Math.round(acc[2] / samples ** 2);
      png.data[index + 3] = 255;
    }
  }
  return PNG.sync.write(png);
}

fs.mkdirSync("public", { recursive: true });
fs.writeFileSync("public/icon-192.png", render(192, false));
fs.writeFileSync("public/icon-512.png", render(512, false));
fs.writeFileSync("public/icon-maskable-512.png", render(512, true));
fs.writeFileSync("public/apple-touch-icon.png", render(180, true));
// favicon.ico avec une image PNG 48 × 48 intégrée.
const small = render(48, false);
const header = Buffer.alloc(22);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
header.writeUInt8(48, 6);
header.writeUInt8(48, 7);
header.writeUInt16LE(1, 10);
header.writeUInt16LE(32, 12);
header.writeUInt32LE(small.length, 14);
header.writeUInt32LE(22, 18);
fs.writeFileSync("src/app/favicon.ico", Buffer.concat([header, small]));
console.log("icons ok");
