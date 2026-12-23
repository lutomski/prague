import * as THREE from 'three';
import type { CityData } from '../data/types.ts';
import type { Deck } from '../world/decks.ts';
import type { Materials } from '../world/materials.ts';
import { merge, part } from '../world/parts.ts';
import { bridgeStatues } from './bridges.ts';

/** Siatki z `scripts/build-statues.py`. */
export const PARTS = ['nepomuk', 'nepomuk_gold', 'relief_dog', 'relief_dog_gold', 'relief_fall', 'relief_fall_gold', 'mary', 'john', 'christ', 'mound', 'calvary_gold', 'bruncvik', 'bruncvik_gold'] as const;
type Part = (typeof PARTS)[number];
export const isOwnSculpture = (name: string) => /Nepomuck|Kalvári/.test(name);
export interface Site { x: number; y: number; z: number; yaw: number }

/** Miejsca rzeźb, dosunięte od balustrady ku jezdni, żeby nie zasłaniała cokołów; `yaw` kieruje lico (+z) na jezdnię mostu. */
export function sculptureSites(deck: Deck, city: CityData, ground: (x: number, z: number) => number): { nepomuk: Site; calvary: Site; bruncvik: Site & { ground: number } } {
  const l = bridgeStatues(deck, city), on = (re: RegExp, out: number): Site => { const s = l.find((q) => re.test(q.name))!, { d } = deck.at(s.s); return { x: s.x + d[1] * s.side * out, y: deck.height(s.s), z: s.z - d[0] * s.side * out, yaw: Math.atan2(d[1] * s.side, -d[0] * s.side) }; };
  const p = city.points.find((q) => q.k === 'statue' && q.n === 'Bruncvík')!, s = deck.along(p.x, p.z), o = deck.at(s);
  // Patrzy ku mostowi, lekko w stronę rzeki.
  return { nepomuk: on(/Nepomuck/, 0.55), calvary: on(/Kalvári/, 0.4), bruncvik: { x: p.x, y: deck.height(s) - 3.4, z: p.z, ground: ground(p.x, p.z), yaw: Math.atan2(o.p[0] - p.x, o.p[1] - p.z) + 0.35 } };
}

/** Słupki kolizji pod cokołami; każdy na wysokości, na której stoi. */
export function footprint(s: ReturnType<typeof sculptureSites>): { x: number; z: number; r: number; y: number }[] {
  const row = (q: Site, half: number, r: number) => [-1, -0.5, 0, 0.5, 1].map((u) => ({ x: q.x + Math.cos(q.yaw) * u * half, z: q.z - Math.sin(q.yaw) * u * half, r, y: q.y }));
  return [...row(s.nepomuk, 1.6, 0.62), ...row(s.calvary, 2.1, 0.8), { x: s.bruncvik.x, z: s.bruncvik.z, r: 0.85, y: s.bruncvik.ground }];
}

const BLOCK = new THREE.BoxGeometry(1, 1, 1), box = (c: string, x: number, y: number, z: number, w: number, h: number, d: number, r: [number, number, number] = [0, 0, 0]) => part(BLOCK, c, { p: [x, y, z], s: [w, h, d], r });
const DARK = '#6f685e', MID = '#827a6d', PALE = '#a59d8f', RED = '#a88070';

