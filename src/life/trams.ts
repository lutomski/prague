import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { CityData } from '../data/types.ts';
import { rng } from '../data/geo.ts';
import type { CollisionWorld } from '../physics/collision.ts';
import { merge, part, tube } from '../world/parts.ts';
import type { Crowd, Pose } from './crowd.ts';
import { TYPES, TramTraffic } from './tramline.ts';
import type { Section, TramCar, TramType } from './tramline.ts';

/** Wygląd tramwajów: Škoda 15T i Tatra T3 w barwach Pragi, z wnętrzem, drzwiami i wyświetlaczem linii. */
const DOOR = 0.66;
const paint = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.05, clearcoat: 0.7, clearcoatRoughness: 0.15 });
const inner = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide, emissive: '#ffdcae', emissiveIntensity: 0 });
// Szyby bez `transparent`, bo osobny przebieg przezroczystości w cieniowaniu kątów kosztuje całą klatkę.
const glass = new THREE.MeshStandardMaterial({ color: '#10161a', roughness: 0.04, metalness: 0.3, opacity: 0.55, transparent: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
const beam = new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#ffe2b0', emissiveIntensity: 0 });
export { paint, inner, glass, beam, DOOR };
export const tramLights = (k: number) => { inner.emissiveIntensity = k * 0.22; beam.emissiveIntensity = k * 7; };
const B = (w: number, h: number, d: number, r = 0) => (r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d));

interface Look { W: number; cap: number; round: number; levels: [number, number, number][]; glass: [number, number]; side: string[]; nose: string[]; pillar: string; seat: string; pole: string; lining: string }
const RED = '#c5281c', BLACK = '#14171a', SILVER = '#a9adb0';
const CREAM = '#efece4', busLook = (W: number): Look => ({ W, cap: 0.34, round: 6, levels: [[0.27, 0.05, 0.08], [0.36, 0, 0.02], [0.92, 0, 0], [1.0, 0, 0], [1.06, 0, 0.01], [2.36, 0.03, 0.08], [2.76, 0.05, 0.11], [2.9, 0.12, 0.17], [2.97, 0.35, 0.25], [3.0, W, 0.33]], glass: [4, 4], side: ['#1b1c1e', RED, RED, BLACK, BLACK, CREAM, CREAM, '#d3d2cc', '#c4c3bd'], nose: ['#1b1c1e', RED, RED, BLACK, BLACK, BLACK, RED, '#d3d2cc', '#c4c3bd'], pillar: BLACK, seat: '#8e2b26', pole: '#e2b433', lining: '#d9dad7' });
const LOOK: Record<TramType['name'], Look> = {
  bus: busLook(1.27), midi: busLook(1.2),
  // Poziomy: wysokość, zwężenie, cofnięcie czoła. Pasy barw liczone od dołu.
  '15T': { W: 1.23, cap: 1.15, round: 3.4, levels: [[0.16, 0.06, 0.2], [0.5, 0, 0.04], [0.64, 0, 0], [0.98, 0, 0.02], [1.12, 0, 0.05], [2.75, 0.05, 0.62], [2.95, 0.09, 0.74], [3.14, 0.2, 0.88], [3.3, 0.5, 1.1], [3.38, 1.23, 1.15]], glass: [4, 4], side: [RED, RED, SILVER, BLACK, BLACK, BLACK, '#d9dbda', '#63686c', '#55595c'], nose: [RED, RED, '#c6c9ca', BLACK, BLACK, BLACK, RED, '#8d2019', '#55595c'], pillar: BLACK, seat: '#a87443', pole: '#e2b433', lining: '#d5d7d6' },
  T3: { W: 1.25, cap: 1, round: 2.7, levels: [[0.3, 0.06, 0.12], [0.62, 0, 0.02], [1.32, 0, 0], [1.5, 0, 0], [1.62, 0, 0.03], [2.46, 0.06, 0.3], [2.7, 0.11, 0.4], [2.92, 0.32, 0.58], [3.05, 1.25, 0.95]], glass: [4, 4], side: ['#7c1613', '#b0201b', '#e9dfc6', '#e9dfc6', '#e9dfc6', '#e9dfc6', '#d9cfb6', '#b3aea1'], nose: ['#e9dfc6', '#b0201b', '#e9dfc6', '#e9dfc6', '#e9dfc6', '#e9dfc6', '#d9cfb6', '#b3aea1'], pillar: '#e9dfc6', seat: '#8f2a22', pole: '#c9c4b4', lining: '#ddd5bf' },
};
interface Shape { half: number; nose: boolean; tail: boolean; doors: number[] }
/** Punkt obrysu: k to 0 na boku i 1 na czole, sign rozróżnia przód i tył. */
interface Rim { x: number; z: number; k: number; kind: 'wall' | 'pillar' | 'door' | 'cap' | 'edge' }

function rims(l: Look, s: Shape): Rim[][] {
  const front = s.half - (s.nose ? l.cap : 0), back = -s.half + (s.tail ? l.cap : 0), side = (doors: number[]): { z: number; kind: Rim['kind'] }[] => {
    const cuts: { z: number; kind: Rim['kind'] }[] = []; let z = back; const D = [...doors].sort((a, b) => a - b).map((d) => [Math.max(back, d - DOOR), Math.min(front, d + DOOR)]);
    const wall = (to: number) => { const n = Math.max(1, Math.round((to - z) / 1.55)), step = (to - z) / n; if (to - z < 0.05) { z = to; return; } for (let i = 0; i < n; i++) { cuts.push({ z: z + i * step, kind: 'pillar' }, { z: z + i * step + 0.09, kind: 'wall' }); } z = to; };
    for (const [a, b] of D) { wall(a); if (b > z) { cuts.push({ z, kind: 'door' }); z = b; } } wall(front); return cuts;
  };
  const right: Rim[] = side(s.doors).map((c) => ({ x: -l.W, z: c.z, k: 0, kind: c.kind })), leftCuts = side([]);
  const left: Rim[] = leftCuts.map((c, i) => ({ x: l.W, z: i + 1 < leftCuts.length ? leftCuts[i + 1].z : front, k: 0, kind: c.kind })).reverse();
  // Łuk czoła: spłaszczony środek i zaokrąglone narożniki.
  const cap = (sign: 1 | -1): Rim[] => Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (i / 12), c = Math.cos(a), e = 2 / l.round; return { x: -sign * l.W * Math.sign(c) * Math.abs(c) ** e, z: sign * (s.half - l.cap) + sign * l.cap * Math.sin(a) ** e, k: sign * Math.sin(a) ** 0.5, kind: i < 1 || i === 11 ? 'edge' : 'cap' } as Rim; });
  const end = (x: number, z: number): Rim => ({ x, z, k: 0, kind: 'wall' });
  if (s.nose && s.tail) return [[...right, ...cap(1).slice(0, 12), end(l.W, front), ...left.slice(0), ...cap(-1).slice(0, 12), end(-l.W, back)]];
  if (s.nose) return [[...right, ...cap(1).slice(0, 12), end(l.W, front), ...left, end(l.W, back)]].map((r) => r.filter((p, i) => !i || p.kind !== 'wall' || Math.hypot(p.x - r[i - 1].x, p.z - r[i - 1].z) > 1e-4));
  if (s.tail) return [[end(l.W, front), ...left, ...cap(-1).slice(0, 12), ...right, end(-l.W, front)]].map((r) => r.filter((p, i) => i === r.length - 1 || p.kind !== 'wall' || Math.hypot(p.x - r[i + 1].x, p.z - r[i + 1].z) > 1e-4));
  return [[...right, end(-l.W, front)], [...left, end(l.W, back)]];
}
/** Poszycie z pasów między obrysem na kolejnych wysokościach. */
function shell(l: Look, s: Shape, inside: boolean): { body: THREE.BufferGeometry; panes: THREE.BufferGeometry | null } {
  const out = { body: { p: [] as number[], n: [] as number[], c: [] as number[] }, panes: { p: [] as number[], n: [] as number[], c: [] as number[] } }, lv = l.levels, col = new THREE.Color(), t = inside ? 0.05 : 0;
  for (const line of rims(l, s)) {
    const at = (i: number, j: number) => { const q = line[i], [y, inset, rake] = lv[j], f = Math.max(0, 1 - (inset + t) / l.W); return new THREE.Vector3(q.x * f, y - (inside && j >= lv.length - 2 ? 0.06 : 0), q.z - q.k * (rake + t)); };
    const grid = new THREE.BufferGeometry(), P: number[] = [], I: number[] = [], w = line.length, h = lv.length;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P.push(...at(i, j).toArray());
    for (let j = 0; j + 1 < h; j++) for (let i = 0; i + 1 < w; i++) { const a = j * w + i; I.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); }
    grid.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); grid.setIndex(I); grid.computeVertexNormals(); const N = grid.getAttribute('normal').array;
    for (let j = 0; j + 1 < h; j++) for (let i = 0; i + 1 < w; i++) {
      const kind = line[i].kind, window = j >= l.glass[0] && j <= l.glass[1]; if (kind === 'door' && j >= 1 && j <= l.glass[1]) continue; if (inside && j < 1) continue;
      const pane = window && (kind === 'wall' || kind === 'cap'); if (pane && inside) continue;
      const onCap = kind === 'cap' || kind === 'edge', to = pane ? out.panes : out.body;
      col.set(inside ? (j > l.glass[1] ? '#ecebe6' : l.lining) : window ? (kind === 'edge' ? l.nose[l.nose.length - 3] : l.pillar) : (onCap ? l.nose : l.side)[j]);
      const a = j * w + i; for (const k of [a, a + 1, a + w + 1, a, a + w + 1, a + w]) { to.p.push(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]); to.n.push(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]); to.c.push(col.r, col.g, col.b); }
    }
  }
  const make = (o: typeof out.body) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((o.p.length / 3) * 2), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); return g; };
  return { body: make(out.body), panes: out.panes.p.length ? make(out.panes) : null };
}

