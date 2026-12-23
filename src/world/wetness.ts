import * as THREE from 'three';
import { lampLit } from './lamplight.ts';

/** Wspólne dla wszystkich materiałów: mokry bruk, śnieg i to, ile światła przepuszczają liście. */
export const SURFACE = { uWet: { value: 0 }, uSnow: { value: 0 }, uGlow: { value: 1 }, uLit: { value: 0 } };

const HEAD = /* glsl */ `
uniform float uWet, uSnow;
float wHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float wNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + 1.0), f.x), f.y); }`;
const body = (ground: boolean) => /* glsl */ `
float wPool = 0.0;
if (uWet + uSnow > 0.001) {
  float wUp = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
  ${ground ? `
  vec2 wP = (vec4(-vViewPosition, 0.0) * viewMatrix).xz + cameraPosition.xz;
  float wN = wNoise(wP * 0.23) * 0.65 + wNoise(wP * 0.9) * 0.35;
  // Kałuże zbierają się w płytkich zagłębieniach; woda wygładza bruk.
  wPool = smoothstep(0.6, 0.7, wN) * smoothstep(0.5, 1.0, uWet) * smoothstep(0.75, 0.95, wUp);
  normal = normalize(mix(normal, nonPerturbedNormal, max(wPool * 0.96, uWet * 0.3)));
  // Śnieg wydeptany plackami, spod których widać kamień.
  float wCover = uSnow * mix(0.55, 1.0, smoothstep(0.3, 0.6, wN));` : `
  float wCover = uSnow;`}
  float wSnow = clamp(wCover * smoothstep(0.3, 0.72, wUp), 0.0, 1.0);
  diffuseColor.rgb *= 1.0 - uWet * (0.42 + 0.25 * wPool);
  roughnessFactor = mix(roughnessFactor * (1.0 - uWet * ${ground ? '0.5' : '0.3'}), 0.06, wPool);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.84, 0.9), wSnow);
  roughnessFactor = mix(roughnessFactor, 0.85, wSnow);
  metalnessFactor *= 1.0 - wSnow;
}`;

/** Samo światło latarni, bez deszczu i śniegu: dla ludzi. */
export function nightProof(root: THREE.Object3D) {
  root.traverse((o) => { const m = (o as THREE.Mesh).material; if (!(m instanceof THREE.MeshStandardMaterial) || m.userData.night) return; m.userData.night = true; const before = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { before.call(m, sh, r); lampLit(sh); }; m.customProgramCacheKey = () => `${key}|noc`; });
}

/** Dokłada pogodę do każdego zwykłego materiału pod `root`. Wywołać raz, przed pierwszą klatką. */
export function weatherProof(root: THREE.Object3D, ground: Set<THREE.Material>, done: Set<THREE.Material>) {
  root.traverse((o) => {
    const list = (o as THREE.Mesh).material; if (!list) return;
    for (const m of Array.isArray(list) ? list : [list]) {
      if (!(m instanceof THREE.MeshStandardMaterial) || done.has(m)) continue;
      done.add(m);
      const before = m.onBeforeCompile, key = m.customProgramCacheKey(), g = ground.has(m);
      m.onBeforeCompile = (sh, r) => {
        before.call(m, sh, r); Object.assign(sh.uniforms, SURFACE); lampLit(sh);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>${HEAD}`).replace('#include <emissivemap_fragment>', `${body(g)}\n#include <emissivemap_fragment>`)
          // Mapa otoczenia zna tylko niebo; w prawdziwej kałuży odbijałyby się też ciemniejsze domy.
          .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90 *= 1.0 - 0.42 * wPool;');
      };
      m.customProgramCacheKey = () => `${key}|pogoda${g}`;
    }
  });
}
