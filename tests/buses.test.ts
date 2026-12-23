import { beforeAll, expect, test } from 'vitest';
import { unpack } from '../src/data/geo.ts';
import { CarTraffic } from '../src/life/cars.ts';
import type { Car, Step } from '../src/life/cars.ts';
import { BusStopper, joinRides } from '../src/life/busline.ts';
import { TramRide, TramTraffic } from '../src/life/tramline.ts';
import { park } from '../src/life/parked.ts';
import { WalkGraph } from '../src/life/walkGraph.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { createDecks } from '../src/world/decks.ts';
import { Terrain } from '../src/world/terrain.ts';
import { city } from './helpers.ts';

let world: CollisionWorld, ground: (x: number, z: number) => number;
beforeAll(() => { const t = new Terrain(city.terrain); world = new CollisionWorld(city, t, createDecks(city, t)); ground = (x, z) => world.groundAt(x, z, 1e9); });
const calm: Step = { hour: 14, walkers: [], trams: [], eye: null }, buses = (t: CarTraffic) => t.cars.filter((c) => c.bus);
const gap = (a: [number, number][], b: [number, number][]) => { let d = 1e9; for (const p of a) for (const q of b) d = Math.min(d, Math.hypot(p[0] - q[0], p[1] - q[1])); return d; };

