import * as THREE from 'three';

/**
 * Lumière d'ambiance : un ciel voilé au-dessus, la mer bleue en dessous.
 * Remplace l'éclairage de studio, dont les reflets nets faisaient « plastique neuf ».
 */
export function skyLight(renderer) {
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      varying vec3 vP;
      float cloud(vec3 p){ return 0.5 + 0.25*sin(p.x*3.1+p.z*1.7) + 0.15*sin(p.z*5.3-p.x*2.2+1.0) + 0.1*sin(p.x*9.0+p.y*7.0+p.z*6.0); }
      void main(){
        vec3 d = normalize(vP);
        vec3 zenith = vec3(0.30, 0.48, 0.95), horizon = vec3(0.92, 1.0, 1.12), sea = vec3(0.01, 0.05, 0.24);
        vec3 c = mix(horizon, zenith, smoothstep(0.0, 0.85, d.y));
        c = mix(c, vec3(1.25), cloud(d) * 0.55 * smoothstep(0.02, 0.3, d.y));
        float sun = max(dot(d, normalize(vec3(-6.0, 12.0, 7.0))), 0.0);
        c += vec3(1.0, 0.9, 0.74) * (pow(sun, 14.0) * 2.6 + pow(sun, 3.0) * 0.5);
        c = mix(sea, c, smoothstep(-0.10, 0.06, d.y));
        gl_FragColor = vec4(c, 1.0);
      }`,
  })));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(scene, 0.02).texture;
  pmrem.dispose();
  return texture;
}

const NOISE = /* glsl */`
  varying vec3 vObj;
  float nh(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float nn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
    return mix(mix(mix(nh(i),nh(i+vec3(1,0,0)),f.x),mix(nh(i+vec3(0,1,0)),nh(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(nh(i+vec3(0,0,1)),nh(i+vec3(1,0,1)),f.x),mix(nh(i+vec3(0,1,1)),nh(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

/**
 * Usure commune à tous les objets : brillance limitée, salissure, sel.
 * dirt : salissure, metal : part de métal gardée (0 à 1). À appeler depuis onBeforeCompile.
 */
export function weather(sh, dirt, metal = 0.45) {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      float grime = 0.62*nn((vObj+2.0)*5.0) + 0.38*nn((vObj+2.0)*17.0);
      float stain = smoothstep(0.42, 0.78, grime) * ${dirt.toFixed(2)};
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.50,0.45,0.36), stain);`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor + stain*0.25, 0.5, 1.0);`)
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\nmetalnessFactor *= ${metal.toFixed(2)};`);
}

export function weathered(material, dirt = 0.4) {
  const m = material.clone();
  m.onBeforeCompile = (sh) => weather(sh, dirt, 0.7);
  return m;
}
