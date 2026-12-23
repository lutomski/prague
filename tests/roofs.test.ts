import { describe, expect, test } from 'vitest';
import { buildRoof, EAVE } from '../src/world/roofs.ts';
import { pointInRing, unpack } from '../src/data/geo.ts';
import type { P2 } from '../src/data/geo.ts';
import type { Building, RoofShape } from '../src/data/types.ts';
import { city } from './helpers.ts';

const distToRing = (x: number, z: number, r: P2[]) => Math.min(...r.map(([ax, az], i) => {
  const [bx, bz] = r[(i + 1) % r.length], L = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L));
  return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
}));

describe('dachy na prawdziwych budynkach', () => {
  const sample = city.buildings.filter((_, i) => i % 4 === 0);
  test('żaden wierzchołek nie jest NaN i nie wystaje dalej niż okap', () => {
    for (const b of sample) {
      const ring = unpack(b.o), g = buildRoof(b);
      expect(g.pos.length % 9).toBe(0);
      for (let i = 0; i < g.pos.length; i += 3) {
        const [x, y, z] = [g.pos[i], g.pos[i + 1], g.pos[i + 2]];
        expect(Number.isFinite(x + y + z)).toBe(true);
        if (!pointInRing(x, z, ring) && distToRing(x, z, ring) > EAVE * 3.1) throw new Error(`budynek ${b.id}: ${distToRing(x, z, ring).toFixed(2)} m poza obrysem`);
        expect(y).toBeLessThan(b.e + b.r + 0.3);
      }
    }
  });
  test('trójkąty dachu patrzą w górę lub na bok, nigdy w dół (poza cebulą, która ma przewężenie)', () => {
    let down = 0, all = 0;
    for (const b of sample.filter((q) => q.s !== 'onion')) { const g = buildRoof(b); for (let i = 1; i < g.nor.length; i += 9) { all++; if (g.nor[i] < -0.05) down++; } }
    expect(down / all).toBeLessThan(0.005);
  });
});
test.each<RoofShape>(['flat', 'pyramid', 'dome', 'onion', 'skillion'])('kształt %s osiąga zadaną wysokość', (s) => {
  const b: Building = { id: 1, o: [0, 0, 100, 0, 100, 100, 0, 100], b: 0, e: 10, r: s === 'flat' ? 0 : 5, s, k: 'tower', d: 90 };
  const ys = buildRoof(b).pos.filter((_, i) => i % 3 === 1);
  expect(Math.max(...ys)).toBeCloseTo(b.e + b.r, 0);
});
