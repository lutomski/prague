import * as THREE from 'three';
import { merge, part, tube } from '../world/parts.ts';
import type { Person } from './crowd.ts';

/** Rzeczy noszone przez przechodniów: czapki i szaliki w śniegu, torby z zakupami. Każda idzie za kością szkieletu. */
export const HEAD = 5, NECK = 4, HAND = 28; const FINGERS = 44;
/** Wysokość uchwytów torby nad jej dnem. */
export const BAG = 0.38;
type V3 = [number, number, number]; /** wiersze macierzy 3x4 */ export type Rows = number[];
/** Dwie sąsiednie klatki i ułamek między nimi. */
export type Span = readonly [number, number, number];
export interface Fit { hat: { y: number; h: number; rx: number; rz: number; z: number }; scarf: { y: number; z: number; k: number; chest: number }; hand: V3 }

/** Rozmiary dopasowane do siatki konkretnej osoby, w pozie spoczynkowej. */
export function measure(p: Person, bin: ArrayBuffer): Fit {
  const l = p.lods[0], pos = new Int16Array(bin, l.pos, l.n * 4), si = new Uint8Array(bin, l.si, l.n * 4), sw = new Uint8Array(bin, l.sw, l.n * 4), at = (i: number): V3 => [pos[i * 4] / 8000, pos[i * 4 + 1] / 8000, pos[i * 4 + 2] / 8000];
  let top = 0; const hand: V3 = [0, 0, 0]; let n = 0; for (let i = 0; i < l.n; i++) { const q = at(i); top = Math.max(top, q[1]); if (si[i * 4] >= HAND && si[i * 4] <= FINGERS && sw[i * 4] > 200) { n++; for (let k = 0; k < 3; k++) hand[k] += q[k]; } }
  const k = top / 1.8; let rx = 0, z0 = 9, z1 = -9, chest = 0;
  for (let i = 0; i < l.n; i++) { const q = at(i); if (si[i * 4] === HEAD && q[1] > top - 0.12 * k) { rx = Math.max(rx, Math.abs(q[0])); z0 = Math.min(z0, q[2]); z1 = Math.max(z1, q[2]); } if (Math.abs(q[0]) < 0.08 && q[1] > top - 0.44 * k && q[1] < top - 0.36 * k) chest = Math.max(chest, q[2]); }
  // Kok i kucyk zostają pod spodem z tyłu, czapka obejmuje samą głowę.
  const front = z1 + 0.012, back = Math.max(z0 - 0.012, front - 0.24 * k), y = top - 0.112 * k;
  return { hat: { y, h: top - y + 0.035, rx: rx + 0.008, rz: (front - back) / 2, z: (front + back) / 2 }, scarf: { y: top - 0.275 * k, z: -0.005, k, chest: Math.max(0.085, chest + 0.012) }, hand: hand.map((v) => v / n) as V3 };
}
/** Macierz kości policzona tak samo, jak robi to karta graficzna. */
export function blend(poses: Uint16Array, bones: number, bone: number, now: Span, from: Span, fade: number): Rows {
  const out: Rows = [], get = (f: number, k: number) => THREE.DataUtils.fromHalfFloat(poses[f * bones * 12 + bone * 12 + k]), mix = (s: Span, k: number) => (s[2] ? get(s[0], k) * (1 - s[2]) + get(s[1], k) * s[2] : get(s[0], k));
  for (let k = 0; k < 12; k++) out.push(fade > 0 ? mix(now, k) * (1 - fade) + mix(from, k) * fade : mix(now, k)); return out;
}
const apply = (m: Rows, v: V3): V3 => [0, 1, 2].map((r) => m[r * 4] * v[0] + m[r * 4 + 1] * v[1] + m[r * 4 + 2] * v[2] + m[r * 4 + 3]) as V3;
const DOWN = 12, UP = 28, EASE = 7;
/** Dno torby w układzie postaci. `at` podaje dłoń w klatce ruchu podnoszenia: torba staje, czeka i wraca do ręki. */
export function bagAt(m: Rows, hand: V3, at: ((f: number) => Rows) | null, f: number): V3 {
  const h = apply(m, hand), held: V3 = [h[0] - 0.06, Math.max(0, h[1] - BAG), h[2]]; if (!at || f < DOWN - 4) return held;
  const p = apply(at(DOWN), hand), spot: V3 = [p[0] - 0.06, 0, p[2]]; if (f <= DOWN) { const k = (f - DOWN + 4) / 4; return [held[0], held[1] * (1 - k), held[2]]; } if (f <= UP) return spot;
  const q = apply(at(UP), hand), k = Math.max(0, 1 - (f - UP) / EASE), e = k * k * (3 - 2 * k); return [held[0] + (spot[0] - q[0] + 0.06) * e, held[1] * (1 - e), held[2] + (spot[2] - q[2]) * e];
}

