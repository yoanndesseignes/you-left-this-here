import * as THREE from 'three';
import { FIELD } from './data.js';
import { loadModel } from './models.js';
import { Contact, CONTACT, waveHeight, WAVE_GLSL } from './ocean.js';
import { weather } from './light.js';
import { clamp01, ease, range, seeded } from './math.js';

/**
 * Matière d'un objet du champ : usée, mouillée à la ligne d'eau,
 * et capable de se fondre dans le fond (vDim) pour les étapes de la grille.
 */
function afloat(material, u) {
  const m = material.clone();
  m.onBeforeCompile = (sh) => {
    weather(sh, 0.55);
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute float aDim; varying float vDim, vAbove; uniform float uTime, uAmp;
      ${WAVE_GLSL}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vDim = aDim;
      vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.0); vec2 wg;
      vAbove = wp.y - waveH(wp.xz, uTime, wg) * uAmp;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uBg; uniform float uWet, uFoot; varying float vDim, vAbove;`)
      .replace('float stain =', `float line = vAbove + (grime-0.5)*0.35;
      float wet = (1.0 - smoothstep(0.02, 0.42, line)) * uWet;
      float slime = (1.0 - smoothstep(0.0, 0.2, line)) * uWet;
      float stain =`)
      .replace('#include <roughnessmap_fragment>', `diffuseColor.rgb *= 1.0 - 0.42*wet;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.030,0.042,0.020), slime*0.42);
      #include <roughnessmap_fragment>`)
      .replace('#include <normal_fragment_begin>', 'roughnessFactor = mix(roughnessFactor, 0.4, wet);\n#include <normal_fragment_begin>')
      // La lumière du ciel n'atteint pas le bas des objets : assombri et bleui par la mer.
      .replace('#include <opaque_fragment>', `outgoingLight *= mix(vec3(1.0), vec3(0.50,0.58,0.76), (1.0 - smoothstep(-0.05, 0.75, vAbove)) * uWet);
      #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uBg, vDim * 0.8);\n#ifdef USE_FOG\ngl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 0.88 * (1.0 - smoothstep(uFoot * 0.72, uFoot * 1.12 + 0.001, gl_FragCoord.y)) * step(1.0, uFoot));\n#endif');
  };
  return m;
}
const Q = () => new THREE.Quaternion();
const FACE_UP = Q().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));

/** La traversée : la caméra part de START et s'arrête à END. La grille et la plongée ont lieu là. */
export const START = 6, END = -48;
const FAR = -150;
/** Trajectoire de la caméra entre les déchets. */
export const pathX = (z, narrow) => Math.sin((START - z) * 0.085) * (narrow ? 0.7 : 2.2);

/** Objets d'où s'échappe du pétrole. */
const LEAKS = new Set(['drum', 'jerrycan', 'battery']);
const CONTAINERS = [[-19, -17], [18, -46], [-30, -62], [34, -84], [-18, -104], [48, -30], [-50, -34], [12, -124]];

/** Range des disques sans jamais les superposer. */
class Packing {
  constructor(cell) { this.cell = cell; this.map = new Map(); this.max = 0; }
  free(x, z, r) {
    const c = this.cell, k = Math.ceil((r + this.max) / c), cx = Math.floor(x / c), cz = Math.floor(z / c);
    for (let i = cx - k; i <= cx + k; i++) for (let j = cz - k; j <= cz + k; j++) {
      for (const p of this.map.get(i * 1000 + j) ?? []) if (Math.hypot(p.x - x, p.z - z) < p.r + r) return false;
    }
    return true;
  }
  add(x, z, r) {
    const key = Math.floor(x / this.cell) * 1000 + Math.floor(z / this.cell);
    (this.map.get(key) ?? this.map.set(key, []).get(key)).push({ x, z, r });
    this.max = Math.max(this.max, r);
  }
}

/**
 * L'horizon : des milliers d'objets très simplifiés, posés une fois pour toutes.
 * Leur flottement est calculé par la carte graphique, ils ne coûtent rien au processeur.
 */
class Horizon {
  constructor(uniforms) {
    this.group = new THREE.Group();
    this.uniforms = { uTime: uniforms.uTime, uAmp: uniforms.uAmp, uSink: { value: 0 } };
  }

  material(source) {
    const m = source.clone();
    m.onBeforeCompile = (sh) => {
      weather(sh, 0.5);
      Object.assign(sh.uniforms, this.uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        uniform float uTime, uAmp, uSink;
        ${WAVE_GLSL}`)
        .replace('#include <project_vertex>', `vec4 wp = instanceMatrix * vec4(transformed, 1.0); vec2 wg;
        wp.y += waveH(instanceMatrix[3].xz, uTime, wg) * uAmp - uSink;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;`);
    };
    return m;
  }

  build(models, pack, total, rnd) {
    const m = new THREE.Matrix4(), pos = new THREE.Vector3(), scale = new THREE.Vector3(), q = Q();
    const weight = FIELD.reduce((s, f) => s + f.count, 0);
    FIELD.forEach((spec, k) => {
      if (!models[k]) return; // les filets sont trop fins pour se voir de si loin
      const model = models[k], count = Math.ceil((spec.count / weight) * total);
      const meshes = model.parts.map(({ geometry, material }) => new THREE.InstancedMesh(geometry, this.material(material), count));
      let n = 0;
      for (let i = 0; i < count; i++) {
        const size = spec.size * (0.9 + rnd() * 0.4), r = size * 0.62;
        for (let tries = 0; tries < 12; tries++) {
          const d = 58 + rnd() ** 0.85 * 275, z = END - d, x = (rnd() * 2 - 1) * (34 + d * 0.78);
          if (z > FAR - r && Math.abs(x) < 63 + r) continue; // déjà peuplé par les objets détaillés
          if (!pack.free(x, z, r)) continue;
          pack.add(x, z, r);
          const thick = spec.lie ? Math.min(model.size.x, model.size.z) : model.size.y;
          q.setFromEuler(new THREE.Euler(0, rnd() * 6.283, 0)).multiply(Q().setFromEuler(new THREE.Euler(
            spec.lie ? Math.PI / 2 : spec.tip && rnd() < 0.7 ? 1.35 : (rnd() - 0.5) * 0.9, 0, (rnd() - 0.5) * 0.9)));
          m.compose(pos.set(x, thick * (0.5 - spec.dip) * size, z), q, scale.setScalar(size));
          for (const mesh of meshes) mesh.setMatrixAt(n, m);
          n++; break;
        }
      }
      for (const mesh of meshes) { mesh.count = mesh.userData.all = n; mesh.frustumCulled = false; this.group.add(mesh); }
    });
  }

  /** Machine lente : on ne garde qu'une part des objets lointains (0 à 1). */
  thin(part) { for (const mesh of this.group.children) mesh.count = Math.ceil(mesh.userData.all * part); }
}

