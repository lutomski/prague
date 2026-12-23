import { beforeAll, expect, test } from 'vitest';
import * as THREE from 'three';
import { bridgeSpans, createBridges } from '../src/landmarks/bridges.ts';
import { HULL, Line, Voyage } from '../src/life/cruise.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { createDecks } from '../src/world/decks.ts';
import { Terrain } from '../src/world/terrain.ts';
import type { Materials } from '../src/world/materials.ts';
import { city } from './helpers.ts';

let world: CollisionWorld, line: Line;
beforeAll(() => { const t = new Terrain(city.terrain); world = new CollisionWorld(city, t, createDecks(city, t)); line = new Line(world); });
const still = { forward: 0, side: 0, fast: false };

test('kadłub na całej trasie jest w wodzie, a pod mostami mieści się w świetle przęsła', () => {
  const bad: string[] = [], decks = world.decks.filter((d) => d.length > 60).map((d) => ({ d, spans: bridgeSpans(d, city) }));
  let under = 0;
  for (let t = 0; t < line.cycle; t += 0.5) {
    const b = line.at(t);
    for (const lz of [-HULL.half, -3, 0, 3, HULL.half]) for (const lx of [-HULL.beam, HULL.beam]) {
      const x = b.x + lx * Math.cos(b.yaw) + lz * Math.sin(b.yaw), z = b.z - lx * Math.sin(b.yaw) + lz * Math.cos(b.yaw);
      if (!world.inRiver(x, z)) bad.push(`brzeg ${x.toFixed(0)},${z.toFixed(0)}`);
      for (const { d, spans } of decks) {
        const s = d.along(x, z), o = d.at(s), off = Math.abs((x - o.p[0]) * -o.d[1] + (z - o.p[1]) * o.d[0]);
        if (s <= 0 || s >= d.length || off > 17) continue;
        const sp = spans.find(([a, e]) => s > a + 0.8 && s < e - 0.8); under++;
        if (!sp) { bad.push(`filar ${d.name} ${x.toFixed(0)},${z.toFixed(0)}`); continue; }
        const k = (2 * (s - sp[0])) / (sp[1] - sp[0]) - 1, crown = Math.min(d.height((sp[0] + sp[1]) / 2), d.height(sp[0]), d.height(sp[1])) - 1.15;
        if (0.4 + (crown - 0.4) * Math.sqrt(1 - k * k) < HULL.top + 0.4) bad.push(`strop ${d.name} ${x.toFixed(0)},${z.toFixed(0)}`);
      }
    }
  }
  expect([...new Set(bad)]).toEqual([]); expect(under).toBeGreaterThan(50);
});

test('statek nie przecina żadnej narysowanej ściany mostu', () => {
  const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), g = createBridges(city, world.decks, { stone: m, cobble: m } as unknown as Materials), ray = new THREE.Raycaster(), hits = new Set<string>();
  g.updateMatrixWorld(true);
  for (let s = 0; s < line.length; s += 1.5) {
    const a = line.point(s), b = line.point(s + 2); if (!world.decks.some((d) => d.length > 60 && Math.hypot(d.at(d.along(...a)).p[0] - a[0], d.at(d.along(...a)).p[1] - a[1]) < 22)) continue;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
    for (const w of [-HULL.beam - 0.2, 0, HULL.beam + 0.2]) for (const y of [0.3, 1.6, HULL.top]) {
      ray.set(new THREE.Vector3(a[0] - dz * w, y, a[1] + dx * w), new THREE.Vector3(dx, 0, dz)); ray.far = 1.6;
      if (ray.intersectObject(g, true).length) hits.add(`${a[0].toFixed(0)},${a[1].toFixed(0)} y${y}`);
    }
  }
  expect([...hits]).toEqual([]);
});

test('statek płynie bez szarpnięć, a na każdym przystanku stoi przy pomoście', () => {
  let p = line.at(0), stops = new Set<string>();
  for (let t = 0.1; t < line.cycle * 1.1; t += 0.1) {
    const q = line.at(t), d = Math.hypot(q.x - p.x, q.z - p.z), turn = Math.abs(Math.atan2(Math.sin(q.yaw - p.yaw), Math.cos(q.yaw - p.yaw)));
    expect(d).toBeLessThan(0.55); expect(turn).toBeLessThan(0.03);
    if (q.stop) { stops.add(q.stop.name); expect(d).toBeLessThan(0.1); expect(Math.hypot(q.x - q.stop.edge[0], q.z - q.stop.edge[1])).toBeLessThan(6); }
    p = q;
  }
  expect(stops.size).toBe(line.stops.length); expect(line.stops.length).toBeGreaterThanOrEqual(4);
});

test('statki na linii nigdy się do siebie nie zbliżają', () => {
  let min = Infinity;
  for (let t = 0; t < line.cycle; t += 1) { const b = line.boats(t); for (let i = 0; i < b.length; i++) for (let j = 0; j < i; j++) min = Math.min(min, Math.hypot(b[i].x - b[j].x, b[i].z - b[j].z)); }
  expect(min).toBeGreaterThan(22);
});

test('do każdego przystanku da się podejść i jest gdzie stanąć', () => {
  for (const s of line.stops) { expect(world.blocked(s.land[0], s.land[1], s.landY)).toBe(false); expect(Math.hypot(s.land[0] - s.edge[0], s.land[1] - s.edge[1])).toBeLessThan(6); }
});

test('wsiadam, płynę do kolejnego przystanku i wysiadam bez żadnego przeskoku', () => {
  const v = new Voyage(line), s = line.stops[0], p = { x: s.land[0], y: s.landY, z: s.land[1], yaw: 0, heading: 0, speed: 0, travelled: 0 };
  let t = 0; while (!v.canBoard(p, t)) t += 0.1;
  const wait = v.wait(p, t - 0.2); expect(wait?.stop.name).toBe(s.name);
  v.board(p, t); let left = false, last = { ...p }, went = 0;
  for (let i = 0; i < 9000 && !(left && !v.active); i++) {
    t += 0.1; v.update(0.1, t, still, p);
    const step = Math.hypot(p.x - last.x, p.z - last.z); expect(step).toBeLessThan(0.65); expect(Math.abs(p.y - last.y)).toBeLessThan(0.3); went += step; last = { ...p };
    const at = v.canLeave(t); if (at && at.name !== s.name && !left) { left = true; v.leave(t); }
  }
  expect(left).toBe(true); expect(v.active).toBe(false); expect(went).toBeGreaterThan(150);
  expect(world.blocked(p.x, p.z, p.y)).toBe(false); expect(Math.hypot(p.x - s.land[0], p.z - s.land[1])).toBeGreaterThan(80);
});

test('na pokładzie można chodzić, ale nie da się wypaść za burtę', () => {
  const v = new Voyage(line), s = line.stops[0], p = { x: s.land[0], y: s.landY, z: s.land[1], yaw: 0, heading: 0, speed: 0, travelled: 0 };
  let t = 0; while (!v.canBoard(p, t)) t += 0.1; v.board(p, t);
  for (let i = 0; i < 1500; i++) { t += 0.1; p.yaw = i * 0.013; v.update(0.1, t, { forward: 1, side: i % 90 < 45 ? 1 : -1, fast: true }, p); }
  const b = v.boat(t)!, dx = p.x - b.x, dz = p.z - b.z, lx = dx * Math.cos(b.yaw) - dz * Math.sin(b.yaw), lz = dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw);
  expect(Math.abs(lx)).toBeLessThan(HULL.beam - 0.5); expect(Math.abs(lz)).toBeLessThan(HULL.half - 1);
});
