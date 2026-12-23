import { expect, test } from 'vitest';
import { unpack } from '../src/data/geo.ts';
import type { P2 } from '../src/data/geo.ts';
import { zebraBars } from '../src/world/zebra.ts';
import { city } from './helpers.ts';

const away = (x: number, z: number, l: P2[]) => { let b = 1e9; for (let i = 0; i + 1 < l.length; i++) { const [a, c] = [l[i], l[i + 1]], dx = c[0] - a[0], dz = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); b = Math.min(b, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return b; };
test('pasy leżą na jezdni, wzdłuż malowanych przejść', () => {
  const bars = zebraBars(city), roads = city.roads.filter((r) => r.k === 'road').map((r) => ({ w: r.w, l: unpack(r.p) })), painted = city.roads.filter((r) => r.cr === 2).map((r) => unpack(r.p));
  expect(painted.length).toBeGreaterThan(120); expect(bars.length).toBeGreaterThan(500);
  for (const b of bars) { expect(roads.some((r) => away(b.x, b.z, r.l) <= r.w / 2)).toBe(true); expect(painted.some((l) => away(b.x, b.z, l) < 0.1)).toBe(true); }
  const done = painted.filter((l) => bars.some((b) => away(b.x, b.z, l) < 0.1)).length; expect(done / painted.length).toBeGreaterThan(0.75);
});
