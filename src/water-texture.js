import * as THREE from 'three';
import { seeded } from './math.js';

/**
 * Texture d'eau calculée au chargement (pas d'image à télécharger), qui se répète sans couture.
 * RG : pente des vaguelettes, B : hauteur, A : dentelle d'écume.
 */
export function waterTexture(size = 256) {
  const rnd = seeded(11);
  const TAU = Math.PI * 2;
  const n = size * size;
  const h = new Float32Array(n), sx = new Float32Array(n), sz = new Float32Array(n);

  // Somme de houles périodiques : beaucoup de petites ondes, orientées surtout par le vent.
  for (let w = 0; w < 64; w++) {
    const k = 2 + Math.floor(rnd() ** 1.5 * 26);
    const a = 1.1 + (rnd() + rnd() - 1) * 1.9;
    const fx = Math.round(Math.cos(a) * k), fz = Math.round(Math.sin(a) * k);
    if (!fx && !fz) continue;
    const amp = 1 / Math.hypot(fx, fz) ** 1.72, ph = rnd() * TAU;
    for (let y = 0, i = 0; y < size; y++) {
      for (let x = 0; x < size; x++, i++) {
        const p = (TAU * (fx * x + fz * y)) / size + ph;
        const s = Math.sin(p), c = Math.cos(p) * amp;
        h[i] += s * amp; sx[i] += c * fx; sz[i] += c * fz;
      }
    }
  }
  const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / n);
  const kh = 1 / (rms(h) * 5), ks = 1 / (Math.max(rms(sx), rms(sz)) * 5);

  // Écume : bords de cellules de Voronoï, fins et irréguliers.
  const G = 11;
  const pts = Array.from({ length: G * G }, () => [rnd(), rnd()]);
  const mod = (v) => ((v % G) + G) % G;
  const data = new Uint8Array(n * 4);
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++, i++) {
      const u = (x / size) * G + h[i] * kh * 2.6, v = (y / size) * G + sx[i] * ks * 2.2;
      const cx = Math.floor(u), cy = Math.floor(v);
      let d1 = 9, d2 = 9;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const p = pts[mod(cy + oy) * G + mod(cx + ox)];
        const d = Math.hypot(cx + ox + p[0] - u, cy + oy + p[1] - v);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
      const lace = Math.max(0, 1 - (d2 - d1) * 2.6);
      const byte = (q) => Math.max(0, Math.min(255, q * 255));
      data[i * 4] = byte(0.5 + sx[i] * ks * 0.5);
      data[i * 4 + 1] = byte(0.5 + sz[i] * ks * 0.5);
      data[i * 4 + 2] = byte(0.5 + h[i] * kh * 0.5);
      data[i * 4 + 3] = byte(lace);
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
