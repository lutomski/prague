import { beforeAll, expect, test } from 'vitest';
import { Player } from '../src/player/controller.ts';
import { DWELL, MetroRide, MetroWorld, PERIOD, STATIONS, trains, waitFor } from '../src/metro/line.ts';
import { entrances } from '../src/metro/entrances.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { createDecks } from '../src/world/decks.ts';
import { Terrain } from '../src/world/terrain.ts';
import { city } from './helpers.ts';

let world: MetroWorld; beforeAll(() => { world = new MetroWorld(); });
/** Idzie do celu najprostszą drogą, jak gość trzymający `W`. */
function walk(p: Player, to: [number, number], limit = 200, fast = false) { for (let t = 0; t < limit; t += 0.05) { if (Math.hypot(p.x - to[0], p.z - to[1]) < 0.4) return t; p.yaw = Math.atan2(p.x - to[0], p.z - to[1]); p.update(0.05, { forward: 1, side: 0, fast }); world.carry(p, 0.05); } return Infinity; }

test('z hali schodzi się schodami na peron i wraca na górę', () => {
  for (const s of STATIONS) {
    const p = new Player(world, s.hall[0], s.hall[1]); expect(p.y).toBeCloseTo(s.depth, 1);
    const down = s.lanes.find((l) => l.dir < 0)!, up = s.lanes.find((l) => l.dir > 0)!;
    expect(walk(p, [s.top + s.out * 1, down.z])).toBeLessThan(30); expect(walk(p, [s.foot - s.out * 1, down.z])).toBeLessThan(60); expect(p.y).toBeCloseTo(0, 1);
    expect(walk(p, [s.gaps[0], 0])).toBeLessThan(90); expect(walk(p, [s.gaps[0], 7])).toBeLessThan(20);
    expect(walk(p, [s.gaps[0], 0])).toBeLessThan(20); expect(walk(p, [s.foot - s.out * 1, up.z])).toBeLessThan(90); expect(walk(p, [s.top + s.out * 1, up.z])).toBeLessThan(60); expect(p.y).toBeCloseTo(s.depth, 1);
  }
});
test('stojąc na schodach, jedzie się samemu, a z peronu nie da się spaść na tory', () => {
  const s = STATIONS[0], l = s.lanes.find((q) => q.dir < 0)!, p = new Player(world, s.top - s.out * 1, l.z); let t = 0;
  for (; t < 120 && p.y > 0.05; t += 0.05) { p.update(0.05, { forward: 0, side: 0, fast: false }); world.carry(p, 0.05); }
  expect(t).toBeGreaterThan(40); expect(t).toBeLessThan(90);
  expect(world.groundAt(45, 7)).toBe(0); expect(world.groundAt(45, 0)).toBeGreaterThan(5);
  for (const z of [1, -1]) { const q = new Player(world, s.x, 7 * z); for (let i = 0; i < 200; i++) { q.yaw = z > 0 ? Math.PI : 0; q.update(0.05, { forward: 1, side: 0, fast: true }); } expect(Math.abs(q.z)).toBeLessThan(8.3); }
});
test('pociągi stają dokładnie na obu stacjach, jadą płynnie i nie nachodzą na siebie', () => {
  const stops = new Set<string>();
  for (let t = 0; t < PERIOD * 3; t += 0.1) {
    const a = trains(t), b = trains(t + 0.1);
    for (const q of a) {
      if (q.open > 0) { expect(q.v).toBe(0); expect(Math.abs(q.x - q.at!.x)).toBeLessThan(0.05); stops.add(`${q.dir}${q.at!.name}`); }
      const n = b.find((r) => r.id === q.id); if (n) expect(Math.abs(n.x - q.x)).toBeLessThan(1.75);
      for (const r of a) if (r !== q && r.dir === q.dir) expect(Math.abs(r.x - q.x)).toBeGreaterThan(130);
    }
  }
  expect(stops.size).toBe(4); expect(DWELL).toBeGreaterThan(15);
  for (const s of STATIONS) for (const d of [1, -1] as const) for (let t = 0; t < PERIOD; t += 7) expect(waitFor(s, d, t)).toBeLessThanOrEqual(PERIOD);
});
test('przejazd: wsiada się na Staroměstskiej, wysiada na Malostranskiej', () => {
  const [a, b] = STATIONS, ride = new MetroRide(world), p = new Player(world, a.x, -7.6), idle = { forward: 0, side: 0, fast: false }; let t = 0;
  while (!ride.near(p, t) && t < PERIOD + 5) t += 0.1; ride.board(p, t); expect(ride.active).toBe(true); const t0 = t; expect(ride.next(t)!.name).toBe(b.name);
  while (t < t0 + 150) { t += 0.05; ride.update(0.05, t, idle, p); const q = ride.train(t); if (q?.at === b && ride.canLeave(t)) break; }
  ride.leave(p, t); expect(ride.active).toBe(false); expect(t - t0).toBeLessThan(110); expect(Math.abs(p.x - b.x)).toBeLessThan(50); expect(world.blocked(p.x, p.z, 0.35)).toBe(false);
  // Kto nie wysiądzie na ostatniej stacji, zostaje odstawiony na peron.
  ride.board(p, t); for (const e = t + 200; t < e; t += 0.05) ride.update(0.05, t, idle, p); expect(ride.active).toBe(false); expect(world.blocked(p.x, p.z, 0.35)).toBe(false);
});
test('wejścia z ulicy są dostępne i prowadzą na właściwą stację', () => {
  const terrain = new Terrain(city.terrain), out = new CollisionWorld(city, terrain, createDecks(city, terrain)), list = entrances(city, out);
  expect(list.filter((e) => e.station === 'Staroměstská').length).toBeGreaterThan(0); expect(list.filter((e) => e.station === 'Malostranská').length).toBeGreaterThan(0);
  for (const e of list) expect(out.blocked(e.x, e.z, out.groundAt(e.x, e.z, 1e9))).toBe(false);
});