const paint = (g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => number) => { const p = g.getAttribute('position'), c = g.getAttribute('color'); for (let i = 0; i < p.count; i++) { const k = f(p.getX(i), p.getY(i), p.getZ(i)); c.setXYZ(i, k, k, k); } return g; };
/** Dzianina: promień faluje, więc światło rysuje ściągacz. */
const ribs = (g: THREE.BufferGeometry, n: number, a: number) => { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = 1 + a * Math.cos(Math.atan2(x, z) * n); p.setX(i, x * k); p.setZ(i, z * k); } g.computeVertexNormals(); return g; };
function beanie(pompon: boolean): THREE.BufferGeometry {
  const l = [[0.95, 0], [1.02, 0.02], [1.05, 0.14], [1.04, 0.3], [0.99, 0.34], [0.99, 0.48], [0.93, 0.66], [0.78, 0.83], [0.52, 0.95], [0.24, 1], [0.001, 1.01]].map(([x, y]) => new THREE.Vector2(x, y));
  const cap = paint(part(ribs(new THREE.LatheGeometry(l, 56), 28, 0.012), '#ffffff'), (_, y) => (y < 0.33 ? 0.72 : 1)); return pompon ? merge([cap, paint(part(ribs(new THREE.IcosahedronGeometry(0.3, 3), 9, 0.08), '#ffffff', { p: [0, 1.2, 0] }), () => 1.15)]) : cap;
}
/** Szal: dwa zwoje i końce na piersi. Głębokość 0.13 to pierś dorosłej osoby. */
function scarf(): THREE.BufferGeometry {
  const loop = (r: number, t: number, y: number, tilt: number) => part(ribs(new THREE.TorusGeometry(r, t, 9, 36).rotateX(Math.PI / 2).scale(1, 1.25, 1.05), 26, 0.012), '#ffffff', { p: [0, y, 0], r: [tilt, 0, 0] });
  const end = (x: number, len: number, turn: number) => { const g = part(new THREE.BoxGeometry(0.085, len, 0.02, 1, 8, 1), '#ffffff', { p: [x, -0.03 - len / 2, 0.121], r: [-0.05, 0, turn] }); return paint(g, (_, y) => (y < -len + 0.03 ? 0.6 : y < -len + 0.07 ? 1.25 : y < -len + 0.1 ? 0.65 : 1)); };
  return merge([paint(loop(0.083, 0.036, 0.012, 0.14), () => 1), paint(loop(0.088, 0.034, -0.03, 0.24), () => 0.88), end(-0.028, 0.2, 0.05), end(0.036, 0.14, -0.12)]);
}
function paper(): THREE.BufferGeometry {
  const w = 0.055, d = 0.135, h = 0.29, l = [part(new THREE.BoxGeometry(w * 2, h, d * 2), '#ffffff', { p: [0, h / 2, 0] }), part(new THREE.BoxGeometry(w * 2 - 0.01, 0.004, d * 2 - 0.01), '#3a352f', { p: [0, h + 0.001, 0] }), part(new THREE.CircleGeometry(0.055, 20), '#8d8579', { p: [-w - 0.001, h * 0.55, 0], r: [0, -Math.PI / 2, 0] }), part(new THREE.CircleGeometry(0.055, 20), '#8d8579', { p: [w + 0.001, h * 0.55, 0], r: [0, Math.PI / 2, 0] })];
  for (const s of [-1, 1]) l.push(tube([[s * (w - 0.005), h, -0.055], [s * 0.022, BAG - 0.012, -0.03], [s * 0.012, BAG, 0], [s * 0.022, BAG - 0.012, 0.03], [s * (w - 0.005), h, 0.055]], 0.004, '#6d6255', 5, true)); return merge(l);
}
const WOOL = ['#7a1f26', '#26324a', '#8f8a82', '#2f4a3b', '#c08a2e', '#1f2024', '#a8483a', '#d8d0c0', '#5a4668', '#3d6580'].map((c) => new THREE.Color(c).multiplyScalar(0.72)), PAPER = ['#b08a5a', '#e4e0d6', '#8c2a2c', '#b08a5a', '#2f4438'].map((c) => new THREE.Color(c));
const MAX = 220, frac = (v: number) => v - Math.floor(v);