/**
 * Tous les déchets de la mer. Un seul InstancedMesh par pièce de modèle, et seuls
 * les objets dans le champ de la caméra sont envoyés à la carte graphique.
 */
export class Field {
  constructor(density, narrow) {
    this.density = density;
    this.narrow = narrow;
    this.group = new THREE.Group();
    this.objects = [];
    this.kinds = [];
    this.frustum = new THREE.Frustum();
    this.uniforms = {
      uBg: { value: new THREE.Color('#0033bb').convertLinearToSRGB() },
      uTime: { value: 0 }, uAmp: { value: 1 }, uWet: { value: 1 },
      uFoot: { value: 0 }, // téléphone, sous l'eau : hauteur du texte en pixels, où les objets s'effacent
    };
  }

  async load(onProgress) {
    let done = 0;
    // Un modèle qui ne se charge pas manque à l'appel, c'est tout : la mer s'ouvre sans lui.
    const load = (level) => Promise.all(FIELD.map((f) => (level === 'far' && f.model === 'net' ? Promise.resolve(null) : loadModel(f.model, level).catch(() => null)).then((m) => { onProgress(++done / FIELD.length / 2); return m; })));
    const [near, simple] = await Promise.all([load('lo'), load('far')]);
    const models = near.map((m, i) => m ?? simple[i]);
    if (models.filter(Boolean).length < 5) throw new Error('Trop peu de modèles chargés');
    const main = seeded(7), extra = seeded(77);
    const all = [], v = new THREE.Vector3();

    FIELD.forEach((spec, m) => {
      const model = models[m], rnd = spec.late ? extra : main;
      if (!model) return;
      const count = Math.max(2, Math.round(spec.count * this.density));
      const batch = ({ parts }) => {
        const b = { n: 0, dim: new THREE.InstancedBufferAttribute(new Float32Array(count), 1), parts: [] };
        for (const { geometry, material } of parts) {
          const g = geometry.clone(); g.setAttribute('aDim', b.dim);
          const mesh = new THREE.InstancedMesh(g, afloat(material, this.uniforms), count);
          mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          mesh.frustumCulled = false;
          this.group.add(mesh); b.parts.push(mesh);
        }
        this.kinds.push(b);
        return b;
      };
      // De loin, le modèle simplifié suffit : six fois moins de triangles, et on ne voit pas la différence.
      const kind = batch(model), light = simple[m] && spec.model !== 'container' ? batch(simple[m]) : kind;
      const stand = Q().setFromEuler(new THREE.Euler(...(spec.stand ?? [0, 0.35, 0])));
      for (let i = 0; i < count; i++) {
        const tiltX = spec.lie ? Math.PI / 2 : spec.tip && rnd() < 0.7 ? 1.35 : (rnd() - 0.5) * 0.9;
        const yaw = rnd() * 6.283;
        const pose = Q().setFromEuler(new THREE.Euler(0, yaw, 0))
          .multiply(Q().setFromEuler(new THREE.Euler(tiltX, 0, (rnd() - 0.5) * 0.9)));
        const size = spec.size * (0.88 + rnd() * 0.24);
        // Emprise réelle au sol de l'objet incliné, mesurée sur ses sommets.
        let r = 0, top = 0;
        for (const { geometry: { attributes: { position } } } of model.parts) {
          for (let k = 0; k < position.count; k += 2) {
            v.fromBufferAttribute(position, k).applyQuaternion(pose);
            r = Math.max(r, Math.hypot(v.x, v.z)); top = Math.max(top, v.y);
          }
        }
        const thick = spec.lie ? Math.min(model.size.x, model.size.z) : model.size.y;
        all.push({
          spec, kind, light, i, pose, stand, size, yaw,
          r: r * size + 0.14, top: top * size,
          wide: model.size.x * 0.5, long: (spec.lie ? model.size.y : model.size.z) * 0.5,
          lift: thick * (0.5 - spec.dip),
          phase: rnd() * 6.283, rate: 0.5 + rnd() * 0.7, delay: rnd(),
          pos: new THREE.Vector3(), quat: Q(), scale: 0, shown: false,
        });
      }
    });

    const pack = this.scatter(all, main, extra);
    this.horizon = new Horizon(this.uniforms);
    this.horizon.build(simple, pack, this.density < 1 ? 800 : 1500, seeded(21));
    this.group.add(this.horizon.group);
    this.contact = new Contact(this.objects.length, this.density < 1 ? 512 : 1024);
    this.pickHundred(main);
    // Deux chutes : à droite du texte sur un écran large, au-dessus sur un écran haut.
    this.sinkLayout(main, false); this.sinkLayout(seeded(31), true);
  }

