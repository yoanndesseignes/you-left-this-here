import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DECAY, ITEMS } from './data.js';
import { loadModel } from './models.js';
import { clamp01, ease, seeded } from './math.js';
import { weather, weathered } from './light.js';

const DIST = 10;
const BOTTLE = DECAY.findIndex((d) => d.model === 'plastic_bottle_1');

/** Matière qui se désagrège : bruit en espace objet, liseré vif au bord. */
function dissolving(material, uniform) {
  const m = material.clone();
  m.onBeforeCompile = (sh) => {
    weather(sh, 0.4, 0.7);
    sh.uniforms.uGone = uniform;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGone;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      float gn = 0.7*nn((vObj+3.0)*9.0) + 0.3*nn((vObj+3.0)*26.0);
      float edge = gn - (uGone*1.1 - 0.05);
      if (uGone > 0.0 && edge < 0.0) discard;`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      if (uGone > 0.0 && edge < 0.035) gl_FragColor.rgb = vec3(0.78, 1.0, 0.01);`);
  };
  return m;
}

/** Nuage de grains semés sur la surface d'un objet : au repos, il en garde exactement la silhouette. */
function dust(parts, stand, count, seedNumber) {
  const v = new THREE.Vector3(), rnd = seeded(seedNumber);
  const merged = mergeGeometries(parts.map((p) => {
    const from = p.geometry.toNonIndexed().attributes.position, flat = new Float32Array(from.count * 3);
    for (let i = 0; i < from.count; i++) v.fromBufferAttribute(from, i).toArray(flat, i * 3);
    return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(flat, 3));
  }));
  merged.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...stand)));
  merged.computeVertexNormals();
  const sampler = new MeshSurfaceSampler(new THREE.Mesh(merged)).setRandomGenerator(rnd).build();
  const pos = new Float32Array(count * 3), dir = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    sampler.sample(v); v.toArray(pos, i * 3);
    // Une boule pleine, étirée ensuite aux proportions de l'écran.
    do v.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1); while (v.lengthSq() > 1);
    v.toArray(dir, i * 3); seed[i] = rnd();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('dir', new THREE.BufferAttribute(dir, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uT: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 }, uSize: { value: 5 }, uSpread: { value: new THREE.Vector3(12, 8, 9) }, uAlpha: { value: 1 }, uKeep: { value: 1 }, uWobble: { value: 1 }, uShed: { value: 0 } },
      vertexShader: /* glsl */`
        attribute vec3 dir; attribute float seed; uniform float uT, uTime, uPx, uSize, uKeep, uWobble, uShed; uniform vec3 uSpread; varying float vA;
        void main(){
          float t = clamp(uT*1.55 - seed*0.55, 0.0, 1.0); t = t*t*(3.0-2.0*t);
          vec3 p = mix(position*uSize, dir*uSpread, t);
          float a = uTime*0.25 + seed*40.0;
          p += vec3(sin(a+p.y), cos(a*0.8+p.x), sin(a*0.7+p.z)) * (0.012*uWobble + 0.5*t);
          // Un grain sur cinq se détache, monte et s'efface, sans fin.
          float loose = step(0.8, fract(seed*31.7)) * uShed, up = fract(uTime*(0.07 + 0.06*seed) + seed*53.0);
          p += loose * up * uSize * (dir*0.20 + vec3(sin(a*3.0)*0.05, 0.42, 0.0));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uPx * mix(1.0, 0.7 + seed*1.9, t) * min(15.0 / max(-mv.z, 0.8), 6.0);
          // En petit, une partie des grains suffit ; les autres grossissent à mesure qu'on approche.
          gl_PointSize *= smoothstep(0.0, 0.08, uKeep*1.08 - fract(seed*97.31));
          if (gl_PointSize < 0.3) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          vA = mix(0.95, 0.35 + 0.65*seed, t) * (1.0 - loose*up);
        }`,
      fragmentShader: /* glsl */`
        varying float vA; uniform float uAlpha;
        void main(){ vec2 c = abs(gl_PointCoord-0.5); if (c.x + c.y*0.6 > 0.42) discard; gl_FragColor = vec4(vec3(1.0), vA*uAlpha); }`,
    }));
  points.frustumCulled = false; points.visible = false;
  return points;
}

