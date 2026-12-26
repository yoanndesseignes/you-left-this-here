// Retouches faites une fois sur les modèles : marques effacées, pneu et canette arrondis, canard ajouté, horizon allégé.
// Usage : node scripts/fix-models.mjs [canard.glb]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, prune, weld, simplify, meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';

await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const DIR = 'public/models/';
const prims = (d) => d.getRoot().listMeshes().flatMap((m) => m.listPrimitives());
const tris = (d) => prims(d).reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
const pack = () => meshopt({ encoder: MeshoptEncoder, level: 'medium' });
const lighten = (d, goal, error) => (tris(d) > goal ? d.transform(simplify({ simplifier: MeshoptSimplifier, ratio: goal / tris(d), error })) : d);
const save = async (name, d) => { await io.write(`${DIR}${name}.glb`, d); console.log(name, Math.round(tris(d)), 'triangles,', Math.round(fs.statSync(`${DIR}${name}.glb`).size / 1024), 'Ko'); };

/** Efface une zone d'une texture en y recopiant un endroit semblable. poly : contour, from : où prendre la matière, en part de la largeur. */
async function wipe(texture, poly, from, quality) {
  const image = sharp(texture.getImage()), { width: w, height: h } = await image.metadata();
  const base = await image.ensureAlpha().raw().toBuffer(), out = Buffer.from(base);
  const svg = `<svg width="${w}" height="${h}"><polygon points="${poly.map(([x, y]) => `${x * w},${y * h}`).join(' ')}" fill="#fff"/></svg>`;
  const mask = await sharp(Buffer.from(svg)).blur(Math.max(0.5, w / 340)).ensureAlpha().raw().toBuffer();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, a = mask[i + 3] / 255;
    if (!a) continue;
    const [u, v] = from(x / w, y / h), j = (Math.round(v * h) * w + Math.round(u * w)) * 4;
    for (let c = 0; c < 3; c++) out[i + c] = Math.round(base[i + c] * (1 - a) + base[j + c] * a);
  }
  texture.setImage(await sharp(out, { raw: { width: w, height: h, channels: 4 } }).removeAlpha().webp({ quality }).toBuffer());
}
const flat = async (texture, color) => { const { width, height } = await sharp(texture.getImage()).metadata(); texture.setImage(await sharp({ create: { width, height, channels: 3, background: color } }).webp({ quality: 80 }).toBuffer()); };