/** Cokół Nepomucena: filar z gzymsem i dwa skrzydła na brązowe płaskorzeźby. */
function nepomukBase(): THREE.BufferGeometry {
  const l = [box(MID, 0, 0.14, 0, 4.1, 0.28, 1.35), box(DARK, 0, 1.36, 0, 1.25, 2.2, 1.0), box(MID, 0, 0.36, 0.02, 1.42, 0.18, 1.12), box(MID, 0, 2.44, 0, 1.42, 0.1, 1.12), box(DARK, 0, 2.54, 0, 1.62, 0.12, 1.26), box(MID, 0, 2.64, 0, 1.78, 0.09, 1.38)];
  for (const s of [-1, 1]) {
    l.push(box(DARK, s * 1.27, 0.98, -0.06, 1.35, 1.42, 0.8), box(MID, s * 1.27, 1.73, -0.06, 1.47, 0.1, 0.92), box(MID, s * 1.27, 0.34, -0.06, 1.45, 0.14, 0.9));
    // Woluty między skrzydłem a filarem.
    for (let i = 0; i < 7; i++) { const a = (i / 6) * (Math.PI / 2); l.push(box(MID, s * (1.18 - Math.sin(a) * 0.5), 1.84 + (1 - Math.cos(a)) * 0.5, -0.06, 0.24, 0.14, 0.62, [0, 0, s * -a])); }
    l.push(part(new THREE.CylinderGeometry(0.16, 0.16, 0.66, 18), MID, { p: [s * 1.3, 1.92, -0.06], r: [Math.PI / 2, 0, 0] }));
  }
  // Kartusz na filarze.
  l.push(part(new THREE.SphereGeometry(0.3, 20, 12), MID, { p: [0, 1.95, 0.5], s: [0.85, 1.1, 0.2] }), part(new THREE.TorusGeometry(0.27, 0.045, 8, 24), PALE, { p: [0, 1.95, 0.53], s: [0.9, 1.15, 1] }), box('#4f5a50', 0, 0.98, 0.51, 0.86, 0.78, 0.04));
  return merge(l);
}
/** Długa ława z czerwonawą tablicą i dwa cokoły figur. */
function calvaryBase(): THREE.BufferGeometry {
  const l = [box(MID, 0, 0.12, 0, 5.5, 0.24, 1.75), box(PALE, 0, 0.72, 0, 5.2, 0.98, 1.5), box(PALE, 0, 1.26, 0, 5.4, 0.12, 1.66), box(RED, 0, 0.72, 0.76, 2.7, 0.82, 0.06), box(MID, 0, 0.72, 0.78, 0.5, 0.56, 0.06)];
  for (const s of [-1, 1]) l.push(box(DARK, s * 1.95, 1.4, 0, 1.0, 0.16, 0.95), box(DARK, s * 1.95, 1.62, 0, 0.84, 0.3, 0.8), box(DARK, s * 1.95, 1.8, 0, 0.96, 0.08, 0.92));
  return merge(l);
}
/** Gotycki słup Bruncvíka z maswerkiem, od gruntu do stóp rycerza. */
function bruncvikBase(h: number): THREE.BufferGeometry {
  const l = [box(MID, 0, -h + 0.3, 0, 1.5, 1.2, 1.5), box(DARK, 0, -h / 2 + 0.1, 0, 0.82, h - 0.9, 0.82), box(MID, 0, -h + 1.0, 0, 1.12, 0.2, 1.12), box(MID, 0, -0.95, 0, 0.98, 0.1, 0.98), box(DARK, 0, -0.62, 0, 0.9, 0.56, 0.9), box(MID, 0, -0.3, 0, 1.12, 0.12, 1.12), box(DARK, 0, -0.16, 0, 1.24, 0.16, 1.1)];
  for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, at = (u: number, y: number, o: number): [number, number, number] => [Math.cos(a) * u + Math.sin(a) * o, y, -Math.sin(a) * u + Math.cos(a) * o];
    for (const u of [-1, 1]) l.push(part(BLOCK, MID, { p: at(u * 0.36, -h / 2, 0.43), s: [0.09, h - 2.1, 0.07], r: [0, a, 0] }));
    for (const u of [-0.27, 0, 0.27]) l.push(part(new THREE.TorusGeometry(0.11, 0.025, 6, 14), MID, { p: at(u, -0.62, 0.455), r: [0, a, 0] }));
    l.push(part(new THREE.TorusGeometry(0.31, 0.03, 6, 14, Math.PI), MID, { p: at(0, -1.45, 0.43), r: [0, a, 0] }), part(new THREE.SphereGeometry(0.22, 14, 10), DARK, { p: at(0, -2.0, 0.4), s: [1, 1.5, 0.45], r: [0, a, 0] })); }
  return merge(l);
}

/** Trzy własne rzeźby mostu zamiast powielonej figury: Nepomucen, Kalwaria i Bruncvík. */
export function createBridgeSculptures(meshes: Record<Part, THREE.BufferGeometry>, sites: ReturnType<typeof sculptureSites>, mat: Materials): THREE.Group {
  const all = new THREE.Group(); all.name = 'rzeźby mostu';
  const bronze = new THREE.MeshStandardMaterial({ color: '#4b5c50', metalness: 0.35, roughness: 0.6 }), brown = new THREE.MeshStandardMaterial({ color: '#574c3c', metalness: 0.45, roughness: 0.5 }), gold = new THREE.MeshStandardMaterial({ color: '#b98a35', metalness: 0.75, roughness: 0.48, side: THREE.DoubleSide }), worn = new THREE.MeshStandardMaterial({ color: '#bd8f42', metalness: 0.75, roughness: 0.4 }), stone = new THREE.MeshStandardMaterial({ color: '#4b463f', roughness: 0.95 });
  const group = (s: Site) => { const g = new THREE.Group(); g.position.set(s.x, s.y, s.z); g.rotation.y = s.yaw; all.add(g); return g; };
  const put = (g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, k = 1, turn = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.setScalar(k); o.rotation.y = turn; o.castShadow = o.receiveShadow = true; g.add(o); return o; };

  const n = group(sites.nepomuk); put(n, nepomukBase(), mat.stone);
  for (const [name, m] of [['nepomuk', bronze], ['nepomuk_gold', gold]] as const) put(n, meshes[name], m, 0, 2.82, 0, 1.36);
  for (const [name, x] of [['relief_dog', -1.27], ['relief_fall', 1.27]] as const) { put(n, meshes[name], brown, x, 1.04, 0.36, 1.18); put(n, meshes[`${name}_gold`], worn, x, 1.04, 0.36, 1.18); }

  const c = group(sites.calvary), top = 5.35; put(c, calvaryBase(), mat.stone); put(c, meshes.mound, stone, 0, 1.3, 0, 1);
  put(c, new THREE.BoxGeometry(0.24, 3.98, 0.2), bronze, 0, top - 1.13, 0); put(c, new THREE.BoxGeometry(1.75, 0.24, 0.2), bronze, 0, top + 0.1, 0);
  put(c, meshes.christ, bronze, 0, top, 0); put(c, meshes.calvary_gold, gold, 0, top, 0);
  put(c, meshes.mary, stone, -1.95, 1.94, 0, 1.12, 0.45); put(c, meshes.john, stone, 1.95, 1.94, 0, 1.12, -0.45);

  const b = group(sites.bruncvik); put(b, bruncvikBase(sites.bruncvik.y - sites.bruncvik.ground), mat.stone); put(b, meshes.bruncvik, stone, 0, 0.1, 0, 1.2); put(b, meshes.bruncvik_gold, gold, 0, 0.1, 0, 1.2);
  return all;
}
