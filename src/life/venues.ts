import type { CityData } from '../data/types.ts';
import type { CollisionWorld } from '../physics/collision.ts';
import type { WalkGraph } from './walkGraph.ts';

/** Restauracje, kawiarnie i bary z mapy: gdzie wisi szyld i jak stoją stoliki. Bez grafiki, więc da się to sprawdzić testem. */
export interface Venue { name: string; kind: 'restaurant' | 'cafe' | 'pub'; x: number; z: number; y: number; nx: number; nz: number; /** Długość ściany i wysokość szyldu nad chodnikiem. */ len: number; lift: number; garden: boolean }
export interface Table { x: number; y: number; z: number; turn: number; venue: Venue }
export type Street = (x: number, z: number) => { d: number; yaw: number };

/** Odległość od osi najbliższej ulicy i kierunek do niej. */
export function streetFinder(graph: WalkGraph): Street {
  const cells = new Map<string, number[]>();
  graph.edges.forEach((e, i) => { const n = Math.ceil(e.len / 6); for (let k = 0; k <= n; k++) { const p = graph.point(e, k / n, 0), c = `${Math.floor(p.x / 12)},${Math.floor(p.z / 12)}`; (cells.get(c) ?? cells.set(c, []).get(c)!).push(i); } });
  return (x, z) => {
    let d = 99, yaw = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of cells.get(`${Math.floor(x / 12) + a},${Math.floor(z / 12) + b}`) ?? []) {
      const e = graph.edges[i], p = graph.nodes[e.a], q = graph.nodes[e.b], t = Math.max(0, Math.min(1, ((x - p.x) * (q.x - p.x) + (z - p.z) * (q.z - p.z)) / e.len ** 2)), cx = p.x + (q.x - p.x) * t, cz = p.z + (q.z - p.z) * t, w = Math.hypot(x - cx, z - cz);
      if (w < d) { d = w; yaw = Math.atan2(cx - x, cz - z); }
    }
    return { d, yaw };
  };
}

export function findVenues(city: CityData, world: CollisionWorld, street: Street): Venue[] {
  const out: Venue[] = [];
  for (const p of city.points) {
    if (p.k !== 'cafe' || !p.n) continue;
    // Bliska ściana wygrywa, ale musi wychodzić na ulicę, a nie na podwórko.
    const best = world.fronts(p.x, p.z, 17).map((f) => ({ f, s: street(f.x + f.nx, f.z + f.nz).d })).filter((q) => q.s < 13).sort((a, b) => a.f.d + a.s * 0.6 - b.f.d - b.s * 0.6);
    for (const { f } of best.slice(0, 6)) {
      const y = world.groundAt(f.x + f.nx * 0.6, f.z + f.nz * 0.6, -1e9); let done = false;
      // Sąsiednie lokale przesuwają szyldy wzdłuż ściany.
      for (const s of [0, 3.6, -3.6, 7.2, -7.2]) {
        const x = f.x - f.nz * s, z = f.z + f.nx * s; if (!world.solid(x - f.nx * 0.4, z - f.nz * 0.4, y + 3.5) || !world.solid(x - f.nx * 0.4, z - f.nz * 0.4, y + 2)) continue;
        if (s && (!world.solid(x - f.nx * 0.4 - f.nz * Math.sign(s) * 1.7, z - f.nz * 0.4 + f.nx * Math.sign(s) * 1.7, y + 2) || world.blocked(x + f.nx, z + f.nz, y + 0.5) || street(x + f.nx, z + f.nz).d >= 13)) continue;
        if (out.some((v) => Math.hypot(v.x - x, v.z - z) < 3.5)) continue;
        out.push({ name: p.n, kind: p.t === 'cafe' || p.t === 'ice_cream' ? 'cafe' : p.t === 'restaurant' ? 'restaurant' : 'pub', x, z, y, nx: f.nx, nz: f.nz, len: f.len, lift: 3.05, garden: !!p.o }); done = true; break;
      }
      if (done) break;
    }
  }
  return out;
}

/** Rzędy stolików równolegle do ściany lokalu; przy samym murze zostaje przejście dla kelnera. */
export function layGarden(v: Venue, free: (x: number, z: number) => boolean, ground: (x: number, z: number) => number, most = 8): Table[] {
  const out: Table[] = [], at = (u: number, w: number): [number, number] => [v.x + v.nx * w - v.nz * u, v.z + v.nz * w + v.nx * u];
  for (const w of [1.75, 4.8, 7.8]) for (const u of [0, -3, 3, -6, 6, -9, 9]) {
    if (out.length >= most) return out;
    const [x, z] = at(u, w); if (out.some((t) => Math.hypot(t.x - x, t.z - z) < 2.9) || !free(x, z)) continue;
    const y = ground(x, z); if (Math.abs(ground(x + 1, z + 1) - y) > 0.25 || Math.abs(ground(x - 1, z - 1) - y) > 0.25) continue;
    out.push({ x, y, z, turn: Math.atan2(v.nx, v.nz) + (((out.length * 7) % 5) - 2) * 0.16, venue: v });
  }
  return out;
}
