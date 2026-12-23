import { beforeAll, expect, test } from 'vitest';
import { city } from './helpers.ts';
import { Terrain } from '../src/world/terrain.ts';
import { createDecks } from '../src/world/decks.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { WalkGraph } from '../src/life/walkGraph.ts';
import { findVenues, layGarden, streetFinder } from '../src/life/venues.ts';
import type { Table, Venue } from '../src/life/venues.ts';

let world: CollisionWorld, street: ReturnType<typeof streetFinder>, venues: Venue[]; const tables: Table[] = [];
beforeAll(() => {
  const t = new Terrain(city.terrain); world = new CollisionWorld(city, t, createDecks(city, t)); street = streetFinder(new WalkGraph(city, world)); venues = findVenues(city, world, street);
  for (const v of venues) if (v.garden) tables.push(...layGarden(v, (x, z) => { const y = world.groundAt(x, z, -1e9); return [[0, 0], [1.05, 0], [-1.05, 0], [0, 1.05], [0, -1.05]].every(([a, b]) => !world.blocked(x + a, z + b, y)) && !tables.some((q) => Math.hypot(q.x - x, q.z - z) < 1.9) && street(x, z).d > 2.6; }, (x, z) => world.groundAt(x, z, -1e9)));
});
test('większość lokali z mapy ma szyld na ścianie od strony ulicy', () => {
  const all = city.points.filter((p) => p.k === 'cafe' && p.n && p.x > -1040 && p.x < 945 && p.z > -730 && p.z < 395); expect(venues.length / all.length).toBeGreaterThan(0.75);
  for (const v of venues) { expect(world.solid(v.x - v.nx * 0.4, v.z - v.nz * 0.4, v.y + 2)).toBe(true); expect(world.blocked(v.x + v.nx, v.z + v.nz, v.y + 0.5)).toBe(false); expect(street(v.x + v.nx, v.z + v.nz).d).toBeLessThan(13); expect(Math.hypot(v.nx, v.nz)).toBeCloseTo(1); }
});
test('szyldy nie wiszą jeden na drugim', () => { for (let i = 0; i < venues.length; i++) for (let j = 0; j < i; j++) if (Math.hypot(venues[i].x - venues[j].x, venues[i].z - venues[j].z) < 1.5) expect(Math.abs(venues[i].y + venues[i].lift - venues[j].y - venues[j].lift)).toBeGreaterThan(0.4); });
test('ogródki mają tylko lokale, które mają je na mapie, i zostawiają przejście', () => {
  const names = new Set(city.points.filter((p) => p.o).map((p) => p.n)); for (const v of venues) if (v.garden) expect(names.has(v.name)).toBe(true);
  expect(tables.length).toBeGreaterThan(150); for (const t of tables) { expect(street(t.x, t.z).d).toBeGreaterThan(2.5); expect(Math.hypot(t.x - t.venue.x, t.z - t.venue.z)).toBeLessThan(13); }
});
