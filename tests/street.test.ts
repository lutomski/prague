import { expect, test } from 'vitest';
import type { Crowd, Pose } from '../src/life/crowd.ts';
import { Cars } from '../src/life/carFleet.ts';
import type { Car } from '../src/life/cars.ts';
import { People } from '../src/life/people.ts';
import { TramTraffic } from '../src/life/tramline.ts';
import { WalkGraph } from '../src/life/walkGraph.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { createDecks } from '../src/world/decks.ts';
import { Terrain } from '../src/world/terrain.ts';
import { city } from './helpers.ts';
import { vi } from 'vitest';

// Napisy na tablicach potrzebują płótna, którego w teście nie ma.
vi.stubGlobal('document', { createElement: () => ({ getContext: () => new Proxy({}, { get: (_, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => undefined), set: () => true }) }) });
test('piesi, auta i tramwaje mijają się bez wypadku i bez zatoru', () => {
  const t = new Terrain(city.terrain), world = new CollisionWorld(city, t, createDecks(city, t)), graph = new WalkGraph(city, world), clips = { walk: [0, 36, 1.1], stroll: [36, 42, 0.8], idle: [78, 32], look: [110, 32], sit: [142, 16], brolly: [158, 36], talk: [194, 48, 0, 8], phone: [242, 32, 0, 6], photo: [274, 12, 0, 4], pick: [286, 40, 0, 10], sit2: [326, 24, 0, 4] };
  const crowd = { people: Array.from({ length: 39 }, (_, i) => ({ name: `Male_Adult_${i}`, light: false, clips, grip: [0, 1, 0] })), begin() {}, end() {}, draw(_: Pose) {}, pace: (_: number, c: 'walk' | 'stroll') => clips[c][2] } as unknown as Crowd;
  const eye = { x: -400, z: -430, dx: 0, dz: 1, cos: -1 }, far = { x: -400, z: -430 }, people = new People(crowd, graph, world, [], [], 280, [eye.x, eye.z]), cars = new Cars(city, world, 14), trams = new TramTraffic(city.lines, (x, z) => world.groundAt(x, z, 1e9), 14); people.avoid = cars.avoid;
  const still = new Map<Car, number>(), hits = new Set<string>(); let longest = 0, met = 0;
  for (let i = 0; i < 3000; i++) {
    trams.update(0.1, 14, [], cars.traffic.obstacles()); cars.update(0.1, 14, eye, people.onFoot(), trams.sweeps()); people.update(0.1, eye, far, []); const on = people.onFoot();
    for (const c of cars.traffic.cars) { const w = c.v < 0.1 ? (still.get(c) ?? 0) + 0.1 : 0; still.set(c, w); longest = Math.max(longest, w); if (i < 50 || i % 3) continue; const b = cars.traffic.body(c); for (const p of on) for (const [x, z] of b) { const d = Math.hypot(p.x - x, p.z - z); if (d < 6) met++; if (d < 0.75 && c.v > 1) hits.add(`${Math.round(x)},${Math.round(z)}`); } }
  }
  expect(met).toBeGreaterThan(200); expect([...hits]).toEqual([]); expect(longest).toBeLessThan(110);
}, 60000);