/** Place que prend un objet penché quand il tourne sur lui-même, pour une taille de 1 : hauteur et largeur. */
function extent(object) {
  object.updateMatrixWorld(true);
  const v = new THREE.Vector3(), tip = 0.15; let tall = 0, broad = 0;
  object.traverse(({ isMesh, geometry, matrixWorld }) => {
    if (!isMesh) return;
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrixWorld);
      const r = Math.hypot(v.x, v.z);
      broad = Math.max(broad, r); tall = Math.max(tall, Math.abs(v.y) * Math.cos(tip) + r * Math.sin(tip));
    }
  });
  return { tall: tall * 2.08, broad: broad * 2.08 }; // un peu plus : la perspective grossit ce qui est devant
}

/** Ce qui se joue devant la caméra : le sac, la frise, les particules, l'inventaire. */
export class Stage {
  /** detail : 'hi' ou 'mid', la finesse des modèles vus de près. */
  constructor({ points, detail }) {
    this.detail = detail; this.slots = []; this.room = null;
    this.group = new THREE.Group();
    this.pointCount = points;
    this.decay = [];
    this.showcase = new THREE.Group();
    this.group.add(this.showcase);
    this.item = 0; this.spin = 0; this.spinV = 0; this.swap = 1; this.pitch = 0;
    this.v = new THREE.Vector3();
  }

  /** Dimensions visibles à la distance de la scène. */
  fit(camera, portrait) {
    this.h = 2 * DIST * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    this.w = this.h * camera.aspect;
    this.portrait = portrait;
  }

  /** Place d'un objet dans la frise des années. */
  slot(i) { return this.slots[i]; }

  /** Convertit une boîte à l'écran (centre et taille, en pixels) dans l'unité de la scène. */
  place({ x, y, size }, W, H) { const k = this.h / H; return { x: (x - W / 2) * k, y: (H / 2 - y) * k, size: size * k }; }

  /** Le modèle détaillé, ou à défaut celui de la mer. */
  model(name) { return loadModel(name, this.detail).catch(() => loadModel(name, 'lo')); }

  async loadLate() {
    if (this.late) return this.late;
    this.late = Promise.allSettled([ // un objet qui manque n'empêche pas les autres
      this.loadPoints(), ...DECAY.map((d, i) => this.loadDecay(d, i)),
    ]);
    return this.late;
  }

  async loadDecay(d, i) {
    const { parts } = await this.model(d.model);
    const gone = { value: 0 };
    const pivot = new THREE.Group(), body = new THREE.Group();
    parts.forEach((p) => body.add(new THREE.Mesh(p.geometry, dissolving(p.material, gone))));
    if (d.stand) body.rotation.set(...d.stand);
    const lean = new THREE.Group(); lean.rotation.x = d.tilt ?? 0.18; lean.add(body);
    pivot.add(lean); pivot.visible = false;
    this.group.add(pivot);
    // Ce qui « disparaît » laisse sa poussière. Celle de la bouteille en plastique est this.points.
    let ghost = null;
    if (Number.isFinite(d.years) && i !== BOTTLE) {
      ghost = dust(parts, d.stand ?? [0, 0, 0], Math.round(this.pointCount * 0.15), 11 + i);
      ghost.rotation.order = 'YXZ';
      this.group.add(ghost);
    }
    this.decay[i] = { pivot, body, gone, ghost, lean: d.tilt ?? 0.18, years: d.years };
  }

  async loadPoints() {
    const { parts } = await this.model('plastic_bottle_1');
    this.points = dust(parts, [-Math.PI / 2, 0, 0], this.pointCount, 3);
    this.group.add(this.points);
  }

  async show(index) {
    this.item = index;
    const spec = ITEMS[index];
    const token = (this.token = Symbol());
    const model = await this.model(spec.model).catch(() => null);
    if (this.token !== token) return;
    this.showcase.clear();
    if (!model) return;
    const { parts } = model;
    const body = new THREE.Group();
    parts.forEach((p) => {
      const material = spec.model === 'net' ? new THREE.MeshBasicMaterial({ color: '#0033bb', side: THREE.DoubleSide }) : weathered(p.material, 0.35);
      body.add(new THREE.Mesh(p.geometry, material));
    });
    if (spec.stand) body.rotation.set(...spec.stand);
    const tilt = new THREE.Group(); tilt.rotation.z = -(spec.tilt ?? 0.12); tilt.add(body);
    this.shape = extent(tilt); // avant de l'ajouter à la scène, qui a sa propre échelle
    this.showcase.add(tilt);
    this.spin = spec.yaw ?? 0.4; this.spinV = 0; this.pitch = 0.15; this.swap = 0;
  }