/** Arrondit une forme tournée autour d'un axe : on coupe les facettes et on replace les nouveaux points sur le cercle. */
function round(prim, axis, segment, step) {
  const [a, b] = [0, 1, 2].filter((i) => i !== axis);
  const at = Object.fromEntries(prim.listSemantics().map((s) => [s, []]));
  for (const s in at) { const x = prim.getAttribute(s); for (let i = 0; i < x.getCount(); i++) at[s].push(x.getElement(i, [])); }
  let index = [...prim.getIndices().getArray()];
  const P = at.POSITION, polar = (p) => [Math.hypot(p[a], p[b]), Math.atan2(p[b], p[a])];
  const gap = (p, q) => { let d = q - p; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  for (let pass = 0; pass < 4; pass++) {
    const mids = new Map();
    const mid = (i, j) => {
      const k = i < j ? `${i},${j}` : `${j},${i}`;
      if (mids.has(k)) return mids.get(k);
      const [r, t] = polar(P[i]), [s, u] = polar(P[j]), d = gap(t, u);
      let n = -1;
      if (Math.abs(d) > step && Math.abs(d) < segment && Math.min(r, s) > 0.02 && Math.abs(r - s) < 0.35 * Math.max(r, s)) {
        n = P.length;
        for (const name in at) at[name].push(at[name][i].map((v, c) => (v + at[name][j][c]) / 2));
        const m = (r + s) / 2, w = t + d / 2; P[n][a] = m * Math.cos(w); P[n][b] = m * Math.sin(w);
        const N = at.NORMAL[n], l = Math.hypot(...N) || 1; at.NORMAL[n] = N.map((v) => v / l);
      }
      mids.set(k, n); return n;
    };
    const next = [];
    for (let f = 0; f < index.length; f += 3) {
      let v = [index[f], index[f + 1], index[f + 2]], m = [mid(v[0], v[1]), mid(v[1], v[2]), mid(v[2], v[0])];
      const cut = m.filter((x) => x >= 0).length;
      if (!cut) { next.push(...v); continue; }
      if (cut === 3) { next.push(v[0], m[0], m[2], m[0], v[1], m[1], m[2], m[1], v[2], m[0], m[1], m[2]); continue; }
      const turn = cut === 1 ? m.findIndex((x) => x >= 0) : (m.findIndex((x) => x < 0) + 1) % 3;
      v = [0, 1, 2].map((i) => v[(i + turn) % 3]); m = [0, 1, 2].map((i) => m[(i + turn) % 3]);
      if (cut === 1) next.push(v[0], m[0], v[2], m[0], v[1], v[2]);
      else next.push(m[0], v[1], m[1], v[0], m[0], m[1], v[0], m[1], v[2]);
    }
    if (next.length === index.length) break;
    index = next;
  }
  for (const s in at) prim.getAttribute(s).setArray(new Float32Array(at[s].flat()));
  prim.getIndices().setArray(new Uint32Array(index));
}

for (const level of ['far', 'lo', 'mid', 'hi']) {
  const q = level === 'hi' ? 86 : 80;
  // Tong : le nom et le drapeau imprimés sur la bride, et leur relief.
  let d = await io.read(`${DIR}flip_flop.${level}.glb`), t = d.getRoot().listTextures();
  const logo = [[0.190, 0.310], [0.222, 0.312], [0.440, 0.545], [0.402, 0.584], [0.362, 0.562], [0.168, 0.342]];
  const other = (x, y) => [0.957 - x, y]; // l'autre côté de la bride, sans inscription
  await wipe(t[3], logo, other, q); await wipe(t[2], logo, other, q);
  await wipe(t[0], [[0.125, 0.085], [0.275, 0.085], [0.275, 0.183], [0.125, 0.183]], (x, y) => [x, y + 0.104], q); // le nom moulé sous le talon
  await d.transform(pack()); await save(`flip_flop.${level}`, d);
  // Bouteille en verre : la capsule et l'étiquette deviennent unies.
  d = await io.read(`${DIR}glass_bottle.${level}.glb`);
  for (const m of d.getRoot().listMaterials()) {
    const x = m.getBaseColorTexture();
    if (x && /kroonkurk/i.test(m.getName())) await flat(x, '#23302a');
    else if (x && /^(label|logo)/i.test(m.getName())) await flat(x, '#0c5a30');
  }
  await d.transform(pack()); await save(`glass_bottle.${level}`, d);
  // Pneu et canette : des cercles, plus des polygones.
  for (const [name, axis, segment] of [['tire', 1, 0.36], ['can_2', 2, 0.56]]) {
    if (level === 'far' || (level === 'lo' && name === 'can_2')) continue;
    d = await io.read(`${DIR}${name}.${level}.glb`);
    await d.transform(dequantize());
    prims(d).forEach((p) => round(p, axis, segment, level === 'lo' ? 0.2 : name === 'can_2' ? 0.14 : 0.09));
    await d.transform(pack()); await save(`${name}.${level}`, d);
  }
  if (process.argv[2]) {
    d = await io.read(process.argv[2]);
    await d.transform(weld());
    await lighten(d, { far: 220, lo: 1500, mid: 5000, hi: 14000 }[level], { far: 0.2, lo: 0.02, mid: 0.003, hi: 0.001 }[level]);
    await d.transform(prune(), pack()); await save(`duck.${level}`, d);
  }
}
// L'horizon : ces modèles gardaient trop de détails pour des objets de quelques pixels.
for (const name of ['container', 'medium_plastic_bottle_1', 'battery', 'baril_1', 'baril_3']) {
  const d = await io.read(`${DIR}${name}.far.glb`);
  await d.transform(dequantize(), weld());
  // Sans les coutures : on peut réunir davantage de points.
  for (const p of prims(d)) p.setAttribute('NORMAL', p.getAttribute('NORMAL'));
  await d.transform(simplify({ simplifier: MeshoptSimplifier, ratio: 200 / tris(d), error: 0.5 }), prune(), pack());
  await save(`${name}.far`, d);
}