  /** Les plus gros d'abord, puis les petits dans les trous. Un objet sans place n'est pas posé. */
  scatter(all, main, extra) {
    const pack = new Packing(3);
    const order = [...all].sort((a, b) => !!a.spec.late - !!b.spec.late || b.r - a.r);
    for (const o of order) {
      const rnd = o.spec.late ? extra : main;
      const box = o.spec.model === 'container';
      for (let tries = 0; tries < 90; tries++) {
        let x, z;
        if (box) { [x, z] = CONTAINERS[o.i % CONTAINERS.length]; if (tries) { x += (rnd() - 0.5) * 12; z += (rnd() - 0.5) * 12; } } else if (rnd() < (o.r > 1.1 ? 0.36 : 0.74)) {
          // Près de la trajectoire : c'est entre ceux-là qu'on navigue.
          z = 11 - rnd() * (11 - END + 34);
          const gap = o.r + (this.narrow ? 0.5 : 1.15);
          x = pathX(z, this.narrow) + (rnd() < 0.5 ? -1 : 1) * (gap + rnd() ** 1.25 * (this.narrow ? 8 : 14));
        } else {
          z = 6 - rnd() * (6 - FAR);
          x = (rnd() * 2 - 1) * Math.min(62, 15 + (9 - z) * 0.62);
        }
        if (z > END - 8 && Math.abs(x - pathX(z, this.narrow)) < o.r + (this.narrow ? 0.5 : 1.15)) continue;
        if (z > -1 && o.r > 1.2) continue;
        if (!pack.free(x, z, o.r)) continue;
        pack.add(x, z, o.r); o.x = x; o.z = z; this.objects.push(o);
        break;
      }
    }
    return pack;
  }

  /** 100 objets en plastique pour la grille, mélangés mais toujours dans le même ordre. */
  pickHundred(rnd) {
    const near = this.objects.filter((o) => o.spec.plastic).sort((a, b) => Math.abs(a.z - END) - Math.abs(b.z - END));
    const byModel = new Map();
    for (const o of near) (byModel.get(o.spec) ?? byModel.set(o.spec, []).get(o.spec)).push(o);
    const queues = [...byModel.values()], picked = [];
    for (let r = 0; picked.length < 100 && r < 200; r++) for (const q of queues) if (q[r] && picked.length < 100) picked.push(q[r]);
    for (let i = picked.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [picked[i], picked[j]] = [picked[j], picked[i]]; }
    picked.forEach((o, i) => { o.cell = i; });
  }

