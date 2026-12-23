import { beforeAll, expect, test } from 'vitest';
import { unpack } from '../src/data/geo.ts';
import type { P2 } from '../src/data/geo.ts';
import { Terrain } from '../src/world/terrain.ts';
import { createDecks } from '../src/world/decks.ts';
import { BOUNDS, CollisionWorld } from '../src/physics/collision.ts';
import { city } from './helpers.ts';

let world: CollisionWorld; beforeAll(() => { const t = new Terrain(city.terrain); world = new CollisionWorld(city, t, createDecks(city, t)); });
const roads = city.roads.filter((r) => r.k === 'road').map((r) => ({ w: r.w, l: unpack(r.p) }));
const away = (x: number, z: number, l: P2[]) => { let b = 1e9; for (let i = 0; i + 1 < l.length; i++) { const [a, c] = [l[i], l[i + 1]], dx = c[0] - a[0], dz = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); b = Math.min(b, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return b; };
test('samochody jeżdżą po jezdni, nie po deptakach, i nie zawadzają o budynki', () => {
  const off: string[] = [], hit: string[] = []; expect(city.drives.length).toBeGreaterThan(14);
  city.drives.forEach((d, k) => { const l = unpack(d.p); l.forEach(([x, z], i) => {
    if (!i || i === l.length - 1) return; if (!roads.some((r) => away(x, z, r.l) <= r.w / 2 + 0.6)) off.push(`${k}: ${x},${z}`);
    const [a, b] = [l[i - 1], l[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), y = world.groundAt(x, z, 1e9); if (x < BOUNDS.x0 + 1.5 || x > BOUNDS.x1 - 1.5 || z < BOUNDS.z0 + 1.5 || z > BOUNDS.z1 - 1.5) return; expect(L).toBeGreaterThan(0.8); for (const s of [-0.95, 0.95]) if (world.blocked(x - ((b[1] - a[1]) / L) * s, z + ((b[0] - a[0]) / L) * s, y)) hit.push(`${k}: ${x},${z}`);
  }); });
  expect({ off: [...new Set(off)].length, hit: [...new Set(hit)] }).toEqual({ off: 0, hit: [] });
});
test('trasy obejmują oba brzegi, a na Rynek i most Karola nikt nie wjeżdża', () => {
  const all = city.drives.flatMap((d) => unpack(d.p)); expect(all.some(([x]) => x < -400)).toBe(true); expect(all.some(([x, z]) => x > 400 && z < -200)).toBe(true);
  for (const [x, z] of all) { expect(Math.hypot(x - 745, z + 40)).toBeGreaterThan(45); expect(x > -280 && x < 230 && Math.abs(z) < 60).toBe(false); }
});