/** Miejsca siedzące: metry za czołem i w bok, wspólne dla modelu i pasażerów. */
export function seatsOf(t: TramType): { u: number; side: number }[] {
  const out: { u: number; side: number }[] = [];
  for (const c of t.sections) for (let u = c.from + (c.from === 0 || t.name === 'T3' ? 2.9 : 0.9); u < c.to - (c.to === t.len || t.name === 'T3' ? 1.3 : 0.8); u += 0.92) for (const side of [-0.83, 0.83]) if (!(side > 0 && t.doors.some((d) => Math.abs(d - u) < 1.05))) out.push({ u, side });
  return out;
}

export interface Part { body: THREE.BufferGeometry; room: THREE.BufferGeometry; panes: THREE.BufferGeometry | null; lights: THREE.BufferGeometry | null; leaves: { frame: THREE.BufferGeometry; pane: THREE.BufferGeometry }[] }
export function buildSection(t: TramType, c: Section): Part {
  const l = LOOK[t.name], half = (c.to - c.from) / 2, mid = (c.from + c.to) / 2, own = t.name === 'T3', nose = own || c.from === 0, tail = own || c.to === t.len, z = (u: number) => mid - u;
  const doors = t.doors.filter((d) => d > c.from && d < c.to).map(z), s: Shape = { half, nose, tail, doors }, F = t.floor, L = half * 2, l2: THREE.BufferGeometry[] = [], room: THREE.BufferGeometry[] = [], lights: THREE.BufferGeometry[] = [];
  const out = shell(l, s, false), lin = shell(l, s, true), top = l.levels[l.levels.length - 1][0], drop = (x: number) => l.cap * (1 - (1 - Math.abs(x / l.W) ** l.round) ** (1 / l.round));
  // Podwozie i wózki.
  l2.push(part(B(l.W * 1.7, 0.2, L - (nose ? 0.9 : 0.1) - (tail ? 0.9 : 0.1)), '#1c1d1f', { p: [0, F - 0.16, ((tail ? 0.9 : 0.1) - (nose ? 0.9 : 0.1)) / 2] }));
  const wheels = t.name === 'T3' || t.name === '15T'; if (wheels) for (const u of [c.a, c.b]) if (u > c.from && u < c.to) for (const d of [-0.93, 0.93]) for (const x of [-0.72, 0.72]) l2.push(part(new THREE.CylinderGeometry(0.33, 0.33, 0.13, 18), '#4d4f52', { p: [x, 0.33, z(u) + d], r: [0, 0, Math.PI / 2] }), part(new THREE.CylinderGeometry(0.12, 0.12, 0.15, 12), '#26282b', { p: [x, 0.33, z(u) + d], r: [0, 0, Math.PI / 2] }));
  if (!own && !tail) l2.push(...[-1, 1].map((x) => part(B(0.05, 2.5, 0.46), '#25272a', { p: [x * (l.W - 0.09), 1.75, -half - 0.15] })), part(B(l.W * 1.9, 0.05, 0.46), '#25272a', { p: [0, 3.05, -half - 0.15] }));
  if (!own && !tail) room.push(part(B(l.W * 1.8, 0.04, 0.6), '#6f7377', { p: [0, F, -half - 0.15] }));
  if (nose) for (const x of [-1, 1]) {
    const X = x * (own ? 0.68 : 0.88), Y = own ? 0.97 : 0.8, Z = half - drop(X); if (!own) l2.push(part(B(0.42, 0.17, 0.12, 0.04), BLACK, { p: [X, Y, Z - 0.03], r: [0, x * 0.42, 0] })); else l2.push(part(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 20), '#d9d6cc', { p: [X, Y, Z - 0.01], r: [Math.PI / 2, 0, 0] }));
    lights.push(part(new THREE.CylinderGeometry(own ? 0.12 : 0.055, own ? 0.12 : 0.055, 0.1, 16), '#ffffff', { p: [X + (own ? 0 : x * -0.06), Y, Z + 0.015], r: [Math.PI / 2, 0, 0] }));
    l2.push(tube([[x * (l.W - 0.02), 2.2, half - l.cap - 0.1], [x * (l.W + 0.17), 2.3, half - l.cap + 0.18]], 0.018, BLACK), part(B(0.07, 0.42, 0.2, 0.03), BLACK, { p: [x * (l.W + 0.19), 2.05, half - l.cap + 0.18] }));
  }
  if (nose) l2.push(tube([[-0.2, 1.2, half - 0.02], [0.45, 1.75, half - 0.22]], 0.012, BLACK), ...(own ? [part(B(0.5, 0.12, 0.2), '#2a2b2e', { p: [0, 0.42, half + 0.02] })] : [part(B(1.5, 0.07, 0.05), BLACK, { p: [0, 0.4, half - 0.05] })]));
  if (tail) for (const x of [-1, 1]) l2.push(part(B(0.24, 0.12, 0.06), '#d11b14', { p: [x * 0.8, 0.95, -half + drop(0.8) - 0.01] }));
  // Pantograf na pierwszym członie Tatry i na środku Škody.
  if (own || c.mid) { const y = top, k = own ? 1.5 : 0; l2.push(part(B(1.1, 0.12, 1.5), '#3a3d40', { p: [0, y + 0.05, k] })); for (const x of [-0.45, 0.45]) l2.push(tube([[x, y + 0.1, k - 0.6], [x * 1.1, y + 1.05, k + 0.45], [x * 0.9, 5.42, k - 0.25]], 0.022, '#b98a35')); l2.push(tube([[-0.8, 5.36, k - 0.25], [-0.55, 5.46, k - 0.25], [0.55, 5.46, k - 0.25], [0.8, 5.36, k - 0.25]], 0.03, '#33363a'), tube([[-0.5, y + 1.05, k + 0.45], [0.5, y + 1.05, k + 0.45]], 0.018, '#b98a35')); }
  else l2.push(part(B(1.5, 0.26, half * 0.9, 0.06), '#6d7175', { p: [0, top + 0.1, 0] }));
  // Wnętrze: podłoga, fotele, poręcze, sufitowe światło, kabina.
  room.push(part(B(l.W * 1.86, 0.04, L - (nose ? 0.7 : 0) - (tail ? 0.7 : 0)), '#5b5e61', { p: [0, F - 0.02, ((tail ? 0.7 : 0) - (nose ? 0.7 : 0)) / 2] }));
  for (const q of seatsOf(t)) if (q.u > c.from && q.u < c.to) room.push(part(B(0.44, 0.06, 0.42, 0.02), l.seat, { p: [-q.side, F + 0.44, z(q.u)] }), part(B(0.44, 0.52, 0.05, 0.02), l.seat, { p: [-q.side, F + 0.73, z(q.u) - 0.22], r: [-0.12, 0, 0] }), part(B(0.05, 0.42, 0.3), '#4a4d50', { p: [-q.side, F + 0.21, z(q.u)] }));
  for (const d of doors) for (const e of [-0.8, 0.8]) if (Math.abs(d + e) < half - 0.4) room.push(tube([[-0.86, F, d + e], [-0.86, F + 2.05, d + e]], 0.018, l.pole));
  for (const x of [-0.5, 0.5]) room.push(tube([[x, F + 1.95, -half + 1.4], [x, F + 1.95, half - (nose ? 2.3 : 0.5)]], 0.016, l.pole));
  if (nose && (own ? c.from === 0 : true)) room.push(part(B(wheels ? l.W * 1.8 : 1.15, 1.05, 0.05), '#34373a', { p: [wheels ? 0 : 0.6, F + 0.52, half - 2.15] }), part(B(wheels ? 1.7 : 1.05, 0.5, 0.45, 0.1), '#2a2c2f', { p: [wheels ? 0 : 0.58, F + 0.75, half - 0.95] }), part(B(0.5, 0.95, 0.12, 0.04), '#1f2022', { p: [0.15, F + 0.75, half - 1.85] }));
  if (nose && !wheels) room.push(part(B(0.95, 0.62, 0.42, 0.05), '#2a2c2f', { p: [0.55, F + 0.31, half - 0.9] }), part(B(0.05, 1.05, 1.2), '#34373a', { p: [0.05, F + 0.52, half - 1.55] }));
  room.push(part(B(0.16, 0.03, L - 2.6), '#ffffff', { p: [0, top - 0.24, 0] }));
  // Skrzydła drzwi: przednie i tylne rozsuwają się osobno.
  const lo = Math.max(F, l.levels[1][0]) - 0.02, hi = l.levels[l.glass[1] + 1][0], H = hi - lo, lower = own ? '#b0201b' : RED, frame = own ? '#b0201b' : BLACK;
  const leaves = [1, -1].map((e) => {
    const f: THREE.BufferGeometry[] = [], p: THREE.BufferGeometry[] = [], w = DOOR - 0.01;
    for (const d of doors) { const at = d + e * (w / 2 + 0.005), X = -l.W + 0.01; f.push(part(B(0.04, 0.35, w), lower, { p: [X, lo + 0.175, at] }), part(B(0.04, 0.1, w), frame, { p: [X, hi - 0.05, at] }), ...[-1, 1].map((q) => part(B(0.04, H, 0.06), frame, { p: [X, lo + H / 2, at + q * (w / 2 - 0.03)] }))); p.push(part(B(0.012, H - 0.45, w - 0.12), '#ffffff', { p: [X, lo + 0.35 + (H - 0.45) / 2, at] })); }
    return doors.length ? { frame: merge(f), pane: merge(p) } : null;
  }).filter((q) => q !== null);
  return { body: merge([out.body, ...l2]), room: merge([lin.body, ...room]), panes: out.panes, lights: lights.length ? merge(lights) : null, leaves };
}

