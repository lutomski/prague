import * as THREE from 'three';
import type { CityData } from '../data/types.ts';
import type { Deck } from '../world/decks.ts';
import type { Materials } from '../world/materials.ts';
import { bridgeStatues } from './bridges.ts';

/** Grupa z `scripts/build-saints.py` i nazwa, pod którą to miejsce jest na mapie. */
export const SAINTS = {
  bernard: /Bernard/, dominik: /Dominik/, cyril: /Cyril/, anna: /Anna/, antonin: /Antonín/, vit: /Vít/, kosma: /Kosm/, norbert: /Norbert/, augustin: /Augustin/, kajetan: /Kajetán/,
  krtitel: /Křtitel/, juda: /Juda/, benicius: /Benicius/, luitgarda: /Luitgard/, borgia: /Borgia/, matha: /Mathy/, serafin: /Serafinský/, ludmila: /Ludmila/, vincenc: /Vincenc/, vojtech: /Vojtěch/,
  krystof: /Kryštof/, mikulas: /Mikuláš/, vaclav: /^svatý Václav$/, barbora: /Barbora/, xaver: /Xaverský/, ivo: /Ivo$/, josef: /Josef/, pieta: /Pieta/,
} as const;
type Key = keyof typeof SAINTS;
export type Kind = 'stone' | 'base' | 'gold' | 'far';
export type Shapes<K extends string> = Record<K, Partial<Record<Kind, THREE.BufferGeometry>>>;
export type Models = Shapes<Key>;
export interface SaintSite { key: Key; x: number; y: number; z: number; yaw: number; /** Połowa szerokości i głębokości cokołu. */ w: number; d: number }

/** Plik z `scripts/pack-saints.ts`: nagłówek z przesunięciami i skalą, potem liczby 16-bitowe. */
export function decodeSaints<K extends string = Key>(buf: ArrayBuffer): Shapes<K> {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Record<K, Partial<Record<Kind, number[]>>>, out = {} as Shapes<K>;
  for (const key of Object.keys(head) as K[]) {
    out[key] = {};
    for (const [kind, [at, np, ni, ...f]] of Object.entries(head[key]) as [Kind, number[]][]) {
      const q = new Uint16Array(buf, 4 + n + at, np), p = new Float32Array(np), g = new THREE.BufferGeometry(); for (let i = 0; i < np; i++) p[i] = f[i % 3] + q[i] * f[3 + (i % 3)];
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, 4 + n + at + np * 2, ni), 1)); g.computeVertexNormals(); out[key][kind] = g;
    }
  }
  return out;
}

/** Każda grupa w swoim miejscu z mapy, dosunięta od balustrady ku jezdni. */
export function saintSites(deck: Deck, city: CityData, models: Models): SaintSite[] {
  const l = bridgeStatues(deck, city);
  return (Object.keys(SAINTS) as Key[]).flatMap((key) => {
    const s = l.find((q) => SAINTS[key].test(q.name)); if (!s) return [];
    const { d } = deck.at(s.s), g = models[key].base!; g.computeBoundingBox(); const b = g.boundingBox!, hd = Math.max(b.max.z, -b.min.z);
    return [{ key, x: s.x + d[1] * s.side * 0.4, y: deck.height(s.s), z: s.z - d[0] * s.side * 0.4, yaw: Math.atan2(d[1] * s.side, -d[0] * s.side), w: Math.max(b.max.x, -b.min.x), d: hd }];
  });
}
/** Słupki kolizji wzdłuż cokołu. */
export function saintPosts(sites: SaintSite[]): { x: number; z: number; r: number; y: number }[] {
  return sites.flatMap((s) => { const half = Math.max(0, s.w - s.d * 0.7), n = Math.max(1, Math.ceil(half / 0.45)); return Array.from({ length: n * 2 + 1 }, (_, i) => { const u = ((i - n) / n) * half; return { x: s.x + Math.cos(s.yaw) * u, z: s.z - Math.sin(s.yaw) * u, r: s.d, y: s.y }; }); });
}

