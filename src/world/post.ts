import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { N8AOPass } from 'n8ao';

/** Ostatni krok jak w aparacie: ekspozycja, krzywa filmowa, lekkie ciepło, winieta i ziarno. */
const GRADE = {
  name: 'Kolor', uniforms: { tDiffuse: { value: null }, uExp: { value: 1 }, uWarm: { value: 1 }, uT: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uExp, uWarm, uT;
    vec3 agxFit(vec3 x) { vec3 a = x * x, b = a * a; return 15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + 0.4298 * a + 0.1191 * x - 0.00232; }
    vec3 agx(vec3 v) {
      const mat3 m = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
      const mat3 inv = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
      v = clamp((log2(max(m * v, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0);
      v = agxFit(v);
      // Krzywa „punchy”: więcej kontrastu i nasycenia niż w neutralnym AgX.
      float l = dot(v, vec3(0.2126, 0.7152, 0.0722));
      v = pow(v, vec3(1.32)); l = pow(l, 1.32); v = l + 1.32 * (v - l);
      return clamp(inv * v, 0.0, 1.0);
    }
    float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uT) * 43758.5453); }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      c = max(c, 0.0) * uExp;
      vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.42;
      c = agx(c);
      c *= mix(vec3(0.985, 0.995, 1.02), vec3(1.025, 1.0, 0.965), uWarm * smoothstep(0.1, 0.75, dot(c, vec3(0.333))));
      // AgX zwraca wartości już zakodowane krzywą zbliżoną do sRGB.
      gl_FragColor = vec4(c + (h(vUv) - 0.5) * 0.012, 1.0);
    }`,
};

export interface Post { render(t: number, dt: number): void; resize(w: number, h: number, ratio: number): void; grade: ShaderPass; dispose(): void }
export function createPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, ao: boolean, bloom: boolean, reach = 2.6): Post {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: ao ? 0 : 4 }), comp = new EffectComposer(renderer, target);
  let n8: InstanceType<typeof N8AOPass> | null = null;
  if (ao) {
    n8 = new N8AOPass(scene, cam, 1, 1);
    Object.assign(n8.configuration, { aoRadius: reach, distanceFalloff: 1, intensity: Math.min(2.6, 1.2 + reach * 0.5), gammaCorrection: false, halfRes: true, depthAwareUpsampling: true });
    n8.setQualityMode('Performance');
    comp.addPass(n8);
  } else comp.addPass(new RenderPass(scene, cam));
  const glow = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.13, 0.7, 1.5);
  if (bloom) comp.addPass(glow);
  const grade = new ShaderPass(GRADE);
  comp.addPass(grade);
  if (ao) comp.addPass(new SMAAPass());
  return {
    grade, dispose() {
      // N8AOPass nie zwalnia własnych buforów, więc robimy to za niego.
      for (const v of n8 ? Object.values(n8) : []) if (v && v !== scene && v !== cam && v !== renderer && typeof v.dispose === 'function') { v.material?.dispose?.(); v.dispose(); }
      for (const p of comp.passes) p.dispose(); comp.dispose(); },
    render(t, dt) { grade.uniforms.uT.value = t % 10; comp.render(dt); },
    resize(w, h, ratio) { comp.setPixelRatio(ratio); comp.setSize(w, h); },
  };
}
