import { expect, test } from 'vitest';
import { city } from './helpers.ts';
import { pointInRing, unpack } from '../src/data/geo.ts';
import { Terrain } from '../src/world/terrain.ts';
import { createDecks } from '../src/world/decks.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { PLACES } from '../src/ui/places.ts';

const terrain = new Terrain(city.terrain), world = new CollisionWorld(city, terrain, createDecks(city, terrain));
const solid = city.buildings.filter((b) => b.b < 2 && b.k !== 'roof').map((b) => ({ r: unpack(b.o), h: (b.h ?? []).map(unpack) }));
const indoors = (x: number, z: number) => solid.some((b) => pointInRing(x, z, b.r) && !b.h.some((h) => pointInRing(x, z, h)));

test('wolne miejsce nigdy nie leży wewnątrz budynku', () => {
  for (const [x, z] of [[-190, 45], [420, 30], [-515, -110]]) {
    expect(indoors(x, z)).toBe(true);
    const s = world.freeSpot(x, z, world.groundAt(x, z, -1e9), 0.35);
    expect(indoors(s[0], s[1]), `${x},${z}`).toBe(false);
    expect(Math.hypot(s[0] - x, s[1] - z)).toBeLessThan(40);
  }
});
test('każde miejsce z menu leży na zewnątrz', () => { for (const p of PLACES) expect(indoors(...p.at), p.name).toBe(false); });
