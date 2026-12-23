import * as THREE from 'three';
import type { CityData } from '../data/types.ts';
import { pointInRing, unpack } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import type { Deck } from './decks.ts';
import type { Terrain } from './terrain.ts';

/** Zasięg latarni w metrach. */
export const REACH = 19;
/** p: siła względem zwykłej latarni. */
export interface Lamp { x: number; y: number; z: number; p?: number }
export interface Area { x0: number; z0: number; w: number; h: number }
const HEAD = 4.2, LOW = -10, SPAN = 150;
const level = (y: number) => Math.max(0, Math.min(255, Math.round(((y - LOW) / SPAN) * 255)));

/**
 * Mapa światła latarni, metr na piksel: RG to kierunek do latarni, B jasność (pierwiastek), A wysokość klosza.
 * Setki prawdziwych świateł byłyby za drogie, a latarnie i kamienice się nie ruszają.
 */
export function castLamps(lamps: Lamp[], a: Area, wall: (x: number, z: number) => boolean): Uint8Array<ArrayBuffer> {
  const n = a.w * a.h, sum = new Float32Array(n), dx = new Float32Array(n), dz = new Float32Array(n), ys = new Float32Array(n), yw = new Float32Array(n), solid = new Int8Array(n);
  const full = (i: number, j: number) => { const k = j * a.w + i; return (solid[k] ||= wall(a.x0 + i + 0.5, a.z0 + j + 0.5) ? 1 : -1) > 0; };
  for (const l of lamps) {
    const lx = l.x - a.x0, lz = l.z - a.z0;
    for (let j = Math.max(0, Math.floor(lz - REACH)); j < Math.min(a.h, lz + REACH); j++) for (let i = Math.max(0, Math.floor(lx - REACH)); i < Math.min(a.w, lx + REACH); i++) {
      const ox = lx - i - 0.5, oz = lz - j - 0.5, d = Math.hypot(ox, oz); if (d >= REACH) continue;
      const k = j * a.w + i, f = (1 - (d / REACH) ** 2) ** 2, w = f * (HEAD ** 3 / (d * d + HEAD * HEAD) ** 1.5); ys[k] += l.y * f; yw[k] += f; const v = w * (l.p ?? 1);
      if (full(i, j)) continue;
      let free = true; for (let s = 1; s < d - 1 && free; s++) free = !full(Math.floor(i + 0.5 + (ox / d) * s), Math.floor(j + 0.5 + (oz / d) * s));
      if (free) { sum[k] += v; dx[k] += ox * v; dz[k] += oz * v; }
    }
  }
  const out = new Uint8Array(n * 4);
  for (let j = 0; j < a.h; j++) for (let i = 0; i < a.w; i++) {
    const k = j * a.w + i; let from = k;
    // Piksel tuż za licem muru bierze światło sprzed ściany, inaczej elewacja miałaby ciemną obwódkę.
    if (solid[k] > 0) for (const q of [i > 0 ? k - 1 : k, i < a.w - 1 ? k + 1 : k, j > 0 ? k - a.w : k, j < a.h - 1 ? k + a.w : k]) if (sum[q] > sum[from]) from = q;
    const s = sum[from]; out[k * 4] = out[k * 4 + 1] = 128; if (yw[k]) out[k * 4 + 3] = level(ys[k] / yw[k]); if (!s) continue;
    out[k * 4] = Math.round((dx[from] / s / REACH) * 127 + 128); out[k * 4 + 1] = Math.round((dz[from] / s / REACH) * 127 + 128); out[k * 4 + 2] = Math.min(255, Math.round(Math.sqrt(s / 2) * 255));
  }
  return out;
}

/** Podświetlone nocą kościoły, wieże, zamek i most Karola: R siła, G wysokość podstawy. */
function floods(city: CityData, terrain: Terrain, charles: Deck, a: Area): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(a.w * a.h * 4);
  const fill = (ring: P2[], grow: number, power: number, base: number) => {
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
    for (let j = Math.max(0, Math.floor(Math.min(...zs) - a.z0 - grow)); j <= Math.min(a.h - 1, Math.max(...zs) - a.z0 + grow); j++) for (let i = Math.max(0, Math.floor(Math.min(...xs) - a.x0 - grow)); i <= Math.min(a.w - 1, Math.max(...xs) - a.x0 + grow); i++) {
      const x = a.x0 + i + 0.5, z = a.z0 + j + 0.5; let hit = pointInRing(x, z, ring);
      for (let k = 0; k < 8 && !hit; k++) hit = pointInRing(x + Math.cos(k * 0.785) * grow, z + Math.sin(k * 0.785) * grow, ring);
      const q = (j * a.w + i) * 4; if (!hit || out[q] >= power * 255) continue;
      out[q] = Math.round(power * 255); out[q + 1] = level(base);
    }
  };
  for (const b of city.buildings) {
    const ring = unpack(b.o), [x, z] = ring[0], castle = Math.hypot((x + 740) / 210, (z + 410) / 110) < 1;
    if (b.k === 'church' || b.k === 'tower') { if (b.e > 9 || b.b > 0) fill(ring, 2, 1, terrain.baseUnder(ring)); } else if (castle && b.e > 8) fill(ring, 2, 0.62, terrain.baseUnder(ring));
  }
  const l: P2[] = [], r: P2[] = []; for (let s = 0; s <= charles.length; s += 8) { const o = charles.at(s); l.push([o.p[0] - o.d[1] * 7, o.p[1] + o.d[0] * 7]); r.unshift([o.p[0] + o.d[1] * 7, o.p[1] - o.d[0] * 7]); }
  fill([...l, ...r], 1, 0.5, 0);
  return out;
}