  /** Positions sous l'eau : tout tombe à la même vitesse, donc rien ne se rattrape. */
  sinkLayout(rnd, tall) {
    const H = 80, placed = [];
    const crowd = [...this.objects].sort((a, b) => (b.cell !== undefined) - (a.cell !== undefined) || a.delay - b.delay).slice(0, Math.round(860 * (tall ? 0.5 : this.density)));
    for (const o of crowd.sort((a, b) => b.size - a.size)) {
      o.sinkSize = o.size * (o.spec.model === 'container' ? 0.6 : 1);
      const r = o.sinkSize * 0.62;
      for (let tries = 0; tries < 60; tries++) {
        const z = tall ? -9 - rnd() ** 0.8 * 27 : -7 - rnd() * 34, y = rnd() * H;
        // Les objets proches restent à droite : le texte est à gauche.
        const x = tall ? (rnd() * 2 - 1) * (0.8 - z * 0.21) : z > -24 ? 1.5 + rnd() * 23 : (rnd() * 2 - 1) * 26;
        if (z > (tall ? -13 : -10) && r > (tall ? 0.8 : 1)) continue;
        const clash = placed.some((p) => { const dy = Math.abs(p.y - y), w = Math.min(dy, H - dy); return (p.x - x) ** 2 + (p.z - z) ** 2 + w * w < (p.r + r) ** 2; });
        if (clash) continue;
        placed.push({ x, y, z, r }); o[tall ? 'deepTall' : 'deepWide'] = { x, y: y / H, z };
        break;
      }
    }
  }