test('linie 194 i 207 jadą w obie strony przez prawdziwe przystanki', () => {
  expect(city.buses.map((b) => b.ref).sort()).toEqual(['194', '194', '207', '207']); const names = new Set(city.buses.flatMap((b) => b.stops.map((s) => s.n)));
  for (const n of ['Malostranské náměstí', 'Valdštejnské náměstí', 'Mariánské náměstí', 'Staroměstské náměstí', 'Právnická fakulta']) expect(names.has(n), n).toBe(true);
  for (const b of city.buses) for (let i = 1; i < b.stops.length; i++) expect(b.stops[i].s).toBeGreaterThan(b.stops[i - 1].s);
});
test('autobus mieści się w ulicach', () => {
  const traffic = new CarTraffic([], ground, 14, city.buses), hits: string[] = [];
  for (const [k, l] of city.buses.entries()) { const c = traffic.probe(k); for (c.s = c.type.len + 1; c.s < c.path.len - 1; c.s += 1.5) { const q = traffic.pose(c), s = Math.sin(q.yaw), n = Math.cos(q.yaw), mid = c.type.nose + c.type.base / 2; for (const u of [0.3, c.type.len / 2, c.type.len - 0.3]) for (const w of [-1.2, 1.2]) { const x = q.x + s * (mid - u) + n * w, z = q.z + n * (mid - u) - s * w; if (world.solid(x, z, ground(x, z) + 1.5)) hits.push(`${l.ref} ${Math.round(x)},${Math.round(z)}`); } } }
  expect([...new Set(hits)]).toEqual([]);
});
test('przez 13 minut autobusy stają na przystankach i w nikogo nie wjeżdżają', () => {
  const T = new CarTraffic(city.drives, ground, 14, city.buses), trams = new TramTraffic(city.lines, ground, 14), crash: string[] = [], served = new Map<Car, string[]>(), full: string[] = []; let most = 0, stuck = 0; const still = new Map<Car, number>();
  for (let i = 0; i < 7800; i++) {
    const before = buses(T); trams.update(0.1, 14, [], T.obstacles()); T.update(0.1, { ...calm, trams: trams.sweeps() }); most = Math.max(most, buses(T).length);
    for (const c of before) if (!T.cars.includes(c) && served.get(c)?.[0] === c.bus!.line.stops[0].n) full.push(`${c.bus!.line.ref} ${served.get(c)!.length}/${c.bus!.line.stops.length}`);
    for (const c of buses(T)) { const b = c.bus!; if (b.at && b.open > 0.95) { const l = served.get(c) ?? served.set(c, []).get(c)!; if (l.at(-1) !== b.at.n) l.push(b.at.n); expect(c.v).toBe(0); expect(Math.abs(c.s - b.at.s)).toBeLessThan(0.6); } const w = c.v < 0.1 && !b.at ? (still.get(c) ?? 0) + 0.1 : 0; still.set(c, w); stuck = Math.max(stuck, w); }
    if (i % 5) continue; const B = T.cars.map((c) => T.body(c)); T.cars.forEach((c, a) => { if (!c.bus) return; B.forEach((b, k) => { if (k !== a && gap(B[a], b) < 1.6) crash.push(`auto ${B[a][0].map(Math.round)}`); }); for (const t of trams.trams) if (gap(B[a], trams.body(t).map((p) => [p[0], p[1]])) < 1.9) crash.push(`tramwaj ${B[a][0].map(Math.round)}`); });
  }
  expect([...new Set(crash)].slice(0, 10)).toEqual([]); expect(most).toBeGreaterThan(3); expect(full.length).toBeGreaterThan(3); for (const f of full) { const [a, b] = f.split(' ')[1].split('/'); expect(a, f).toBe(b); } expect(stuck).toBeLessThan(110);
}, 60000);
test('wyłącznik samochodów zostawia autobusy, a nocą nie jeżdżą', () => {
  const T = new CarTraffic(city.drives, ground, 14, city.buses); T.on = false; expect(T.cars.length).toBeGreaterThan(0); expect(T.cars.every((c) => c.bus)).toBe(true);
  const N = new CarTraffic(city.drives, ground, 2.5, city.buses); expect(buses(N).length).toBe(0);
});
test('do autobusu da się wsiąść, przejechać przystanek i wysiąść na chodnik', () => {
  const T = new CarTraffic(city.drives, ground, 14, city.buses), stops = new BusStopper(T), trams = new TramTraffic(city.lines, ground, 14), ride = new TramRide(joinRides(trams, stops), world), man = { x: 0, y: 0, z: 0, yaw: 0, heading: 0, speed: 0 } as Parameters<TramRide['board']>[0];
  const go = (until: () => boolean) => { for (let i = 0; i < 6000 && !until(); i++) { T.update(0.1, calm); ride.update(0.1, { forward: 0, side: 0 } as Parameters<TramRide['update']>[1], man); } expect(until()).toBe(true); };
  go(() => stops.trams.some((b) => b.open > 0.9 && b.line.stops.length > b.next + 1)); const b = stops.trams.find((q) => q.open > 0.9 && q.line.stops.length > q.next + 1)!, from = b.at!.n, d = stops.door(b, 0); man.x = d.x; man.z = d.z; man.y = ground(d.x, d.z);
  expect(ride.near(man)).toBe(b); ride.board(man, ride.near(man)!); expect(ride.next()!.n).not.toBe(from); go(() => b.v > 5); expect(Math.hypot(man.x - d.x, man.z - d.z)).toBeGreaterThan(2); go(() => ride.canLeave() && b.at!.n !== from); ride.leave(man); expect(ride.active).toBe(false); expect(world.blocked(man.x, man.z, man.y)).toBe(false);
}, 30000);
test('zaparkowane auta nie stoją na trasie autobusu', () => {
  const cars = park(city, world, new WalkGraph(city, world)), lane = city.buses.flatMap((b) => unpack(b.p)); expect(cars.length).toBeGreaterThan(1200);
  const cell = new Map<string, [number, number][]>(); for (const q of lane) { const k = `${Math.floor(q[0] / 5)},${Math.floor(q[1] / 5)}`; (cell.get(k) ?? cell.set(k, []).get(k)!).push(q); }
  for (const c of cars) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), I = Math.floor(c.x / 5), J = Math.floor(c.z / 5); for (const [x, z] of [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => cell.get(`${I + i},${J + j}`) ?? []))) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz > 16) continue; const a = Math.max(0, Math.abs(dx * s + dz * k) - c.type.len / 2), w = Math.max(0, Math.abs(dx * k - dz * s) - c.type.width / 2); expect(Math.hypot(a, w)).toBeGreaterThan(1.45); } }
});
