import { expect, test } from 'vitest';
import { pointInRing, unpack } from '../src/data/geo.ts';
import { BAROQUE, GATE, NICHOLAS, REPLACED, UNROOFED, bellHelmet, greatDome, salvatorFront, southTransept } from '../src/landmarks/churches.ts';
import { Kit } from '../src/landmarks/details.ts';
import { gothicWall } from '../src/world/buildings.ts';
import { city } from './helpers.ts';

const by = (id: number) => city.buildings.find((b) => b.id === id)!, height = (k: Kit) => Math.max(...[...k.stone, ...k.plain, ...k.gold, ...k.glow].map((g) => { g.computeBoundingBox(); return g.boundingBox!.max.y; }));
test('św. Salwator jest barokowy, a katedra i Týn zostają gotyckie', () => {
  for (const id of BAROQUE.keys()) { expect(by(id), String(id)).toBeDefined(); expect(gothicWall(by(id))).toBe(false); }
  expect(gothicWall(by(GATE))).toBe(true); expect(gothicWall(by(455314030))).toBe(true);
});
test('front Salwatora patrzy na plac, a Złota Brama na dziedziniec', () => {
  const s = salvatorFront(city), g = southTransept(city); expect(s.nx).toBeLessThan(-0.9); expect(s.w).toBeGreaterThan(18); expect(g.nz).toBeGreaterThan(0.8); expect(g.w).toBeGreaterThan(10);
  for (const f of [s, g]) for (const d of [2, 5]) for (const u of [-0.35, 0, 0.35]) { const x = f.x + f.nx * d - f.nz * u * f.w, z = f.z + f.nz * d + f.nx * u * f.w; expect(city.buildings.some((b) => b.b < 3 && pointInRing(x, z, unpack(b.o))), `${x},${z}`).toBe(false); }
});
test('kopuła i dzwonnica św. Mikołaja są prawie równe i sięgają około 79 m', () => {
  for (const id of [...REPLACED, ...UNROOFED]) expect(by(id), String(id)).toBeDefined();
  const d = new Kit(), t = new Kit(); d.at({ x: 0, z: 0, nx: 0, nz: 1 }, 0, () => greatDome(d)); t.at({ x: 0, z: 0, nx: 0, nz: 1 }, 0, () => bellHelmet(t));
  expect(height(d)).toBeGreaterThan(76); expect(height(d)).toBeLessThan(81); expect(Math.abs(height(d) - height(t))).toBeLessThan(4); expect(by(NICHOLAS.dome).e).toBeCloseTo(50, 0); expect(by(NICHOLAS.bell).e).toBeCloseTo(54, 0);
});
