import { beforeAll, expect, test } from 'vitest';
import { unpack } from '../src/data/geo.ts';
import { outline, park, squeeze } from '../src/life/parked.ts';
import type { Parked } from '../src/life/parked.ts';
import { Tracks } from '../src/life/tracks.ts';
import { WalkGraph } from '../src/life/walkGraph.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { createDecks } from '../src/world/decks.ts';
import { Terrain } from '../src/world/terrain.ts';
import { city } from './helpers.ts';

let world: CollisionWorld, graph: WalkGraph, cars: Parked[];
beforeAll(() => { const t = new Terrain(city.terrain); world = new CollisionWorld(city, t, createDecks(city, t)); graph = new WalkGraph(city, world); cars = park(city, world, graph); squeeze(graph, cars); });
test('w mieście stoi dużo aut, także w Malej Stranie i Josefovie', () => {
  expect(cars.length).toBeGreaterThan(250); expect(cars.filter((c) => c.x < -200).length).toBeGreaterThan(40); expect(cars.filter((c) => c.x > 300 && c.z < -150).length).toBeGreaterThan(60); expect(new Set(cars.map((c) => c.type)).size).toBe(6);
});
test('auta nie stoją w domach, na torach, na pasie ruchu ani w sobie nawzajem', () => {
  const tracks = new Tracks(city), lanes = city.drives.flatMap((d) => unpack(d.p));
  for (const c of cars) { const o = outline(c); for (const [x, z] of o) { expect(world.solid(x, z, world.groundAt(x, z, -1e9) + 1)).toBe(false); expect(tracks.distance(x, z)).toBeGreaterThan(1.7); }
    expect(lanes.some(([x, z]) => Math.hypot(x - c.x, z - c.z) < 1.9)).toBe(false);
    for (const q of cars) if (q !== c && Math.hypot(q.x - c.x, q.z - c.z) < 5) { const s = Math.sin(q.yaw), k = Math.cos(q.yaw); for (const [x, z] of o) { const dx = x - q.x, dz = z - q.z; expect(Math.abs(dx * s + dz * k) < q.type.len / 2 - 0.1 && Math.abs(dx * k - dz * s) < q.type.width / 2 - 0.1, `${c.x},${c.z}`).toBe(false); } } }
}, 20000);
test('przechodnie mają wolną drogę obok stojących aut', () => {
  for (const e of graph.edges) { if (!e.open) continue; const m = graph.point(e, 0.5, 0), by = cars.filter((c) => Math.hypot(c.x - m.x, c.z - m.z) < e.len / 2 + 5); if (!by.length) continue; for (const off of [0, e.clear, -e.clear]) for (let t = 0; t <= 1; t += 0.1) { const p = graph.point(e, t, off); for (const c of by) { const dx = p.x - c.x, dz = p.z - c.z, s = Math.sin(c.yaw), k = Math.cos(c.yaw); expect(Math.abs(dx * s + dz * k) < c.type.len / 2 && Math.abs(dx * k - dz * s) < c.type.width / 2).toBe(false); } } }
}, 20000);
