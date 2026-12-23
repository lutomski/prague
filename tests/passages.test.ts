import { expect, test } from 'vitest';
import { unpack } from '../src/data/geo.ts';
import { BOUNDS, CollisionWorld } from '../src/physics/collision.ts';
import { createDecks } from '../src/world/decks.ts';
import { BULLS, LETENSKA, doorway, inPassage } from '../src/world/passages.ts';
import { Terrain } from '../src/world/terrain.ts';
import { city } from './helpers.ts';

const terrain = new Terrain(city.terrain), world = new CollisionWorld(city, terrain, createDecks(city, terrain)), b = city.buildings.find((q) => q.id === BULLS.building)!, ring = unpack(b.o);
const at = (s: number, off = 0): [number, number] => [BULLS.a[0] + BULLS.d[0] * s - BULLS.d[1] * off, BULLS.a[1] + BULLS.d[1] * s + BULLS.d[0] * off];
test('Bycze schody przecinają skrzydło pałacu dwoma otworami', () => {
  const cuts = ring.map((p, i) => doorway(b.id, p, ring[(i + 1) % ring.length], terrain)).filter((q) => q); expect(cuts.length).toBe(2);
  for (const c of cuts) { expect(c!.u1).toBeGreaterThan(c!.u0); expect(c!.top).toBeGreaterThan(60); } expect(doorway(1, ring[0], ring[1], terrain)).toBe(null);
});
test('schodami da się przejść w obie strony, a ich ścian nie', () => {
  for (const [from, to] of [[-1.5, BULLS.length + 1.5], [BULLS.length + 1.5, -1.5]]) { let p = at(from), y = world.groundAt(p[0], p[1], -1e9); const k = Math.sign(to - from) * 0.3; for (let s = from; Math.abs(s - to) > 0.31; s += k) { p = world.move(p, [p[0] + BULLS.d[0] * k, p[1] + BULLS.d[1] * k], y, 0.35) as [number, number]; y = world.groundAt(p[0], p[1], y); } const e = at(to); expect(Math.hypot(p[0] - e[0], p[1] - e[1])).toBeLessThan(0.6); }
  const m = at(5), y = world.groundAt(m[0], m[1], -1e9), out = world.move(m, at(5, 4), y, 0.35); expect(inPassage(out[0], out[1], y + 1, terrain)).toBe(true);
});
test('na dach domu na skarpie nie wchodzi się z ulicy', () => {
  const bad: number[] = [];
  for (const q of city.buildings) { if (q.b > 2.6 || q.k === 'roof' || q.e < 0.6) continue; const r = unpack(q.o); for (const [i, p] of r.entries()) { const n = r[(i + 1) % r.length], w = Math.hypot(n[0] - p[0], n[1] - p[1]); if (w < 1.5) continue; for (const s of [-1, 1]) { const x = (p[0] + n[0]) / 2 + (s * (n[1] - p[1]) / w) * 0.5, z = (p[1] + n[1]) / 2 - (s * (n[0] - p[0]) / w) * 0.5; if (x < BOUNDS.x0 || x > BOUNDS.x1 || z < BOUNDS.z0 || z > BOUNDS.z1) continue; const y = terrain.heightAt(x, z); if (inside(x, z, r) && !(q.h ?? []).some((h) => inside(x, z, unpack(h))) && !inPassage(x, z, y + 1, terrain) && !world.blocked(x, z, y)) bad.push(q.id); } } }
  expect([...new Set(bad)]).toEqual([]);
});
function inside(x: number, z: number, r: [number, number][]) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; }
test('tramwaje i autobusy przejeżdżają pod domem na Letenskiej, a nie przez ścianę', () => {
  const hits = new Set<string>(), near = (x: number, z: number) => Math.hypot(x - LETENSKA.a[0], z - LETENSKA.a[1]) < 30;
  for (const p of [...city.lines.map((l) => l.p), ...city.buses.map((l) => l.p), ...city.drives.map((l) => l.p)]) { const l = unpack(p); for (let i = 0; i + 1 < l.length; i++) for (let k = 0; k < 4; k++) { const x = l[i][0] + ((l[i + 1][0] - l[i][0]) * k) / 4, z = l[i][1] + ((l[i + 1][1] - l[i][1]) * k) / 4; if (near(x, z) && world.solid(x, z, world.groundAt(x, z, -1e9) + 1.5)) hits.add(`${Math.round(x)},${Math.round(z)}`); } }
  expect([...hits]).toEqual([]);
});