/** Wyświetlacze wszystkich linii w jednej teksturze: pomarańczowe diody Škody i niebieska tabliczka Tatry. */
export class Boards {
  readonly mat: THREE.MeshStandardMaterial; private readonly row = new Map<string, number>(); private readonly n: number; private readonly plain: Record<string, THREE.BufferGeometry> = {};
  constructor(lines: { ref: string; to: string }[]) {
    for (const l of lines) { const k = `${l.ref}|${l.to}`; if (!this.row.has(k)) this.row.set(k, this.row.size); } this.n = this.row.size;
    const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = 640; c.height = 96 * this.n;
    for (const [k, i] of this.row) {
      const [ref, to] = k.split('|'), y = i * 96; g.fillStyle = '#0b0c0d'; g.fillRect(0, y, 512, 96); g.fillStyle = '#ff8a24'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = "700 74px 'Courier New', monospace"; g.fillText(ref, 14, y + 51); const left = 30 + g.measureText(ref).width; g.font = "700 40px 'Courier New', monospace"; g.textAlign = 'center'; g.fillText(to, (left + 504) / 2, y + 50, 500 - left);
      // Siatka ciemnych linii rozbija litery na diody.
      g.fillStyle = 'rgba(8,9,10,0.5)'; for (let x = 0; x < 512; x += 4) g.fillRect(x, y, 1, 96); for (let q = 0; q < 96; q += 4) g.fillRect(0, y + q, 512, 1);
      g.fillStyle = '#17458f'; g.fillRect(512, y, 128, 96); g.fillStyle = '#ffffff'; g.font = "700 78px 'Helvetica Neue', Arial, sans-serif"; g.fillText(ref, 576, y + 52, 112);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.mat = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.5 });
  }
  geometry(t: TramType, ref: string, to: string): THREE.BufferGeometry {
    const key = `${t.name}|${ref}|${to}`; if (this.plain[key]) return this.plain[key];
    const i = this.row.get(`${ref}|${to}`) ?? 0, quad = (w: number, h: number, u0: number, u1: number, p: [number, number, number], r: [number, number, number]) => { const g = part(new THREE.PlaneGeometry(w, h), '#fff', { p, r }), uv = g.getAttribute('uv'); for (let k = 0; k < uv.count; k++) uv.setXY(k, (u0 + uv.getX(k) * (u1 - u0)) / 640, 1 - (i + 1 - uv.getY(k)) / this.n); return g; };
    const half = (t.sections[0].to - t.sections[0].from) / 2;
    return (this.plain[key] = t.name === 'T3' ? merge([quad(0.42, 0.3, 512, 640, [0, 2.68, half - 0.32], [-0.2, 0, 0]), quad(0.36, 0.27, 512, 640, [-1.265, 1.95, half - 3.4], [0, -Math.PI / 2, 0])]) : t.name !== '15T' ? merge([quad(1.7, 0.3, 0, 512, [0, 2.57, half - 0.075], [-0.07, 0, 0]), quad(1.2, 0.22, 0, 512, [-t.half - 0.004, 2.56, half - 3], [0, -Math.PI / 2, 0])]) : merge([quad(1.35, 0.25, 0, 512, [0, 2.56, half - 0.5], [-0.33, 0, 0]), quad(1.05, 0.2, 0, 512, [-1.245, 2.58, half - 3.65], [0, -Math.PI / 2, 0])]));
  }
}

