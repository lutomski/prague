import * as THREE from 'three';
import type { Road } from '../data/types.ts';
import type { P2 } from '../data/geo.ts';
import type { Materials } from './materials.ts';
import { merge, part } from './parts.ts';
import type { Terrain } from './terrain.ts';

/** Przejście przez budynek: oś od `a` w kierunku `d`, połowa szerokości i wysokość w świetle. */
export interface Passage { building: number; a: P2; d: P2; length: number; half: number; high: number; /** ścieżka przez przejście aż do dróg z mapy */ road: P2[]; /** przejazd ulicy, bez schodów i portyku */ street?: boolean }
const through = (building: number, a: P2, b: P2, half: number, high: number, road: P2[]): Passage => { const length = Math.hypot(b[0] - a[0], b[1] - a[1]); return { building, a, d: [(b[0] - a[0]) / length, (b[1] - a[1]) / length], length, half, high, road }; };
/** Bycze schody (Býčí schodiště): z ogrodu Na Valech na trzeci dziedziniec Zamku. */
export const BULLS = through(3367557, [-698, -385.45], [-703.65, -394.1], 1.15, 3, [[-688.5, -374.1], [-696.9, -383.7], [-698, -385.45], [-703.65, -394.1], [-707.1, -398.1]]);
/** Letenská: jezdnia z torami przechodzi pod domem obok kościoła św. Tomasza. Podłogą jest zwykła ulica. */
export const LETENSKA: Passage = { ...through(4681559, [-367.7, -201], [-355.8, -201.9], 2.55, 5.95, []), street: true };
export const PASSAGES: Passage[] = [BULLS, LETENSKA];
export const PASSAGE_ROADS: Road[] = PASSAGES.filter((p) => !p.street).map((p) => ({ k: 'steps', w: p.half * 2, p: p.road.flatMap(([x, z]) => [Math.round(x * 10), Math.round(z * 10)]) }) as Road);

const local = (p: Passage, x: number, z: number): P2 => [(x - p.a[0]) * p.d[0] + (z - p.a[1]) * p.d[1], -(x - p.a[0]) * p.d[1] + (z - p.a[1]) * p.d[0]];
/** Posadzka jest pozioma w poprzek i leży na wyższym brzegu gruntu, żeby teren nie wystawał spod stopni. */
function floor(p: Passage, s: number, terrain: Terrain): number { return Math.max(...[-1, 0, 1].map((k) => terrain.heightAt(p.a[0] + p.d[0] * s - p.d[1] * k * p.half, p.a[1] + p.d[1] * s + p.d[0] * k * p.half))) + 0.02; }
/** Wysokość posadzki w przejściu albo `null` poza nim. */
export function passageFloor(x: number, z: number, terrain: Terrain): number | null { for (const p of PASSAGES) { if (p.street) continue; const [s, o] = local(p, x, z); if (s > -0.6 && s < p.length + 0.6 && Math.abs(o) <= p.half) return floor(p, s, terrain); } return null; }
export function inPassage(x: number, z: number, y: number, terrain: Terrain): boolean { return PASSAGES.some((p) => { const [s, o] = local(p, x, z); return s > -0.6 && s < p.length + 0.6 && Math.abs(o) <= p.half && y < terrain.heightAt(x, z) + p.high; }); }
/** Otwór w ścianie od `q0` do `q1`: ułamki jej długości i wysokość nadproża. */
export function doorway(building: number, q0: P2, q1: P2, terrain: Terrain): { u0: number; u1: number; top: number } | null {
  for (const p of PASSAGES) {
    if (p.building !== building) continue; const [s0, o0] = local(p, ...q0), [s1, o1] = local(p, ...q1); if (Math.abs(o1 - o0) < 1e-6) continue;
    const u = [-p.half, p.half].map((h) => (h - o0) / (o1 - o0)).sort((a, b) => a - b), u0 = Math.max(0, u[0]), u1 = Math.min(1, u[1]), m = (u0 + u1) / 2, s = s0 + (s1 - s0) * m;
    if (u1 - u0 < 1e-3 || (Math.abs(s) > 0.8 && Math.abs(s - p.length) > 0.8)) continue;
    return { u0, u1, top: terrain.heightAt(q0[0] + (q1[0] - q0[0]) * m, q0[1] + (q1[1] - q0[1]) * m) + p.high + 0.2 };
  }
  return null;
}
/** Boczne ściany wnętrza, dla kolizji. */
export const sides = (p: Passage): [P2, P2][] => [-1, 1].map((k) => { const o = k * p.half, at = (s: number): P2 => [p.a[0] + p.d[0] * s - p.d[1] * o, p.a[1] + p.d[1] * s + p.d[0] * o]; return [at(0), at(p.length)]; });

