// Compresse les modèles 3D d'origine en trois versions :
//   far = horizon, lo = champ de déchets (des centaines d'exemplaires), hi = vue rapprochée.
// Usage : node scripts/optimize-models.mjs <dossier des .glb d'origine>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, textureCompress, meshopt, flatten, join } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const src = process.argv[2];
const out = path.resolve('public/models');
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder,
});
const tris = (d) => d.getRoot().listMeshes().flatMap(m => m.listPrimitives())
  .reduce((n, p) => n + (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / 3, 0);

const LEVELS = { far: { tris: 200, tex: 128, q: 70, error: 0.2 }, lo: { tris: 1200, tex: 512, q: 78, error: 0.03 }, hi: { tris: 9000, tex: 1024, q: 84, error: 0.002 } };
for (const file of fs.readdirSync(src).filter(f => f.endsWith('.glb'))) {
  for (const [level, L] of Object.entries(LEVELS)) {
    const doc = await io.read(path.join(src, file));
    const before = tris(doc);
    // Extensions coûteuses au rendu (transmission, clearcoat…) : inutiles ici.
    for (const e of doc.getRoot().listExtensionsUsed()) e.dispose();
    await doc.transform(dedup(), flatten(), join(), weld());
    if (before > L.tris) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: L.tris / before, error: L.error }));
    await doc.transform(
      textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [L.tex, L.tex], quality: L.q }),
      prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    const name = `${path.basename(file, '.glb').toLowerCase()}.${level}.glb`;
    await io.write(path.join(out, name), doc);
    console.log(name, `${before} -> ${Math.round(tris(doc))} tris`, `${Math.round(fs.statSync(path.join(out, name)).size / 1024)} Ko`);
  }
}