/** Wspólne dla wszystkich materiałów. */
export const LAMPLIGHT = { uLamp: { value: null as THREE.Texture | null }, uArea: { value: new THREE.Vector4(0, 0, 1, 1) }, uLamps: { value: 0 } };
export function layLamps(lamps: Lamp[], city: CityData, terrain: Terrain, charles: Deck, a: Area, wall: (x: number, z: number) => boolean) {
  const d = new Uint8Array(a.w * a.h * 8); d.set(castLamps(lamps, a, wall)); d.set(floods(city, terrain, charles, a), a.w * a.h * 4);
  const t = new THREE.DataTexture(d, a.w, a.h * 2); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  LAMPLIGHT.uLamp.value = t; LAMPLIGHT.uArea.value.set(a.x0, a.z0, a.w, a.h);
}

const PARS = /* glsl */ `
uniform sampler2D uLamp; uniform vec4 uArea; uniform float uLamps;`;
const LIGHT = /* glsl */ `
if (uLamps > 0.001) {
  vec3 lP = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz + cameraPosition, lG = inverseTransformDirection(nonPerturbedNormal, viewMatrix), lN = inverseTransformDirection(normal, viewMatrix), lV = normalize(cameraPosition - lP);
  vec2 lU = (lP.xz + lG.xz * 0.9 - uArea.xy) / uArea.zw;
  if (lU.x > 0.001 && lU.x < 0.999 && lU.y > 0.001 && lU.y < 0.999) {
    vec4 lA = textureLod(uLamp, vec2(lU.x, lU.y * 0.5), 0.0), lB = textureLod(uLamp, vec2(lU.x, 0.5 + lU.y * 0.5), 0.0);
    vec3 lamp = vec3(1.0, 0.56, 0.24), skin = diffuseColor.rgb * (1.0 - 0.6 * metalnessFactor);
    float over = lP.y - (lA.a * ${SPAN.toFixed(1)} + ${LOW.toFixed(1)}), power = lA.b * lA.b * 2.0 * smoothstep(-7.0, -4.8, over) * exp(-max(over - 0.5, 0.0) * 0.42);
    vec3 lD = normalize(vec3((lA.r * 2.0 - 1.004) * ${REACH.toFixed(1)}, clamp(-over, -2.5, 6.0), (lA.g * 2.0 - 1.004) * ${REACH.toFixed(1)}));
    reflectedLight.directDiffuse += skin * lamp * power * uLamps * (0.22 + 0.78 * max(dot(lN, lD), 0.0)) * 1.5;
    float gloss = 1.0 - roughnessFactor; reflectedLight.directSpecular += lamp * power * uLamps * gloss * gloss * pow(max(dot(lN, normalize(lD + lV)), 0.0), mix(12.0, 260.0, gloss * gloss)) * 2.6;
    // Reflektory stoją przy ziemi, więc światło słabnie ku górze i omija połacie dachów.
    float high = max(lP.y - (lB.g * ${SPAN.toFixed(1)} + ${LOW.toFixed(1)}), 0.0);
    reflectedLight.directDiffuse += skin * vec3(1.0, 0.68, 0.36) * lB.r * uLamps * (0.3 + 0.7 * exp(-high / 26.0)) * (0.16 + 0.84 * (1.0 - abs(lG.y))) * (0.75 + 0.45 * lN.y * (1.0 - abs(lG.y)) + 0.25 * lN.x) * 0.8;
  }
}`;
/** Dokłada światło latarni do shadera zwykłego materiału. */
export function lampLit(sh: { uniforms: Record<string, unknown>; fragmentShader: string }) {
  Object.assign(sh.uniforms, LAMPLIGHT);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>${PARS}`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${LIGHT}`);
}

/** Punkty świetlne wszystkich latarni: z daleka widać samo światło, z bliska świeci klosz. */
export function lampPoints(lamps: Lamp[]): { object: THREE.Points; set(k: number, ratio: number): void } {
  const g = new THREE.BufferGeometry().setFromPoints(lamps.filter((l) => !l.p).map((l) => new THREE.Vector3(l.x, l.y - 0.25, l.z)));
  const m = new THREE.ShaderMaterial({
    // Bez `transparent`: n8ao przy przezroczystych obiektach rysuje scenę dodatkowe razy.
    transparent: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uK: { value: 0 }, uPx: { value: 1 } },
    vertexShader: 'uniform float uPx; varying float vK; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); float d = -p.z; p.xyz *= 1.0 - min(0.4 / d, 0.1); gl_Position = projectionMatrix * p; float s = 700.0 * uPx / d; gl_PointSize = clamp(s, 3.0 * uPx, 26.0 * uPx); vK = min(1.0, 0.25 + s / (3.0 * uPx)) * exp(-d * 0.0006); }',
    fragmentShader: 'uniform float uK; varying float vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float k = exp(-r * r * 9.0) * 1.1 + max(0.0, 1.0 - r) * 0.10; gl_FragColor = vec4(vec3(1.0, 0.6, 0.27) * k * vK * uK, 1.0); }',
  });
  const object = new THREE.Points(g, m); object.frustumCulled = false; object.renderOrder = 15; object.visible = false;
  return { object, set(k, ratio) { object.visible = k > 0.01; m.uniforms.uK.value = k; m.uniforms.uPx.value = ratio; } };
}
