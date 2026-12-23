import * as THREE from 'three';

/**
 * Un niveau qui monte dans l'image, derrière les objets.
 * uGrain = 0 : la surface de l'eau que la caméra traverse.
 * uGrain = 1 : des fragments blancs qui s'accumulent jusqu'à remplir l'écran.
 */
export class Level {
  constructor() {
    this.uniforms = {
      uLevel: { value: 0 }, uGrain: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 },
      uCell: { value: 6 }, uColor: { value: new THREE.Color() }, uLine: { value: new THREE.Color('#8fb4ff') },
    };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.uniforms, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */`
        varying vec2 vUv; uniform float uLevel, uGrain, uTime, uAspect, uCell; uniform vec3 uColor, uLine;
        float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
        void main(){
          float x = vUv.x * uAspect;
          float swell = sin(x*2.1 + uTime*0.9)*0.020 + sin(x*4.7 - uTime*1.3)*0.009 + sin(x*11.0 + uTime*2.1)*0.003;
          float depth = uLevel*1.1 - 0.05 + swell*(1.0 - 0.4*uGrain) - vUv.y;
          vec3 col = uColor;
          if (uGrain > 0.5) {
            // Trois tailles de fragments : de plus en plus serrés à mesure qu'on descend.
            float fill = max(0.0, (depth + 0.05) / 0.34);
            float on = step(1.0, fill);
            for (int i = 0; i < 3; i++) {
              float s = uCell * (1.0 + float(i)*0.9);
              vec2 g = gl_FragCoord.xy/s + float(i)*17.3, id = floor(g), f = abs(fract(g) - 0.5);
              float r = hash(id + float(i)*7.0);
              on = max(on, step(r, fill*fill*0.9) * step(f.x + f.y*0.7, 0.30 + 0.55*clamp(fill, 0.0, 1.0)));
            }
            if (on < 0.5) discard;
          } else {
            if (depth < 0.0) discard;
            col = mix(uLine, uColor, smoothstep(0.0, 0.007, depth));
            col += uLine * 0.07 * exp(-depth*9.0);
          }
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -100; this.mesh.visible = false;
  }

  /** level : 0 = rien, 1 = tout l'écran. */
  set(level, grain, color, time, aspect, px) {
    const u = this.uniforms;
    this.mesh.visible = level > 0 && level < 1;
    u.uLevel.value = level * (grain ? 1.36 : 1.06); u.uGrain.value = grain; u.uTime.value = time;
    u.uAspect.value = aspect; u.uCell.value = 5 * px; u.uColor.value.copy(color);
  }
}