/** Odcień kamienia: większość to poczerniały piaskowiec, kilka grup jest jasnych. */
const TONE: Partial<Record<Key, string>> = { benicius: '#b9b3a6', luitgarda: '#a89a82', borgia: '#b3a27f', anna: '#ad9a77', matha: '#9c8b6e', ivo: '#a08f70', kosma: '#9a8b70', mikulas: '#97805f', juda: '#8f7b5e', ludmila: '#a09584', cyril: '#94876f' };
/** Deszcz zmywa wypukłości do jasnego kamienia, a w zagłębieniach fałd zostaje czerń. */
export function weather(g: THREE.BufferGeometry, tone: string, seed: number, soot = '#1f1c1a') {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), I = g.index!, c = new Float32Array(p.count * 3), pale = new THREE.Color(tone), dark = new THREE.Color(tone).lerp(new THREE.Color(soot), 0.8), q = new THREE.Color();
  // Wklęsłość: o ile sąsiedzi leżą przed wierzchołkiem, wzdłuż jego normalnej.
  const deep = new Float32Array(p.count), cnt = new Float32Array(p.count), v = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)];
  for (let k = 0; k < I.count; k += 3) for (let e = 0; e < 3; e++) { const a = I.getX(k + e), b = I.getX(k + ((e + 1) % 3)), A = v(a), B = v(b), d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d) || 1; deep[a] += (d[0] * n.getX(a) + d[1] * n.getY(a) + d[2] * n.getZ(a)) / L; deep[b] -= (d[0] * n.getX(b) + d[1] * n.getY(b) + d[2] * n.getZ(b)) / L; cnt[a]++; cnt[b]++; }
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = v(i), patch = Math.sin(x * 2.3 + seed) * Math.sin(y * 1.7 + seed * 2.1) + 0.5 * Math.sin(x * 7.1 + y * 5.3 + z * 6.7 + seed), dent = Math.max(-1, Math.min(1, (deep[i] / (cnt[i] || 1)) * 3.2));
    q.copy(dark).lerp(pale, Math.max(0, Math.min(1, 0.5 + 0.24 * patch + 0.2 * n.getZ(i) - 0.3 * Math.max(0, -n.getY(i)) - 0.62 * dent))); c.set([q.r, q.g, q.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
}
/** Piaskowiec z bliska: ziarno i pionowe zacieki liczone z położenia, bez tekstury. */
export function grain(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGrain;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrain = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vGrain;
float gHash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float gNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(gHash(i), gHash(i + vec3(1, 0, 0)), f.x), mix(gHash(i + vec3(0, 1, 0)), gHash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(gHash(i + vec3(0, 0, 1)), gHash(i + vec3(1, 0, 1)), f.x), mix(gHash(i + vec3(0, 1, 1)), gHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float gFar = clamp(length(fwidth(vGrain)) * 45.0, 0.0, 1.0), gFine = mix(gNoise(vGrain * 90.0) * 0.6 + gNoise(vGrain * 34.0) * 0.4, 0.5, gFar), gStain = gNoise(vec3(vGrain.x * 11.0, vGrain.y * 1.3, vGrain.z * 11.0)) * 0.6 + gNoise(vGrain * 5.0) * 0.4;
diffuseColor.rgb *= mix(0.72, 1.28, gFine) * mix(0.62, 1.3, gStain);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 gX = dFdx(vViewPosition), gY = dFdy(vViewPosition); float gH = gFine * 0.007 * (1.0 - gFar), gA = dFdx(gH), gB = dFdy(gH); vec3 gR = cross(gY, normal), gQ = cross(normal, gX); float gD = dot(gX, gR); normal = normalize(abs(gD) * normal - sign(gD) * (gA * gR + gB * gQ)); }`);
  };
  m.customProgramCacheKey = () => 'grain'; return m;
}
/** Cokół dostaje tę samą teksturę kamienia co mury, w metrach. */
export function dress(g: THREE.BufferGeometry, tone: string, mix = 0.45) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = new Float32Array(p.count * 2), c = new Float32Array(p.count * 3), q = new THREE.Color(tone).lerp(new THREE.Color('#8d877c'), mix);
  for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), d = Math.abs(n.getZ(i)); uv.set(b > a && b > d ? [p.getX(i), p.getZ(i)] : a > d ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)], i * 2); c.set([q.r, q.g, q.b], i * 3); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
}

/** Dwadzieścia osiem grup; z daleka rysowane uproszczone. */
export function createBridgeSaints(models: Models, sites: SaintSite[], mat: Materials): { object: THREE.Group; update(x: number, z: number): void } {
  const object = new THREE.Group(); object.name = 'posągi mostu'; const stone = grain(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 })), gold = new THREE.MeshStandardMaterial({ color: '#c99a3e', metalness: 0.75, roughness: 0.42, side: THREE.DoubleSide });
  const all = sites.map((s, i) => {
    const g = new THREE.Group(), m = models[s.key], tone = TONE[s.key] ?? '#8a7f6d'; g.name = s.key; g.position.set(s.x, s.y, s.z); g.rotation.y = s.yaw; weather(m.stone!, tone, i); weather(m.far!, tone, i); dress(m.base!, tone);
    const put = (q: THREE.BufferGeometry, k: THREE.Material) => { const o = new THREE.Mesh(q, k); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    put(m.base!, mat.stone); if (m.gold) put(m.gold, gold); object.add(g); return { s, g, near: put(m.stone!, stone), far: put(m.far!, stone) };
  });
  return { object, update(x, z) { for (const { s, g, near, far } of all) { const d = Math.hypot(s.x - x, s.z - z); g.visible = d < 420; near.visible = d < 48; far.visible = !near.visible; } } };
}
