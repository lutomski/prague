import * as THREE from 'three';
import { PLATFORM, SLOPE, STATIONS } from './line.ts';

/**
 * Światło świetlówek liczone wprost: nieskończona linia lampy daje rozproszenie i smugę odbicia na każdej wytłoczce.
 * Tańsze od wielu źródeł światła i bez nich ciągnące się odbicia na metalu byłyby niemożliwe.
 */
const f = (v: number) => v.toFixed(3), [A, B] = STATIONS;
export const TRAINS = { value: [new THREE.Vector2(1e6, 0), new THREE.Vector2(1e6, 0), new THREE.Vector2(1e6, 0), new THREE.Vector2(1e6, 0), new THREE.Vector2(1e6, 0), new THREE.Vector2(1e6, 0)] };
const COMMON = /* glsl */ `
varying vec3 vW, vL; uniform vec2 uTrains[6];
float riseAt(float x) { return x > -310.0 ? clamp((x - ${f(A.foot)}) * ${f(A.out * SLOPE)}, 0.0, ${f(A.depth)}) : clamp((x - ${f(B.foot)}) * ${f(B.out * SLOPE)}, 0.0, ${f(B.depth)}); }
float band(float x, float c, float w) { return 1.0 - smoothstep(w, w + 5.0, abs(x - c)); }
vec3 strip(vec2 P, vec3 N, vec3 V, vec2 L, float rough, vec3 dif, vec3 spe) {
  vec2 d = L - P; float r = max(length(d), 0.25);
  vec3 o = dif * (0.12 + 0.88 * max(0.0, dot(N.yz, d / r))) / r, R = reflect(-V, N); float q = length(R.yz); vec2 e = R.yz / max(q, 1e-3);
  float w = 0.09 + rough * rough * r * 1.7 / max(q, 0.3), off = abs(d.x * e.y - d.y * e.x);
  return o + spe * step(0.0, dot(d, e)) * exp(-off * off / (w * w)) * (0.62 / w);
}`;
export function lit<T extends THREE.MeshStandardMaterial>(m: T, inside = false): T {
  m.onBeforeCompile = (s) => {
    s.uniforms.uTrains = TRAINS;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vL;').replace('#include <project_vertex>', `#include <project_vertex>
vL = transformed; vec4 wq = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
wq = instanceMatrix * wq;
#endif
vW = (modelMatrix * wq).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${COMMON}`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ vec3 wn = inverseTransformDirection(normal, viewMatrix), wv = normalize(cameraPosition - vW), sum = vec3(0.0); float amb = 1.0;
${inside ? `vec2 P = vL.yz; sum = strip(P, wn, wv, vec2(2.26, 0.56), material.roughness, material.diffuseContribution, material.specularColorBlended) + strip(P, wn, wv, vec2(2.26, -0.56), material.roughness, material.diffuseContribution, material.specularColorBlended); sum *= 0.62;`
: `float g = riseAt(vW.x); if (abs(vW.z) > 3.5 && vW.y < g - 2.0) g = 0.0; float side = smoothstep(3.0, 4.9, abs(vW.z)) * (g > 0.0 ? 0.0 : 1.0), on = max(band(vW.x, 0.0, ${f(PLATFORM)}), band(vW.x, ${f(B.x)}, ${f(PLATFORM)})), m = vW.z < 0.0 ? -1.0 : 1.0;
  vec2 P = vec2(vW.y - g, vW.z); vec3 mid = vec3(0.0), edge = vec3(0.0);
  if (side < 0.999) mid = strip(P, wn, wv, vec2(3.55, 1.35), material.roughness, material.diffuseContribution, material.specularColorBlended) + strip(P, wn, wv, vec2(3.55, -1.35), material.roughness, material.diffuseContribution, material.specularColorBlended);
  if (side > 0.001) edge = strip(P, wn, wv, vec2(3.85, 6.9 * m), material.roughness, material.diffuseContribution, material.specularColorBlended) * 1.5 * on;
  sum = mix(mid, edge, side); amb = mix(1.0, 0.035 + 0.965 * on, side);
  // Okna przejeżdżającego pociągu oświetlają ścianę tunelu.
  if (side > 0.5 && on < 0.9) for (int i = 0; i < 6; i++) if (uTrains[i].y * m > 0.0) amb += 0.55 * (1.0 - smoothstep(46.0, 52.0, abs(vW.x - uTrains[i].x))) * smoothstep(-0.4, 1.2, vW.y) * (1.0 - on);`}
  reflectedLight.indirectDiffuse *= amb; reflectedLight.indirectSpecular *= amb; reflectedLight.directDiffuse += sum * 1.35; }`);
  };
  m.customProgramCacheKey = () => `metro${inside}`; return m;
}
