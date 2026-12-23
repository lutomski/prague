import { beforeAll, expect, test } from 'vitest';
import { city } from './helpers.ts';
import { Terrain } from '../src/world/terrain.ts';
import { createDecks } from '../src/world/decks.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { TramRide, TramTraffic, onDuty } from '../src/life/tramline.ts';
import type { TramCar } from '../src/life/tramline.ts';

let world: CollisionWorld, ground: (x: number, z: number) => number;
beforeAll(() => { const t = new Terrain(city.terrain); world = new CollisionWorld(city, t, createDecks(city, t)); ground = (x, z) => world.groundAt(x, z, 1e9); });
const nobody = { x: 9999, z: 9999 };

test('w dzień jeżdżą linie dzienne, w nocy nocne', () => {
  for (const r of ['2', '12', '15', '17', '18', '20', '22', '23']) { expect(onDuty(r, 12)).toBe(true); expect(onDuty(r, 2.5)).toBe(false); }
  for (const r of ['93', '97']) { expect(onDuty(r, 12)).toBe(false); expect(onDuty(r, 2.5)).toBe(true); }
});
test('przez 25 minut nikt na nikogo nie najeżdża, nikt nie utyka, a każdy staje na każdym przystanku', () => {
  const t = new TramTraffic(city.lines, ground, 12), served = new Map<TramCar, Set<string>>(), stuck = new Map<TramCar, number>(); let done = 0, most = 0; const seen = new Set<TramCar>();
  for (let i = 0; i < 15000; i++) {
    t.update(0.1, 12, [nobody]); most = Math.max(most, t.trams.length);
    for (const q of t.trams) { seen.add(q); if (q.open > 0.9 && q.at) (served.get(q) ?? served.set(q, new Set()).get(q)!).add(`${q.at.n}${q.at.s}`); stuck.set(q, q.v < 0.05 ? (stuck.get(q) ?? 0) + 0.1 : 0); expect(stuck.get(q)!, `${q.line.ref} ${q.s}`).toBeLessThan(150); }
    if (i % 5 === 0) for (let a = 0; a < t.trams.length; a++) for (let b = 0; b < a; b++) { const A = t.body(t.trams[a]), B = t.body(t.trams[b]); let d = 99; for (const p of A) for (const q of B) d = Math.min(d, Math.hypot(p[0] - q[0], p[1] - q[1])); if (d < 1.9) throw new Error(`${t.trams[a].line.ref}@${t.trams[a].s.toFixed()} i ${t.trams[b].line.ref}@${t.trams[b].s.toFixed()}: ${d.toFixed(2)} m, krok ${i}`); }
  }
  for (const q of seen) if (!t.trams.includes(q)) { done++; if (q.born) expect(served.get(q)?.size, q.line.ref).toBe(q.line.stops.length); }
  expect(done).toBeGreaterThan(20); expect(most).toBeLessThan(24); expect(most).toBeGreaterThan(6);
});
test('tramwaj zatrzymuje się przed człowiekiem na torach i dzwoni', () => {
  const t = new TramTraffic(city.lines, ground, 12); let rang = 0; t.ring = () => { rang++; }; const q = t.trams.find((c) => c.v > 4 && c.s + 60 < c.line.stops[0].s) ?? t.trams.find((c) => c.v > 4)!, [x, z] = t.point(q, -40); for (let i = 0; i < 200; i++) t.update(0.1, 12, [{ x, z }]);
  expect(rang).toBeGreaterThan(0); expect(Math.min(...t.body(q).map((p) => Math.hypot(p[0] - x, p[1] - z)))).toBeGreaterThan(1.2);
});
test('gracz wsiada na przystanku, jedzie i wysiada na następnym, na wolnym miejscu', () => {
  const t = new TramTraffic(city.lines, ground, 12), ride = new TramRide(t, world), p = { x: 0, y: 0, z: 0, yaw: 1, heading: 1, speed: 0 }, still = { forward: 0, side: 0, fast: false }; let q: TramCar | undefined;
  for (let i = 0; i < 9000 && !q; i++) { t.update(0.1, 12, [nobody]); q = t.trams.find((c) => c.open > 0.95 && c.at && c.line.stops.indexOf(c.at) < c.line.stops.length - 1); }
  const first = q!.at!, d = t.door(q!, 1); p.x = d.x; p.z = d.z; p.y = ground(d.x, d.z); expect(ride.near(p)).toBe(q); ride.board(p, q!); expect(ride.active).toBe(true); expect(ride.canLeave()).toBe(true);
  let far = 0; for (let i = 0; i < 6000 && ride.active; i++) { t.update(0.1, 12, [p]); ride.update(0.1, still, p); far = Math.max(far, Math.hypot(p.x - d.x, p.z - d.z)); if (q!.at && q!.at !== first && q!.open > 0.95) { ride.leave(p); break; } }
  expect(ride.active).toBe(false); expect(far).toBeGreaterThan(150); expect(world.blocked(p.x, p.z, p.y)).toBe(false); expect(Math.abs(p.y - world.groundAt(p.x, p.z, p.y))).toBeLessThan(0.3);
});
