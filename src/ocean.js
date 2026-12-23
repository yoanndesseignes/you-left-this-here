import * as THREE from 'three';
import { waterTexture } from './water-texture.js';

// [direction x, direction z, amplitude, longueur d'onde, vitesse]
const WAVES = [
  [0.2, 1.0, 0.46, 23, 1.4],
  [-0.7, 0.7, 0.27, 14, 1.3],
  [0.9, 0.35, 0.16, 8.5, 1.2],
  [-0.35, -0.9, 0.085, 5.2, 1.1],
  [0.6, -0.75, 0.05, 3.3, 1.0],
  [-0.95, -0.2, 0.03, 2.2, 1.0],
].map(([x, z, a, len, speed]) => {
  const n = Math.hypot(x, z);
  const k = (Math.PI * 2) / len;
  return { x: (x / n) * k, z: (z / n) * k, a, w: Math.sqrt(9.8 * k) * 0.42 * speed };
});

/** Même formule que le shader : les objets suivent exactement la surface. */
export function waveHeight(x, z, time, amp) {
  let y = 0;
  for (const w of WAVES) y += w.a * Math.sin(w.x * x + w.z * z + w.w * time);
  return y * amp;
}

/** waveH(p, t, g) en GLSL : hauteur, et pente dans g. */
export const WAVE_GLSL = `float waveH(vec2 p, float t, out vec2 g) { float h = 0.0, ph; g = vec2(0.0);
${WAVES.map(({ x, z, a, w }) => `ph = ${x.toFixed(5)}*p.x + ${z.toFixed(5)}*p.y + ${w.toFixed(5)}*t; h += ${a.toFixed(4)}*sin(ph); g += vec2(${x.toFixed(5)}, ${z.toFixed(5)})*${a.toFixed(4)}*cos(ph);`).join('\n')}
return h; }`;

/** Zone couverte par la carte de contact. Son centre avance avec la caméra. */
export const CONTACT = { size: 128, z: { value: -40 } };