  update(t, time, dt, camera, px, still) {
    this.group.position.copy(camera.position);
    this.group.quaternion.copy(camera.quaternion);

    this.decay.forEach((d, i) => {
      if (!d) return;
      const lead = i === 0; // le sac des abysses vient se ranger à la première place
      const here = t > (lead ? 3.6 : 3.96) && t < 5.02;
      d.pivot.visible = here && d.gone.value < 0.999;
      if (d.ghost) d.ghost.visible = here && d.gone.value > 0;
      if (!here) return;
      const slot = this.slot(i);
      const enter = ease(clamp01((t - 3.97 - i * 0.008) / 0.08)), leave = ease(clamp01((t - 4.88) / 0.1));
      d.pivot.position.set(slot.x, slot.y - (lead ? 0 : (1 - enter) * this.h * 0.75) + leave * this.h, -DIST);
      d.pivot.scale.setScalar(slot.size);
      if (lead) {
        const rise = ease(clamp01((t - 3.6) / 0.12)), park = ease(clamp01((t - 3.92) / 0.14));
        d.pivot.position.lerp(this.v.set(this.portrait ? 0 : this.w * 0.2, (this.portrait ? 0.14 : 0) * this.h - (1 - rise) * this.h, -DIST), 1 - park);
        d.pivot.scale.setScalar(THREE.MathUtils.lerp(Math.min(this.h * 0.6, this.w * 0.62), slot.size, park));
      }
      d.pivot.rotation.y = time * 0.22 + i;
      if (d.ghost?.visible) {
        const u = d.ghost.material.uniforms;
        u.uSize.value = d.pivot.scale.x; u.uTime.value = still ? 0 : time; u.uPx.value = px * 0.62;
        u.uWobble.value = 0.2; u.uShed.value = 1; u.uAlpha.value = clamp01(d.gone.value * 1.6);
        d.ghost.position.copy(d.pivot.position); d.ghost.rotation.set(d.lean, d.pivot.rotation.y, 0);
      }
    });

    if (this.points) {
      // En se défaisant, la bouteille laisse sa silhouette en poussière, à la même place et dans la même pose.
      // C'est elle qui avance ensuite vers nous, sans jamais se disperser, avant d'éclater.
      const u = this.points.material.uniforms, slot = this.slot(BOTTLE);
      const left = this.decay[BOTTLE] ? this.decay[BOTTLE].gone.value : 0;
      const near = ease(clamp01((t - 4.87) / 0.19)), burst = clamp01((t - 5.16) / 0.5);
      const mix = THREE.MathUtils.lerp;
      this.points.visible = (t > 5 || left > 0) && t > 4 && t < 5.95;
      u.uT.value = burst;
      u.uTime.value = still ? 0 : time; u.uPx.value = px * mix(0.62, 1, near);
      u.uSize.value = mix(slot.size, Math.min(this.h * 0.86, this.w * 0.9), near);
      u.uKeep.value = mix(0.15, 1, near * near);
      u.uWobble.value = mix(0.2, 1, near); u.uShed.value = 1 - near;
      u.uSpread.value.set(this.w * 0.75, this.h * 0.75, 8.6);
      u.uAlpha.value = (t > 5 ? 1 : left) * (1 - clamp01((t - 5.89) / 0.06));
      this.points.position.set(slot.x, slot.y, -DIST)
        .lerp(this.v.set(this.portrait ? 0 : this.w * 0.2 * (1 - burst), this.portrait ? this.h * 0.12 * (1 - burst) : 0, -DIST), near);
      this.points.rotation.set(0.18 * (1 - near), time * 0.22 + BOTTLE + near * Math.PI, 0.25 * near * (1 - burst), 'YXZ');
    }

    this.showcase.visible = t > 5.85 && t < 7.05;
    if (this.showcase.visible) {
      this.swap += (1 - this.swap) * (1 - Math.exp(-dt * 9));
      if (!still && !this.held) this.spin += dt * 0.25;
      this.spin += this.spinV * dt; this.spinV *= Math.exp(-dt * 3);
      const enter = ease(clamp01((t - 5.85) / 0.13));
      // L'objet occupe la place que lui laissent les textes ; quand elle change, il glisse.
      const at = (this.at ??= { ...this.room }), k = 1 - Math.exp(-dt * 9);
      for (const key in at) at[key] += (this.room[key] - at[key]) * k;
      this.showcase.position.set(at.x, at.y - (1 - enter) * 1.1 * this.h, -DIST);
      this.showcase.rotation.set(this.pitch, this.spin + (1 - this.swap) * 1.6, 0);
      this.showcase.scale.setScalar(Math.max(0.001, at.size * (0.55 + 0.45 * this.swap)));
    }
  }
}
