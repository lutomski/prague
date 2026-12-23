import * as THREE from 'three';
import { SLOPE } from './line.ts';

/** Zbiera czworokąty i profile ciągnięte wzdłuż torów, osobno dla każdego materiału. */
type V3 = [number, number, number]; type V2 = [number, number];
export class Shell<K extends string> {
  private readonly b = new Map<K, { p: number[]; n: number[]; u: number[]; c: number[] }>(); private readonly col = new THREE.Color();
  private bucket(k: K) { let q = this.b.get(k); if (!q) this.b.set(k, (q = { p: [], n: [], u: [], c: [] })); return q; }
  /** Czworokąt a-b-c-d zwrócony w stronę `to`. */
  quad(k: K, a: V3, b: V3, c: V3, d: V3, to: V3, color: string, uv: [V2, V2, V2, V2]) {
    const q = this.bucket(k), e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n: V3 = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...n) || 1, m: V3 = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], s = n[0] * (to[0] - m[0]) + n[1] * (to[1] - m[1]) + n[2] * (to[2] - m[2]) < 0 ? -1 : 1;
    this.col.set(color); for (const [v, t] of (s > 0 ? [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [d, 3]] : [[a, 0], [c, 2], [b, 1], [a, 0], [d, 3], [c, 2]]) as [V3, number][]) { q.p.push(...v); q.n.push((n[0] * s) / l, (n[1] * s) / l, (n[2] * s) / l); q.u.push(...uv[t]); q.c.push(this.col.r, this.col.g, this.col.b); }
  }
  /** Profil [z, y] przeciągnięty od x0 do x1; `rise` podnosi go wzdłuż drogi, `to` wskazuje wnętrze. */
  run(k: K | ((i: number) => K), prof: V2[], x0: number, x1: number, to: V2, color: string | ((i: number) => string), o: { u?: number; v?: number; rise?: (x: number) => number } = {}) {
    const h = o.rise ?? (() => 0), u = o.u ?? 1; let v = 0;
    for (let i = 0; i + 1 < prof.length; i++) {
      const [z0, y0] = prof[i], [z1, y1] = prof[i + 1], L = o.v ? Math.hypot(z1 - z0, y1 - y0) / o.v : 1, mx = (x0 + x1) / 2;
      this.quad(typeof k === 'function' ? k(i) : k, [x0, y0 + h(x0), z0], [x1, y0 + h(x1), z0], [x1, y1 + h(x1), z1], [x0, y1 + h(x0), z1], [mx, to[1] + h(mx), to[0]], typeof color === 'function' ? color(i) : color, [[x0 / u, v], [x1 / u, v], [x1 / u, v + L], [x0 / u, v + L]]); v += L;
    }
  }
  /** Pudełko: środek i wymiary. */
  box(k: K, c: V3, s: V3, color: string, scale = 1.2) {
    const [x, y, z] = c, [a, b, d] = [s[0] / 2, s[1] / 2, s[2] / 2], P = (i: number, j: number, l: number): V3 => [x + i * a, y + j * b, z + l * d], U = (w: number, h: number): [V2, V2, V2, V2] => [[0, 0], [w / scale, 0], [w / scale, h / scale], [0, h / scale]];
    for (const m of [1, -1]) { this.quad(k, P(-1, -1, m), P(1, -1, m), P(1, 1, m), P(-1, 1, m), [x, y, z + m * 99], color, U(s[0], s[1])); this.quad(k, P(m, -1, -1), P(m, -1, 1), P(m, 1, 1), P(m, 1, -1), [x + m * 99, y, z], color, U(s[2], s[1])); this.quad(k, P(-1, m, -1), P(1, m, -1), P(1, m, 1), P(-1, m, 1), [x, y + m * 99, z], color, U(s[0], s[2])); }
  }
  /** Płaska ściana w poprzek torów z otworem; `to` to strona, z której się na nią patrzy. */
  cross(k: K, outline: V2[], hole: V2[] | null, x: number, dir: 1 | -1, color: string, y = 0, scale = 2.4) {
    const s = new THREE.Shape(outline.map(([z, h]) => new THREE.Vector2(z, h))); if (hole) s.holes.push(new THREE.Path(hole.map(([z, h]) => new THREE.Vector2(z, h)))); const g = new THREE.ShapeGeometry(s), p = g.getAttribute('position'), I = g.index!.array, q = this.bucket(k); this.col.set(color);
    for (let i = 0; i < I.length; i += 3) for (const j of dir > 0 ? [0, 2, 1] : [0, 1, 2]) { const a = I[i + j], z = p.getX(a), h = p.getY(a); q.p.push(x, h + y, z); q.n.push(dir, 0, 0); q.u.push(z / scale, h / scale); q.c.push(this.col.r, this.col.g, this.col.b); }
  }
  meshes(mat: Record<K, THREE.Material>): THREE.Mesh[] {
    return [...this.b].map(([k, q]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(q.c, 3)); return new THREE.Mesh(g, mat[k]); });
  }
}
export const arc = (cz: number, cy: number, rz: number, ry: number, from: number, to: number, n: number): V2[] => Array.from({ length: n + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [cz + rz * Math.cos(a), cy + ry * Math.sin(a)]; });
/** Kilka stopni ruchomych schodów; przesunięcie o jeden stopień jest niewidoczne, więc wystarczy krótka pętla. */
export const PITCH = 0.4;
export function steps(run: number, out: 1 | -1, width: number): THREE.BufferGeometry {
  const s = new Shell<'s'>(), n = Math.floor(run / PITCH) - 1, rise = PITCH * SLOPE;
  for (let i = -1; i < n; i++) { const x0 = i * PITCH * out, x1 = (i + 1) * PITCH * out, y = (i + 0.5) * rise, w = width / 2; s.quad('s', [x0, y, -w], [x1, y, -w], [x1, y, w], [x0, y, w], [x0, y + 9, 0], '#6d7174', [[0, 0], [0, 1], [4, 1], [4, 0]]); s.quad('s', [x0, y - rise, -w], [x0, y - rise, w], [x0, y, w], [x0, y, -w], [x0 - out * 9, y, 0], '#3c4042', [[0, 0], [4, 0], [4, 0.5], [0, 0.5]]); s.quad('s', [x0, y + 0.002, -w], [x0 + 0.03 * out, y + 0.002, -w], [x0 + 0.03 * out, y + 0.002, w], [x0, y + 0.002, w], [x0, y + 9, 0], '#d3a21c', [[0, 0], [0, 0.1], [4, 0.1], [4, 0]]); }
  return s.meshes({ s: new THREE.MeshBasicMaterial() })[0].geometry;
}
