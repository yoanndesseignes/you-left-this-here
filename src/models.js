import { BASE } from './i18n.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();

/** Quantized attributes can't be transformed in place: expand them to floats. */
function toFloat(attr) {
  const out = new Float32Array(attr.count * attr.itemSize);
  for (let i = 0; i < attr.count; i++) {
    for (let c = 0; c < attr.itemSize; c++) out[i * attr.itemSize + c] = attr.getComponent(i, c);
  }
  return new THREE.BufferAttribute(out, attr.itemSize);
}

/**
 * Loads a model as a flat list of { geometry, material } parts, centred on the
 * origin and scaled so its longest side is 1. Every consumer works in that unit.
 */
export function loadModel(name, level = 'lo') {
  const key = `${name}.${level}`;
  if (cache.has(key)) return cache.get(key);
  const get = () => loader.loadAsync(`${BASE}models/${key}.glb`);
  // Une coupure passagère : on réessaie une fois.
  const promise = get().catch(() => new Promise((r) => { setTimeout(r, 700); }).then(get)).then(({ scene }) => {
    scene.updateMatrixWorld(true);
    const parts = [];
    const box = new THREE.Box3();
    let glass = null;
    scene.traverse((node) => { if (/^bottle/i.test(node.material?.name)) glass = node.material; });
    scene.traverse((node) => {
      if (!node.isMesh) return;
      const geometry = new THREE.BufferGeometry();
      for (const attr of ['position', 'normal', 'uv']) {
        if (node.geometry.attributes[attr]) geometry.setAttribute(attr, toFloat(node.geometry.attributes[attr]));
      }
      geometry.setIndex(node.geometry.index);
      geometry.applyMatrix4(node.matrixWorld);
      if (!geometry.attributes.normal) geometry.computeVertexNormals();
      geometry.computeBoundingBox();
      box.union(geometry.boundingBox);
      let { material } = node;
      if (name === 'glass_bottle') {
        // La marque est imprimée sur la paroi du milieu : on garde la paroi, en verre nu.
        if (/^(label|logo)/i.test(material.name)) material = glass ?? material;
        else if (/^bottle/i.test(material.name)) {
          Object.assign(material, { metalness: 0, roughness: 0.18, transparent: true, opacity: 0.62 });
          material.emissive?.set('#0b7a3c').multiplyScalar(0.35);
        }
      }
      parts.push({ geometry, material });
    });
    const size = box.getSize(new THREE.Vector3());
    const centre = box.getCenter(new THREE.Vector3());
    const k = 1 / Math.max(size.x, size.y, size.z);
    for (const { geometry } of parts) {
      geometry.translate(-centre.x, -centre.y, -centre.z);
      geometry.scale(k, k, k);
      geometry.computeBoundingSphere();
    }
    return { name, parts, size: size.multiplyScalar(k) };
  });
  promise.catch(() => cache.delete(key));
  cache.set(key, promise);
  return promise;
}