export class Ocean {
  constructor(segments) {
    this.uniforms = {
      uTime: { value: 0 }, uAmp: { value: 1 }, uFront: { value: -1 }, uCenter: { value: 0 },
      uSky: { value: new THREE.Color() }, uFlatColor: { value: new THREE.Color('#0033bb') },
      uDeep: { value: new THREE.Color('#000616') }, uLit: { value: new THREE.Color('#072a6c') },
      uHaze: { value: new THREE.Color() }, uOil: { value: 1 },
      uWater: { value: waterTexture() }, uContact: { value: null }, uCz: CONTACT.z,
      uText: { value: null }, uRect: { value: new THREE.Vector4(0, 0, 1, 1) }, uTextZ: { value: -30 },
      uFog: { value: new THREE.Vector2(70, 320) },
    };
    // Maillage plus dense près du centre : les vagues proches sont fines, les lointaines suffisantes.
    const geometry = new THREE.PlaneGeometry(2, 2, segments, segments).rotateX(-Math.PI / 2);
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const bend = (v) => Math.sign(v) * (0.13 * Math.abs(v) + 0.87 * Math.abs(v) ** 3) * 350;
      pos.setXYZ(i, bend(pos.getX(i)), 0, bend(pos.getZ(i)));
    }
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        uniform float uTime, uAmp;
        varying vec3 vW;
        ${WAVE_GLSL}
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vec2 g; w.y += waveH(w.xz, uTime, g) * uAmp; vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        uniform float uTime, uFront, uAmp, uTextZ, uCz, uCenter;
        uniform vec3 uSky, uDeep, uLit, uFlatColor, uHaze; uniform float uOil;
        uniform vec4 uRect; uniform vec2 uFog;
        uniform sampler2D uText, uWater, uContact;
        varying vec3 vW;
        ${WAVE_GLSL}
        void main() {
          vec3 toCam = cameraPosition - vW; float dist = length(toCam); vec3 V = toCam / dist;
          vec2 q = vW.xz, g; float t = uTime;
          float h = waveH(q, t, g);

          // Trois échelles de vaguelettes qui glissent l'une sur l'autre.
          mat2 r1 = mat2(0.80, 0.60, -0.60, 0.80), r2 = mat2(0.36, -0.93, 0.93, 0.36);
          vec4 a = texture2D(uWater, q*0.058 + t*vec2(0.006, 0.011));
          vec4 b = texture2D(uWater, r1*q*0.155 + t*vec2(-0.014, 0.017));
          vec4 c = texture2D(uWater, r2*q*0.43 + t*vec2(0.03, -0.022));
          vec4 f = texture2D(uWater, r1*r2*q*1.15 + t*vec2(-0.05, 0.04));
          vec2 ripple = (a.xy-0.5)*0.46 + (b.xy-0.5)*r1*0.62 + (c.xy-0.5)*r2*0.50 + (f.xy-0.5)*0.34 * (1.0 - smoothstep(6.0, 30.0, dist));

          vec2 cu = (q - vec2(0.0, uCz)) / ${CONTACT.size.toFixed(1)} + 0.5;
          vec2 inside = step(vec2(0.0), cu) * step(cu, vec2(1.0));

          // Pétrole : de grandes nappes étirées par le courant, et des fuites autour des bidons.
          vec2 drift = (texture2D(uWater, q*0.019 + t*vec2(0.0016, -0.0011)).xy - 0.5) * 9.0;
          drift += (texture2D(uWater, r1*q*0.061 - t*vec2(0.0022, 0.0013)).xy - 0.5) * 2.6;
          float leak = texture2D(uContact, cu + drift*0.0042).b * inside.x * inside.y;
          float sheet = texture2D(uWater, (q*vec2(1.0, 0.55) + drift)*0.0105 + t*0.0007).z
                      + (texture2D(uWater, r2*(q + drift*1.6)*0.034).z - 0.5)*0.42;
          float film = sheet - 0.60 + leak*0.17;
          float oil = smoothstep(0.045, 0.13, film) * uOil;
          float thin = oil * (1.0 - smoothstep(0.12, 0.30, film));
          ripple *= 1.0 - 0.55*oil; // une nappe d'huile calme les vaguelettes
          vec2 slope = (g + ripple) * uAmp;
          vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
          if (!gl_FrontFacing) N = -N;

          float nv = max(dot(N, V), 0.0);
          // Au loin, les pentes se moyennent : on borne le reflet pour éviter le miroir.
          float fres = 0.02 + 0.98*pow(1.0-nv, 5.0);
          fres = fres / (1.0 + fres*mix(0.75, 1.3, smoothstep(10.0, 90.0, dist)));

          // Corps de l'eau : sombre dans les creux, plus clair là où la lumière traverse les crêtes.
          float crest = smoothstep(-0.7, 1.0, h + (a.z-0.5)*0.7);
          vec3 body = mix(uDeep, uLit, crest*crest*0.55 + 0.05);
          vec3 L = normalize(vec3(-6.0, 12.0, 7.0));
          body *= 0.35 + 0.8*max(dot(N, L), 0.0);
          body += uLit * pow(max(dot(-V.xz, normalize(slope + 1e-4)), 0.0), 2.0) * crest * 0.14;

          // Ciel reflété : clair à l'horizon, profond au zénith, voilé de nuages.
          // Normale plus calme pour les reflets : ils restent liquides, sans grain.
          vec2 calm = (g + (a.xy-0.5)*0.46 + (b.xy-0.5)*r1*0.50 + (c.xy-0.5)*r2*0.34) * uAmp;
          vec3 Nr = normalize(vec3(-calm.x, 1.0, -calm.y));
          if (!gl_FrontFacing) Nr = -Nr;
          vec3 R = reflect(-V, Nr);
          float up = clamp(R.y, 0.0, 1.0);
          float veil = textureLod(uWater, R.xz/(up+0.35)*0.05 + 0.3, 3.0).z;
          vec3 sky = mix(uSky*0.44 + vec3(0.015,0.035,0.05), uSky*0.10, pow(up, 0.5));
          sky = mix(sky, vec3(0.14,0.24,0.42), smoothstep(0.5, 0.85, veil)*0.30);
          body = mix(body, vec3(0.0016, 0.0030, 0.0085), oil*0.78);
          // Un rayon qui repart vers le bas retombe sur une autre vague, pas sur le ciel.
          sky = mix(body*1.25 + uLit*0.05, sky, smoothstep(-0.22, 0.16, R.y));
          vec3 col = mix(body, sky, fres);

          // Reflet du titre, brisé et étiré verticalement par les vagues.
          float tt = (uTextZ - vW.z) / R.z;
          if (tt > 0.0) {
            vec3 hit = vW + R*tt; float sum = 0.0;
            for (int i = 0; i < 6; i++) {
              vec2 uv = (hit.xy + vec2(0.05*float(i-3), (float(i)-2.5)*(0.15 + tt*0.018)) - uRect.xy) / uRect.zw;
              vec2 e = smoothstep(vec2(0.0), vec2(0.03), uv) * smoothstep(vec2(0.0), vec2(0.03), 1.0-uv);
              sum += textureLod(uText, uv, 3.5).a * e.x * e.y;
            }
            col = mix(col, vec3(0.30,0.56,1.0), smoothstep(0.0, 1.0, sum/6.0) * fres * 0.62);
          }
          // Irisation d'un film mince : la teinte dépend de l'épaisseur et de l'angle de vue.
          float depth = film*8.5 + (b.z - 0.5)*0.7 + (1.0 - nv)*0.8 + drift.x*0.05;
          vec3 irid = 0.5 + 0.5*cos(6.2832*(depth*vec3(1.0, 1.21, 1.46) + vec3(0.02, 0.36, 0.62)));
          irid = pow(irid, vec3(1.9)) * vec3(0.95, 0.72, 1.15);
          col += irid * thin * (0.036 + 0.36*fres) * (0.55 + 0.45*max(dot(N, L), 0.0));

          // Un scintillement discret du soleil, jamais un éclat blanc.
          col += vec3(1.0,0.95,0.86) * pow(max(dot(R, L), 0.0), 90.0) * 0.16;

          // Objets posés sur l'eau : ombre portée, eau assombrie au contact, liseré d'écume.
          vec2 ct = texture2D(uContact, cu + ripple*0.004).rg * inside.x * inside.y;
          col *= 1.0 - 0.42*ct.g;
          col *= 1.0 - 0.45*smoothstep(0.25, 0.9, ct.r);

          // Écume : dentelle fine, seulement sur les crêtes qui cassent et autour des objets.
          float lace = texture2D(uWater, q*0.17 + ripple*0.35 + t*0.004).a * 0.55 + texture2D(uWater, r1*q*0.71 + ripple*0.3 - t*0.006).a * 0.6;
          float breaking = smoothstep(0.62, 1.15, h + (b.z-0.5)*0.9 + (a.z-0.5)*0.8);
          float ring = smoothstep(0.42, 0.66, a.z*0.5 + b.z*0.5) * smoothstep(0.08, 0.3, ct.r) * (1.0 - smoothstep(0.42, 0.85, ct.r));
          float foam = breaking * smoothstep(0.42, 1.0, lace) * smoothstep(0.3, 0.7, c.z) * 0.8 + breaking*breaking*0.10
                     + ring * smoothstep(0.35, 0.95, lace) * 0.42;
          foam *= (1.0 - smoothstep(60.0, 150.0, dist)) * (1.0 - 0.75*oil);
          col = mix(col, vec3(0.52,0.61,0.73), clamp(foam, 0.0, 0.85) * min(uAmp, 1.0));

          col = mix(col, uHaze, smoothstep(uFog.x, uFog.y, dist));
          // Un disque d'aplat s'ouvre au centre de la grille et repousse la mer.
          if (uFront > 0.0) {
            float edge = uFront - length(q - vec2(0.0, uCenter)) + (texture2D(uWater, q*0.045 + t*0.004).z - 0.5)*7.0 + (b.z - 0.5)*1.6;
            col = mix(col, vec3(0.62,0.74,0.95), smoothstep(-0.9, 0.0, edge)*0.75);
            col = mix(col, uFlatColor, smoothstep(0.0, 0.12, edge));
          }
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
  }
}