/** Wnętrze: kamienne stopnie, ściany, sklepienie i Plečnikowy daszek na bykach od strony dziedzińca. */
export function createPassages(terrain: Terrain, mat: Materials): THREE.Group {
  const group = new THREE.Group(), W = '#d9cfba', STEP = '#b3a994', COPPER = '#6f9c89', BRONZE = '#4c4334';
  for (const p of PASSAGES) {
    const at = (s: number, o: number): P2 => [p.a[0] + p.d[0] * s - p.d[1] * o, p.a[1] + p.d[1] * s + p.d[0] * o], low = (s: number) => floor(p, s, terrain), yaw = Math.atan2(p.d[0], p.d[1]);
    const pos: number[] = [], uv: number[] = [], quad = (a: number[], b: number[], c: number[], d: number[], u: number, v: number) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(0, 0, u, 0, u, v, 0, 0, u, v, 0, v); };
    const prof: P2[] = [[-p.half, -0.6], [-p.half, p.high - 0.95]]; for (let i = 1; i < 10; i++) { const a = Math.PI * (1 - i / 10); prof.push([Math.cos(a) * p.half, p.high - 0.95 + Math.sin(a) * 0.95]); } prof.push([p.half, p.high - 0.95], [p.half, -0.6]);
    const n = Math.ceil(p.length), V = (s: number, [o, h]: P2) => { const q = at(s, o); return [q[0], low(s) + h, q[1]]; };
    for (let k = 0; k < n; k++) { const s0 = (k / n) * p.length, s1 = ((k + 1) / n) * p.length; for (let i = 0; i + 1 < prof.length; i++) quad(V(s0, prof[i]), V(s1, prof[i]), V(s1, prof[i + 1]), V(s0, prof[i + 1]), s1 - s0, Math.hypot(prof[i + 1][0] - prof[i][0], prof[i + 1][1] - prof[i][1])); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); const shell = mat.trim.clone(); shell.onBeforeCompile = mat.trim.onBeforeCompile; shell.customProgramCacheKey = mat.trim.customProgramCacheKey; shell.side = THREE.DoubleSide;
    const inner = new THREE.Mesh(part(g, W), shell); inner.receiveShadow = true; group.add(inner);
    const st: THREE.BufferGeometry[] = [], c = p.street ? 0 : Math.round((p.length + 1.4) / 0.32); for (let i = 0; i < c; i++) { const s = -0.7 + (i + 0.5) * 0.32, q = at(s, 0); st.push(part(new THREE.BoxGeometry(p.half * 2 - 0.02, 0.5, 0.34).rotateY(yaw), STEP, { p: [q[0], low(s) - 0.25, q[1]] })); }
    // Kamienny portal zamyka narożniki między prostym otworem a sklepieniem.
    for (const [s, k] of [[0, -1], [p.length, 1]]) { const h = new THREE.Shape(), w = p.half + 0.32, t = p.high + 0.3, r = p.high - 0.95; h.moveTo(-w, -1.2); h.lineTo(w, -1.2); h.lineTo(w, t); h.lineTo(-w, t); h.closePath(); const o = new THREE.Path(); o.moveTo(-p.half + 0.03, -1.2); o.lineTo(-p.half + 0.03, r); for (let i = 1; i < 12; i++) { const a = Math.PI * (1 - i / 12); o.lineTo(Math.cos(a) * (p.half - 0.03), r + Math.sin(a) * 0.92); } o.lineTo(p.half - 0.03, r); o.lineTo(p.half - 0.03, -1.2); o.closePath(); h.holes.push(o); const q = at(s + k * 0.02, 0); st.push(part(new THREE.ExtrudeGeometry(h, { depth: 0.3, bevelEnabled: false }).translate(0, 0, -0.15).rotateY(yaw), '#c4b99f', { p: [q[0], low(s), q[1]] })); }
    // Od dziedzińca: dwie kolumny, na nich byki, na bykach belka z miedzianym daszkiem.
    if (!p.street) {
    const e = p.length + 1.5, y = low(p.length + 0.6), f: THREE.BufferGeometry[] = [], put = (q: THREE.BufferGeometry, col: string, o: number, h: number, z: number, l = f) => { const r = at(e + z, o); l.push(part(q.rotateY(yaw), col, { p: [r[0], y + h, r[1]] })); };
    for (const k of [-1, 1]) {
      const o = k * (p.half + 0.35); put(new THREE.CylinderGeometry(0.17, 0.2, 2.5, 16), '#a39a88', o, 1.05, 0, st); put(new THREE.BoxGeometry(0.56, 0.14, 0.9), '#c9bfa9', o, 2.36, 0, st);
      put(new THREE.CapsuleGeometry(0.17, 0.5, 5, 12).rotateX(Math.PI / 2), BRONZE, o, 2.76, 0); put(new THREE.SphereGeometry(0.2, 12, 9), BRONZE, o, 2.84, 0.24); put(new THREE.SphereGeometry(0.13, 10, 8).scale(0.85, 1, 1.5), BRONZE, o, 2.82, 0.52);
      for (const a of [-1, 1]) { for (const b of [-0.22, 0.26]) put(new THREE.CylinderGeometry(0.045, 0.035, 0.32, 7), BRONZE, o + a * 0.1, 2.56, b); put(new THREE.TorusGeometry(0.1, 0.022, 5, 10, Math.PI).rotateZ(a > 0 ? -0.4 : 0.4), BRONZE, o + a * 0.11, 2.94, 0.5); }
    }
    put(new THREE.BoxGeometry(p.half * 2 + 1.6, 0.2, 0.3), BRONZE, 0, 3.1, 0); put(new THREE.BoxGeometry(p.half * 2 + 1.9, 0.07, 2.2).rotateX(0.1), COPPER, 0, 3.27, -0.45); const q = new THREE.Mesh(merge(f), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 })); q.castShadow = q.receiveShadow = true; group.add(q);
    }
    for (const [l, m] of [[st, mat.stone]] as const) { const q = new THREE.Mesh(merge(l), m); q.castShadow = q.receiveShadow = true; group.add(q); }
    const lamp = new THREE.MeshStandardMaterial({ color: '#fff1d6', emissive: '#ffb765', emissiveIntensity: 1.1 }); for (const s of [0.28, 0.72]) { const q = at(s * p.length, 0), b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), lamp); b.position.set(q[0], low(s * p.length) + p.high - 0.3, q[1]); group.add(b); }
  }
  group.name = 'przejścia'; return group;
}
