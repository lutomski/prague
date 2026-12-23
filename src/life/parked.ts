import type { CityData } from '../data/types.ts';
import { rng, unpack } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import type { CollisionWorld } from '../physics/collision.ts';
import { FLEET } from './carTypes.ts';
import type { CarType } from './carTypes.ts';
import { Tracks } from './tracks.ts';
import type { WalkGraph } from './walkGraph.ts';

/** Auto stojące na miejscu z mapy. */
export interface Parked { x: number; y: number; z: number; yaw: number; pitch: number; type: CarType; paint: number; id: number }
/** Punkty obrysu nadwozia, z zapasem `m` metrów. */
export function outline(c: Pick<Parked, 'x' | 'z' | 'yaw' | 'type'>, m = 0): P2[] {
  const s = Math.sin(c.yaw), k = Math.cos(c.yaw), L = c.type.len / 2 + m, W = c.type.width / 2 + m; return [-1, -0.5, 0, 0.5, 1].flatMap((a) => [-1, 0, 1].map((b): P2 => [c.x + s * L * a + k * W * b, c.z + k * L * a - s * W * b]));
}
const inside = (c: Pick<Parked, 'x' | 'z' | 'yaw' | 'type'>, o: P2[]) => { const s = Math.sin(c.yaw), k = Math.cos(c.yaw); return o.some(([x, z]) => { const dx = x - c.x, dz = z - c.z; return Math.abs(dx * s + dz * k) < c.type.len / 2 && Math.abs(dx * k - dz * s) < c.type.width / 2; }); };
/** Siatka punktów do szybkiego pytania o odległość. */
class Near { private readonly c = new Map<number, number[]>(); add(x: number, z: number) { const k = Math.floor(x / 4) * 8192 + Math.floor(z / 4), l = this.c.get(k); if (l) l.push(x, z); else this.c.set(k, [x, z]); } line(p: P2[]) { for (let i = 0; i + 1 < p.length; i++) { const n = Math.ceil(Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]) / 0.8) || 1; for (let k = 0; k <= n; k++) this.add(p[i][0] + ((p[i + 1][0] - p[i][0]) * k) / n, p[i][1] + ((p[i + 1][1] - p[i][1]) * k) / n); } }
  within(x: number, z: number, d: number): boolean { const i = Math.floor(x / 4), j = Math.floor(z / 4); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const l = this.c.get(a * 8192 + b); if (l) for (let k = 0; k < l.length; k += 2) if ((l[k] - x) ** 2 + (l[k + 1] - z) ** 2 < d * d) return true; } return false; } }

/** Zajmuje większość miejsc, pomijając te, które stałyby na trasie auta, tramwaju albo pieszych. */
export function park(city: CityData, world: CollisionWorld, graph: WalkGraph, busy = 0.84): Parked[] {
  const r = rng(1405), lanes = new Near(), wide = new Near(), paths = new Near(), things = new Near(), tracks = new Tracks(city), out: Parked[] = [];
  for (const d of city.drives) lanes.line(unpack(d.p)); for (const b of city.buses) wide.line(unpack(b.p)); for (const e of graph.edges) { const a = graph.nodes[e.a], b = graph.nodes[e.b]; paths.line([[a.x, a.z], [b.x, b.z]]); } for (const p of city.points) things.add(p.x, p.z);
  const P = city.parking;
  for (let i = 0; i < P.length; i += 3) {
    const empty = r() > busy, type = FLEET[Math.floor(r() ** 1.15 * FLEET.length)], paint = r(), x = P[i] / 10 + (r() - 0.5) * 0.16, z = P[i + 1] / 10 + (r() - 0.5) * 0.16, yaw = P[i + 2] / 100 + (r() - 0.5) * 0.05; if (empty) continue;
    const c: Parked = { x, y: 0, z, yaw, pitch: 0, type, paint, id: i / 3 }, o = outline(c, 0.1), g = (p: P2) => world.groundAt(p[0], p[1], -1e9), s = Math.sin(yaw), k = Math.cos(yaw), h = type.base / 2;
    // Najpierw środek: większość odpada od razu, bez liczenia całego obrysu.
    if (lanes.within(x, z, 2) || paths.within(x, z, 1.4)) continue;
    if (o.some((p) => world.solid(p[0], p[1], g(p) + 1) || world.inRiver(...p) || lanes.within(p[0], p[1], 1.35) || wide.within(p[0], p[1], 1.8) || paths.within(p[0], p[1], 0.75) || things.within(p[0], p[1], 0.55) || tracks.distance(p[0], p[1]) < 1.75)) continue;
    // Obrysy na mapie czasem zachodzą na siebie.
    if (out.some((q) => Math.hypot(q.x - x, q.z - z) < 5.2 && (inside(q, o) || inside(c, outline(q, 0.1))))) continue;
    const f = g([x + s * h, z + k * h]), b = g([x - s * h, z - k * h]); if (Math.abs(f - b) > 0.8) continue; c.y = (f + b) / 2; c.pitch = -Math.atan2(f - b, type.base); out.push(c);
  }
  return out;
}
/** Zwęża chodniki tak, żeby przechodnie nie przenikali przez stojące auta. */
export function squeeze(graph: WalkGraph, cars: readonly Parked[]) {
  const near = new Near(); for (const c of cars) for (const p of outline(c)) near.add(...p);
  for (const e of graph.edges) for (const off of [1, -1]) while (e.clear > 0) { let hit = false; for (let t = 0, n = Math.ceil(e.len / 0.8); t <= n && !hit; t++) { const p = graph.point(e, t / n, off * e.clear); hit = near.within(p.x, p.z, 0.62); } if (!hit) break; e.clear = Math.max(0, e.clear - 0.3); }
}