export class Wear {
  readonly object = new THREE.Group(); private readonly sets: Record<'plain' | 'pompon' | 'scarf' | 'bag', THREE.InstancedMesh>; private readonly bone = new THREE.Matrix4(); private readonly fit = new THREE.Matrix4();
  constructor() {
    const wool = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), mk = (g: THREE.BufferGeometry, m: THREE.Material) => { const q = new THREE.InstancedMesh(g, m, MAX); q.setColorAt(0, WOOL[0]); q.count = 0; q.frustumCulled = false; q.castShadow = true; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.object.add(q); return q; };
    this.sets = { plain: mk(beanie(false), wool), pompon: mk(beanie(true), wool), scarf: mk(scarf(), wool), bag: mk(paper(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })) };
  }
  begin() { for (const q of Object.values(this.sets)) q.count = 0; }
  private put(q: THREE.InstancedMesh, m: THREE.Matrix4, c: THREE.Color) { if (q.count >= MAX) return; q.setMatrixAt(q.count, m); q.setColorAt(q.count++, c); }
  /** Chustka na głowie zastępuje czapkę, dlatego `capped` ją pomija. */
  winter(person: THREE.Matrix4, head: Rows, neck: Rows, f: Fit, shade: number, capped: boolean) {
    const a = frac(shade * 31.7), b = frac(shade * 57.3), hat = !capped && a < 0.85, set = (m: Rows) => this.bone.set(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], m[9], m[10], m[11], 0, 0, 0, 1).premultiply(person);
    if (hat) { const h = f.hat; set(head).multiply(this.fit.makeRotationX(-0.13).scale(new THREE.Vector3(h.rx, h.h, h.rz)).setPosition(0, h.y, h.z)); this.put(a < 0.4 ? this.sets.pompon : this.sets.plain, this.bone, WOOL[Math.floor(frac(shade * 91.1) * WOOL.length)]); }
    if (!hat || b < 0.7) { const s = f.scarf; set(neck).multiply(this.fit.makeScale(s.k, s.k, s.chest / 0.13).setPosition(0, s.y, s.z)); this.put(this.sets.scarf, this.bone, WOOL[Math.floor(frac(shade * 143.9) * WOOL.length)]); }
  }
  bag(person: THREE.Matrix4, at: V3, shade: number) { this.put(this.sets.bag, this.bone.makeTranslation(...at).premultiply(person), PAPER[Math.floor(frac(shade * 77.7) * PAPER.length)]); }
  end() { for (const q of Object.values(this.sets)) { q.visible = q.count > 0; if (q.count) { q.instanceMatrix.needsUpdate = true; q.instanceColor!.needsUpdate = true; } } }
}