  /** s : { time, amp, grid, step, deep, top, bottom, fade, hover, camera, tall, foot } */
  update(s) {
    const m = new THREE.Matrix4(), v = new THREE.Vector3(), q = Q(), one = new THREE.Vector3();
    const swell = Q(), e = new THREE.Euler(), ball = new THREE.Sphere();
    const u = this.uniforms, floating = s.grid < 1 && s.deep === 0;
    u.uTime.value = s.time; u.uAmp.value = s.amp; u.uWet.value = floating ? 1 - clamp01(s.grid * 1.4) : 0; u.uFoot.value = s.foot * s.deep;
    const eye = s.camera.position;
    this.frustum.setFromProjectionMatrix(m.multiplyMatrices(s.camera.projectionMatrix, s.camera.matrixWorldInverse));
    for (const k of this.kinds) k.n = 0;
    const cz = CONTACT.z.value, reach = CONTACT.size / 2 + 4;
    let marks = 0;
    this.horizon.uniforms.uSink.value = ease(range(s.grid, 0, 0.6)) * 12;
    this.horizon.group.visible = s.grid < 0.6 && s.deep === 0;

    for (const o of this.objects) {
      const inGrid = o.cell !== undefined;
      o.shown = false; o.scale = 0; o.deep = s.tall ? o.deepTall : o.deepWide;
      if (s.deep === 0 && !inGrid && s.grid >= 1) continue;
      if (s.deep > 0 && !o.deep) continue;
      if (floating && !inGrid && o.z > s.camera.position.z + 30) continue;
      let scale = o.size, tint = 1;

      if (s.deep < 1) {
        const h = waveHeight(o.x, o.z, s.time, s.amp);
        o.pos.set(o.x, h + o.lift * o.size, o.z);
        e.set(Math.sin(s.time * o.rate + o.phase) * 0.09 * s.amp, 0, Math.cos(s.time * o.rate * 0.8 + o.phase) * 0.09 * s.amp);
        o.quat.copy(swell.setFromEuler(e)).multiply(o.pose);

        // Le disque d'aplat s'étend : chaque objet réagit quand il l'atteint.
        const from = Math.hypot(o.x, o.z - END);
        const g = ease(clamp01(s.grid * 1.7 - Math.min(1, from / 45) * 0.5 - o.delay * 0.2));
        if (inGrid) {
          v.set(((o.cell % 10) - 4.5) * 1.62, 1.2, (Math.floor(o.cell / 10) - 4.5) * 1.62 + END);
          o.pos.lerp(v, g); o.pos.y += Math.sin(g * Math.PI) * 3;
          o.quat.slerp(q.copy(FACE_UP).multiply(o.stand), g);
          scale = THREE.MathUtils.lerp(scale, 1.34, g);

          // Étapes : 9 recyclés, 12 brûlés, 79 restants.
          const kind = o.cell < 9 ? 0 : o.cell < 21 ? 1 : 2;
          const focus = (k) => clamp01(1 - Math.abs(s.step - k) * 1.8);
          const lit = kind === 0 ? focus(1) : kind === 1 ? focus(2) : clamp01((s.step - 2.4) * 2.4);
          tint = Math.max(lit, clamp01(1 - s.step * 2.2));
          if (kind === 0) scale *= 1 + focus(1) * 0.22;
          if (kind === 1) scale *= 1 - ease(clamp01((s.step - 2.15 - o.delay * 0.35) * 2.2));
          if (kind === 0) scale *= 1 - ease(clamp01((s.step - 2.3 - o.delay * 0.2) * 2));
          tint = THREE.MathUtils.lerp(1, tint, g);
        } else {
          const away = ease(clamp01((s.front - from + 2) / 7));
          o.pos.y -= away * 4; scale *= 1 - away;
        }
      }
      if (s.deep > 0) {
        const span = s.top - s.bottom;
        const f = (o.deep.y + (s.time * 0.27) / span) % 1;
        v.set(o.deep.x, s.top + s.lift - f * span, o.deep.z + END);
        const w = ease(clamp01(s.deep * 1.7 - o.delay * 0.7));
        if (inGrid && o.cell >= 21) { o.pos.lerp(v, w); scale = THREE.MathUtils.lerp(scale, o.sinkSize, w); } else { o.pos.copy(v); scale = o.sinkSize * w; }
        e.set(s.time * o.rate * 0.16 + o.phase, o.phase, s.time * o.rate * 0.11);
        o.quat.slerp(q.setFromEuler(e), w);
        scale *= clamp01(f * 14) * clamp01((1 - f) * 8) * (1 - s.fade);
      }
      if (s.hover === o) scale *= 1.07;
      o.scale = scale;
      if (scale < 0.01) continue;

      if (floating && Math.abs(o.z - cz) < reach) {
        const k = scale * u.uWet.value;
        this.contact.data.set([o.pos.x, o.pos.z, o.wide * k, o.long * k], marks * 4); 
        this.contact.yaw[marks * 2] = o.yaw; this.contact.yaw[marks++ * 2 + 1] = LEAKS.has(o.spec.item) ? 1 : 0;
      }
      ball.center.copy(o.pos); ball.radius = scale * 0.8;
      if (!this.frustum.intersectsSphere(ball)) continue;
      o.shown = true;
      m.compose(o.pos, o.quat, one.setScalar(scale));
      const kind = s.grid === 0 && s.deep === 0 && o.pos.distanceToSquared(eye) > 46 * 46 ? o.light : o.kind;
      const n = kind.n++;
      for (const p of kind.parts) p.setMatrixAt(n, m);
      kind.dim.setX(n, 1 - tint);
    }
    for (const k of this.kinds) {
      k.dim.needsUpdate = true;
      for (const p of k.parts) { p.count = k.n; p.visible = k.n > 0; p.instanceMatrix.needsUpdate = true; }
    }
    this.contact.geometry.instanceCount = marks;
    return floating;
  }

  /**
   * Objet sous le curseur : test rayon/sphère, sans toucher aux triangles.
   * Un objet caché derrière une vague ou sous la surface ne compte pas.
   */
  pick(ray, far, slack = 0.42) {
    let best = null, bestScore = Infinity;
    const v = new THREE.Vector3(), { origin: a, direction: d } = ray;
    const time = this.uniforms.uTime.value, amp = this.uniforms.uAmp.value, surface = this.uniforms.uWet.value > 0;
    for (const o of this.objects) {
      if (!o.shown || o.scale < 0.1) continue;
      v.subVectors(o.pos, a);
      const t = v.dot(d);
      if (t < 1 || t > far) continue;
      const r = o.scale * slack, miss = Math.sqrt(Math.max(0, v.lengthSq() - t * t)) / r;
      if (miss > 1) continue;
      const score = t + miss * r * 5;
      if (score >= bestScore) continue;
      if (surface) {
        let hidden = false;
        for (let k = 1; k <= 14 && !hidden; k++) {
          const s = ((t - r * 0.6) * k) / 14;
          hidden = a.y + d.y * s < waveHeight(a.x + d.x * s, a.z + d.z * s, time, amp) - 0.3;
        }
        if (hidden) continue;
      }
      best = o; bestScore = score;
    }
    return best;
  }
}
