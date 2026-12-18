import * as THREE from 'three';

export const MAX_PX = 360;

/** Draws lines of text to a texture at the pixel size it will appear, so it stays crisp in 3D. */
export function textTexture(lines, { px = 64, weight = 500, leading = 1.1, align = 'left', pad = 0.35, kicker = null } = {}) {
  px = Math.min(px, MAX_PX);
  const c = document.createElement('canvas'), g = c.getContext('2d');
  const font = `${weight} ${px}px "Kode Mono", monospace`;
  g.font = font;
  const widths = lines.map((l) => g.measureText(l).width), P = Math.ceil(px * pad);
  const w = (c.width = Math.ceil(Math.max(...widths)) + P * 2), h = (c.height = Math.ceil(lines.length * px * leading) + P * 2);
  g.font = font; g.fillStyle = '#fff'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, align === 'center' ? (w - widths[i]) / 2 : P, P + (i + 0.5) * px * leading));
  if (kicker) {
    const s = px * 0.25; g.font = `600 ${s}px "Kode Mono", monospace`; g.textAlign = 'center';
    if ('letterSpacing' in g) g.letterSpacing = `${s * 0.12}px`;
    g.fillText(kicker, w / 2, P * 0.62);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8;
  return { texture: t, width: w, height: h, pad: P };
}