interface View { type: TramType; root: THREE.Group; sections: { g: THREE.Group; leaves: THREE.Group[] }[]; board: THREE.Mesh; riders: { pose: Pose; u: number; side: number }[]; tram: TramCar | null }
export class Trams {
  readonly object = new THREE.Group(); readonly traffic: TramTraffic;
  private readonly boards: Boards; private readonly parts: Partial<Record<TramType['name'], Part[]>>; private readonly views: View[] = []; private readonly people: Crowd['people']; private readonly adults: number[]; private danger: [number, number][] = [];
  constructor(city: CityData, world: CollisionWorld, people: Crowd['people'], hour: number) {
    this.traffic = new TramTraffic(city.lines, (x, z) => world.groundAt(x, z, 1e9), hour); this.boards = new Boards(city.lines); this.people = people;
    this.adults = people.map((p, i) => ({ i, n: p.name })).filter((p) => !/Child/.test(p.n)).map((p) => p.i);
    this.parts = { '15T': TYPES['15T'].sections.map((c) => buildSection(TYPES['15T'], c)), T3: TYPES.T3.sections.map((c) => buildSection(TYPES.T3, c)) };
    for (const t of Object.values(TYPES)) this.view(t);
  }
  get nearest(): number { return this.traffic.nearest; }
  set ring(f: (d: number) => void) { this.traffic.ring = f; }
  private view(type: TramType): View {
    const root = new THREE.Group(), mesh = (g: THREE.BufferGeometry, m: THREE.Material, cast: boolean) => { const q = new THREE.Mesh(g, m); q.castShadow = cast; q.receiveShadow = m !== glass; if (m === glass) q.renderOrder = 2; return q; };
    const sections = this.parts[type.name]!.map((p) => { const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(mesh(p.body, paint, true), mesh(p.room, inner, false)); if (p.panes) g.add(mesh(p.panes, glass, false)); if (p.lights) g.add(mesh(p.lights, beam, false)); const leaves = p.leaves.map((q) => { const e = new THREE.Group(); e.add(mesh(q.frame, paint, false), mesh(q.pane, glass, false)); g.add(e); return e; }); root.add(g); return { g, leaves }; });
    const board = new THREE.Mesh(new THREE.BufferGeometry(), this.boards.mat); sections[0].g.add(board); root.visible = false; board.visible = false; this.object.add(root); const v: View = { type, root, sections, board, riders: [], tram: null }; this.views.push(v); return v;
  }
  private assign(v: View, t: TramCar) {
    v.tram = t; v.board.geometry = this.boards.geometry(v.type, t.line.ref, t.line.to); v.board.visible = true; const r = rng(t.id * 31 + 7);
    v.riders = seatsOf(v.type).filter(() => r() < 0.36).map((s) => ({ ...s, pose: { who: this.adults[Math.floor(r() * this.adults.length)], x: 0, y: 0, z: 0, yaw: 0, clip: 'sit', frame: r() * 30, scale: 0.96 + r() * 0.05, shade: r() } }));
    if (this.people.length) v.riders.push({ u: 1.75, side: -0.15, pose: { who: this.adults[Math.floor(r() * this.adults.length)], x: 0, y: 0, z: 0, yaw: 0, clip: 'sit', frame: 0, scale: 1, shade: r() } });
  }
  /** Przechodzień blisko tramwaju: kierunek, w którym ma się odsunąć, i odległość od osi wagonu. */
  avoid = (x: number, z: number): { x: number; z: number; d: number } | null => { let d = 2.4, a = 0, b = 0; for (const [px, pz] of this.danger) { const e = Math.hypot(x - px, z - pz); if (e < d) { d = e; a = x - px; b = z - pz; } } return d < 2.4 ? { x: a / (d || 1), z: b / (d || 1), d } : null; };
  /** Za ile sekund i jaki tramwaj podjedzie na przystanek obok gracza. */
  soon(p: { x: number; z: number }): { ref: string; to: string; seconds: number } | null {
    let best: { ref: string; to: string; seconds: number } | null = null;
    for (const t of this.traffic.trams) for (const s of t.line.stops) { if (s.s < t.s + 1 || s.s - t.s > 900) continue; const path = t.line.path, u = Math.min(path.len, s.s - 9); if (Math.hypot(path.x(u) - p.x, path.z(u) - p.z) > 12) continue; const between = t.line.stops.filter((q) => q.s > t.s && q.s < s.s).length, sec = (s.s - t.s) / 6.8 + between * 19 + Math.max(0, t.wait); if (!best || sec < best.seconds) best = { ref: t.line.ref, to: t.line.to, seconds: sec }; }
    return best;
  }
  update(dt: number, hour: number, player: { x: number; y: number; z: number }, eye: { x: number; z: number }, cars: { x: number; z: number }[] = []): Pose[] {
    const T = this.traffic, out: Pose[] = []; T.update(dt, hour, [player], cars); this.danger = [];
    for (const v of this.views) if (v.tram && !T.trams.includes(v.tram)) { v.tram = null; v.root.visible = false; }
    for (const t of T.trams) {
      const c = T.point(t, t.type.len / 2), far = Math.hypot(c[0] - eye.x, c[1] - eye.z), old = this.views.find((v) => v.tram === t);
      if (far > 620) { if (old) { old.tram = null; old.root.visible = false; } continue; }
      const v = old ?? this.views.find((q) => !q.tram && q.type === t.type) ?? this.view(t.type); if (v.tram !== t) this.assign(v, t); v.root.visible = true;
      v.sections.forEach((s, i) => { const p = T.pose(t, t.type.sections[i]), e = t.open * t.open * (3 - 2 * t.open); s.g.position.set(p.x, p.y + 0.02, p.z); s.g.rotation.set(p.pitch, p.yaw, 0); s.leaves.forEach((q, k) => { q.position.set(-0.07 * Math.min(1, t.open * 4), 0, (k ? -1 : 1) * e * (DOOR - 0.04)); }); });
      if (far < 90) { for (let u = -Math.min(14, 2 + t.v * 2); u <= t.type.len; u += 1.5) { const p = T.point(t, u); this.danger.push([p[0], p[1]]); } }
      if (far < 95) for (const r of v.riders) { const q = T.inside(t, r.u, r.side); r.pose.x = q.x; r.pose.y = q.y; r.pose.z = q.z; r.pose.yaw = q.yaw; r.pose.frame += dt * 1.1; out.push(r.pose); }
    }
    return out;
  }
}
