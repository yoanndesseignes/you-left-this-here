// Tire des modèles détaillés (hi) une version allégée pour les téléphones (mid).
// Usage : node scripts/lighten-models.mjs
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, prune, weld, simplify, textureCompress, meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';

await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const tris = (d) => d.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / 3, 0);
for (const file of fs.readdirSync('public/models').filter((f) => f.endsWith('.hi.glb'))) {
  const doc = await io.read(`public/models/${file}`), out = `public/models/${file.replace('.hi.', '.mid.')}`, before = tris(doc);
  await doc.transform(dequantize(), weld());
  if (before > 3500 && !file.startsWith('net')) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: 3500 / before, error: 0.01 }));
  await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 80 }), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(out, doc);
  console.log(out, `${Math.round(before)} -> ${Math.round(tris(doc))} tris`, `${Math.round(fs.statSync(`public/models/${file}`).size / 1024)} -> ${Math.round(fs.statSync(out).size / 1024)} Ko`);
}
