import { beforeAll, expect, test } from 'vitest';
import { CarTraffic, busy } from '../src/life/cars.ts';
import type { Car, Step } from '../src/life/cars.ts';
import { TramTraffic } from '../src/life/tramline.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { createDecks } from '../src/world/decks.ts';
import { seen } from '../src/world/parts.ts';
import { Terrain } from '../src/world/terrain.ts';
import { city } from './helpers.ts';

let world: CollisionWorld, ground: (x: number, z: number) => number;
beforeAll(() => { const t = new Terrain(city.terrain); world = new CollisionWorld(city, t, createDecks(city, t)); ground = (x, z) => world.groundAt(x, z, 1e9); });
const calm: Step = { hour: 14, walkers: [], trams: [], eye: null };
const gap = (a: [number, number][], b: [number, number][]) => { let d = 1e9; for (const p of a) for (const q of b) d = Math.min(d, Math.hypot(p[0] - q[0], p[1] - q[1])); return d; };

test('przez 12 minut auta nie wjeżdżają w siebie ani w tramwaje i nikt nie utyka', () => {
  const cars = new CarTraffic(city.drives, ground, 14), trams = new TramTraffic(city.lines, ground, 14), crash: string[] = [], still = new Map<Car, number>(); let longest = 0, done = 0, moving = 0, all = 0;
  for (let i = 0; i < 7200; i++) {
    const before = new Set(cars.cars); trams.update(0.1, 14, [], cars.obstacles()); cars.update(0.1, { ...calm, trams: trams.sweeps() }); for (const c of before) if (!cars.cars.includes(c)) { done++; still.delete(c); }
    for (const c of cars.cars) { all++; if (c.v > 0.3) moving++; const w = c.v < 0.1 ? (still.get(c) ?? 0) + 0.1 : 0; still.set(c, w); longest = Math.max(longest, w); }
    if (i % 5) continue; const B = cars.cars.map((c) => cars.body(c));
    for (let a = 0; a < B.length; a++) { for (let b = a + 1; b < B.length; b++) if (gap(B[a], B[b]) < 1.5) crash.push(`${i} auta ${B[a][0].map(Math.round)}`); for (const t of trams.trams) if (gap(B[a], trams.body(t).map((p) => [p[0], p[1]])) < 1.7) crash.push(`${i} tramwaj ${B[a][0].map(Math.round)}`); }
  }
  expect({ crash: crash.length, gdzie: [...new Set(crash.map((c) => c.replace(/^\d+ /, '')))].slice(0, 12) }).toEqual({ crash: 0, gdzie: [] });
  expect(longest).toBeLessThan(110); expect(done).toBeGreaterThan(40); expect(moving / all).toBeGreaterThan(0.55); expect(cars.cars.length).toBeGreaterThan(20);
}, 60000);
test('auto zatrzymuje się przed pieszym i rusza, gdy droga jest wolna', () => {
  const cars = new CarTraffic(city.drives, ground, 14), c = cars.cars.find((q) => q.v > 4 && q.path.len - q.s > 120)!, at = c.s + 30, man = { x: c.path.x(at), z: c.path.z(at) };
  for (let i = 0; i < 200; i++) cars.update(0.1, { ...calm, walkers: [man] });
  expect(c.v).toBeLessThan(0.05); expect(at - c.s).toBeGreaterThan(1); const s = c.s; for (let i = 0; i < 200; i++) cars.update(0.1, calm); expect(c.s).toBeGreaterThan(s + 15);
});
test('ruch można wyłączyć, a nocą jest mniejszy', () => {
  expect(busy(3)).toBeLessThan(busy(14) * 0.4); const cars = new CarTraffic(city.drives, ground, 14); cars.on = false; expect(cars.cars.length).toBe(0); for (let i = 0; i < 100; i++) cars.update(0.1, calm); expect(cars.cars.length).toBe(0); cars.on = true; expect(cars.cars.length).toBeGreaterThan(15);
});
test('żadne auto nie pojawia się ani nie znika na oczach', () => {
  for (const [x, z] of [[-60, -330], [440, -420], [-470, -150]]) {
    const cars = new CarTraffic(city.drives, ground, 14), eye = { x, z, dx: 0, dz: -1, cos: Math.cos(1) }; let old = new Set(cars.cars), pops = 0;
    for (let i = 0; i < 2400; i++) { cars.update(0.1, { ...calm, eye }); const now = new Set(cars.cars), near = (c: Car) => { const [p] = cars.body(c); return Math.hypot(p[0] - x, p[1] - z) < 130 && seen(eye, p[0], p[1], 5); }; for (const c of now) if (!old.has(c) && near(c)) pops++; for (const c of old) if (!now.has(c) && near(c)) pops++; old = now; }
    expect(pops).toBe(0);
  }
});
