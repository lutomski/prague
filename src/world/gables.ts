import * as THREE from 'three';
import type { P2 } from '../data/geo.ts';

/** Szczyty kamienic od ulicy: barokowe woluty, renesansowe schodki i klasycystyczny trójkąt. */
export const GABLES = ['volute', 'steps', 'pediment', 'bell'] as const;
export type GableKind = (typeof GABLES)[number];

const HALF: Record<GableKind, (t: number) => P2[]> = {
  volute: () => [[1, 0], [1, 0.08], ...arc(1, 0.08, 0.66, 0.44), [0.66, 0.5], [0.6, 0.5], ...arc(0.6, 0.5, 0.34, 0.76), [0.38, 0.78], [0.38, 0.82]],
  steps: () => [[1, 0], [1, 0.18], [0.8, 0.18], [0.8, 0.4], [0.6, 0.4], [0.6, 0.61], [0.4, 0.61], [0.4, 0.81], [0.2, 0.81], [0.2, 1]],
  pediment: () => [[1, 0], [1, 0.22], [0.96, 0.22]],
  bell: () => [[0.96, 0], [0.96, 0.1], ...arc(0.96, 0.1, 0.5, 0.62), ...[1, 2, 3, 4].map((i): P2 => [0.5 * Math.cos((i / 5) * Math.PI * 0.5), 0.62 + 0.38 * Math.sin((i / 5) * Math.PI * 0.5)])],
};
/** Wklęsły łuk od punktu dolnego do górnego. */
function arc(x0: number, y0: number, x1: number, y1: number): P2[] { return [1, 2, 3, 4, 5, 6].map((i): P2 => { const a = (i / 6) * Math.PI * 0.5; return [x0 + (x1 - x0) * Math.sin(a), y0 + (y1 - y0) * (1 - Math.cos(a))]; }); }

/** Obrys szczytu w metrach: u od osi, y od gzymsu, przeciwnie do ruchu wskazówek zegara. */
export function gableOutline(kind: GableKind, w: number, h: number): P2[] {
  const right = HALF[kind](0), peak: P2[] = kind === 'steps' ? [] : [[0, 1]], left = right.map(([x, y]): P2 => [-x, y]).reverse();
  return [...right, ...peak, ...left].map(([x, y]) => [(x * w) / 2, y * h]);
}

export interface Gable { kind: GableKind; h: number; ridge: number }
/** Czy dom dostaje szczyt; `pick` to stała losowa liczba domu z przedziału 0–1. */
export function gableFor(o: { w: number; wall: number; roof: number; pick: number }): Gable | null {
  if (o.w < 5.5 || o.w > 17 || o.wall < 8 || o.roof < 2.2 || o.pick > 0.55) return null;
  const kind = GABLES[Math.floor((o.pick / 0.55) * 3.999)], h = Math.min(kind === 'pediment' ? 2.6 : 5.6, o.w * (kind === 'pediment' ? 0.24 : 0.5), o.roof * 1.15);
  return { kind, h, ridge: Math.min(h * 0.82, o.roof * 0.88) };
}

type Put = (p: number[], n: number[], u: number, v: number, c: THREE.Color) => void;
/** Trójkąt zwrócony w stronę normalnej, niezależnie od kolejności punktów. */
export function facet(put: Put, a: number[], b: number[], c: number[], n: number[], col: THREE.Color, uv: (p: number[]) => P2) {
  const x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], d = (x[1] * y[2] - x[2] * y[1]) * n[0] + (x[2] * y[0] - x[0] * y[2]) * n[1] + (x[0] * y[1] - x[1] * y[0]) * n[2];
  for (const p of d >= 0 ? [a, b, c] : [a, c, b]) { const t = uv(p); put(p, n, t[0], t[1], col); }
}
/** Rysuje szczyt nad ścianą A–B oraz krótki dach siodłowy wchodzący w dach główny. */
export function buildGable(o: { at: P2; dir: P2; out: P2; y: number; w: number; reach: number; g: Gable; wall: Put; tiles: Put; tint: THREE.Color; trim: THREE.Color; roof: THREE.Color }) {
  const { at, dir, out, y, w, g } = o, P = (u: number, h: number, d: number) => [at[0] + dir[0] * u + out[0] * d, y + h, at[1] + dir[1] * u + out[1] * d], N = (u: number, h: number, d: number) => { const l = Math.hypot(u, h, d) || 1; return [(dir[0] * u + out[0] * d) / l, h / l, (dir[1] * u + out[1] * d) / l]; };
  const pts = gableOutline(g.kind, w, g.h), uv = (p: number[]): P2 => [(p[0] - at[0]) * dir[0] + (p[2] - at[1]) * dir[1], p[1]], F = 0.12, B = -0.38;
  for (const t of THREE.ShapeUtils.triangulateShape(pts.map(([a, b]) => new THREE.Vector2(a, b)), [])) for (const [d, s] of [[F, 1], [B, -1]]) facet(o.wall, P(...pts[t[0]], d), P(...pts[t[1]], d), P(...pts[t[2]], d), N(0, 0, s), o.tint, uv);
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; if (p[1] === 0 && q[1] === 0) return; const n = N(q[1] - p[1], -(q[0] - p[0]), 0), e = 0.1, f0 = F + e, b0 = B - e, a = [P(...p, f0), P(...q, f0), P(...q, b0), P(...p, b0)]; facet(o.wall, a[0], a[1], a[2], n, o.trim, uv); facet(o.wall, a[0], a[2], a[3], n, o.trim, uv);
    // Kamienna listwa po krawędzi szczytu.
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ix = (-(q[1] - p[1]) / l) * 0.24, iy = ((q[0] - p[0]) / l) * 0.24, c = [P(...p, f0), P(...q, f0), P(q[0] + ix, q[1] + iy, f0), P(p[0] + ix, p[1] + iy, f0)]; facet(o.wall, c[0], c[1], c[2], N(0, 0, 1), o.trim, uv); facet(o.wall, c[0], c[2], c[3], N(0, 0, 1), o.trim, uv); });
  // Owalne okienko strychu w kamiennej ramie.
  const R = Math.min(0.55, g.h * 0.13), cy = g.h * (g.kind === 'pediment' ? 0.5 : 0.42); for (const [r, d, c] of [[R * 1.45, F + 0.05, o.trim], [R, F + 0.08, PANE]] as const) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, b = ((i + 1) / 16) * Math.PI * 2; facet(o.wall, P(0, cy, d), P(Math.cos(a) * r, cy + Math.sin(a) * r * 1.3, d), P(Math.cos(b) * r, cy + Math.sin(b) * r * 1.3, d), N(0, 0, 1), c, uv); }
  if (g.kind !== 'pediment') { const hw = w * 0.33, k = Math.hypot(hw, g.ridge); for (const s of [-1, 1]) { const n = N((s * g.ridge) / k, hw / k, 0), a = P(0, g.ridge, B), b = P(s * hw, 0, B), c = P(s * hw, 0, -o.reach), d = P(0, g.ridge, -o.reach), t = (p: number[]): P2 => [-((p[0] - at[0]) * out[0] + (p[2] - at[1]) * out[1]), ((p[1] - y) / g.ridge) * k]; facet(o.tiles, a, b, c, n, o.roof, t); facet(o.tiles, a, c, d, n, o.roof, t); } }
}
const PANE = new THREE.Color('#20262c');