/** Carte vue de dessus : contact avec l'eau (R), ombre portée (G), fuite de pétrole (B). */
export class Contact {
  constructor(count, size) {
    this.target = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false });
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    this.data = new Float32Array(count * 4); // x, z, demi-largeur, demi-longueur
    this.yaw = new Float32Array(count * 2); // angle, fuite (0 ou 1)
    this.aData = new THREE.InstancedBufferAttribute(this.data, 4).setUsage(THREE.DynamicDrawUsage);
    this.aYaw = new THREE.InstancedBufferAttribute(this.yaw, 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aData', this.aData); g.setAttribute('aYaw', this.aYaw);
    g.instanceCount = count;
    this.geometry = g;
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uCz: CONTACT.z },
      vertexShader: /* glsl */`
        uniform float uCz; attribute vec4 aData; attribute vec2 aYaw; varying vec2 vP; varying vec2 vE; varying float vYaw, vLeak;
        void main(){ float r = max(aData.z, aData.w); vP = position.xy * r * mix(2.7, 6.0, aYaw.y); vE = aData.zw; vYaw = aYaw.x; vLeak = aYaw.y;
          gl_Position = vec4((aData.xy + vP - vec2(0.0, uCz)) / ${(CONTACT.size / 2).toFixed(1)}, 0.0, r > 0.01 ? 1.0 : 0.0); }`,
      fragmentShader: /* glsl */`
        varying vec2 vP; varying vec2 vE; varying float vYaw, vLeak;
        float d(vec2 p){ float c = cos(vYaw), s = sin(vYaw); p = vec2(c*p.x - s*p.y, s*p.x + c*p.y);
          vec2 e = vE*0.55, k = abs(p) - e; return (length(max(k, 0.0)) + min(max(k.x, k.y), 0.0)) / min(vE.x, vE.y) - 0.45; }
        void main(){
          float contact = 1.0 - smoothstep(-0.15, 0.85, d(vP));
          float r = min(vE.x, vE.y); vec2 dir = vec2(0.5, -0.58) * r;
          float shade = 0.0;
          for (int i = 1; i <= 4; i++) shade = max(shade, (1.0 - smoothstep(-0.3, 0.45, d(vP - dir*float(i)*0.42))) * (1.0 - float(i)*0.12));
          gl_FragColor = vec4(contact, shade, vLeak * pow(1.0 - min(length(vP) / (6.0*max(vE.x, vE.y)), 1.0), 1.4), 1.0);
        }`,
    }));
    mesh.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(mesh);
    this.camera = new THREE.Camera();
  }

  render(renderer) {
    this.aData.needsUpdate = true; this.aYaw.needsUpdate = true;
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x000000, 0); renderer.clear();
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(null);
  }
}
