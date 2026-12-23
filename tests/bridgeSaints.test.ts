import { readFileSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';
import { bridgeStatues } from '../src/landmarks/bridges.ts';
import { SAINTS, decodeSaints, saintPosts, saintSites } from '../src/landmarks/bridgeSaints.ts';
import { isOwnSculpture } from '../src/landmarks/bridgeSculptures.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { createDecks } from '../src/world/decks.ts';
import { Terrain } from '../src/world/terrain.ts';
import { city } from './helpers.ts';

const terrain = new Terrain(city.terrain), decks = createDecks(city, terrain), deck = decks.find((d) => d.name === 'Karlův most')!;
const file = readFileSync('public/props/saints.bin'), models = decodeSaints(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer), sites = saintSites(deck, city, models);

test('każde miejsce na moście ma własną rzeźbę i żadna się nie powtarza', () => {
  const free = bridgeStatues(deck, city).filter((s) => !isOwnSculpture(s.name)); expect(free.length).toBe(28);
  expect(sites.length).toBe(free.length); expect(new Set(sites.map((s) => s.key)).size).toBe(free.length); expect(Object.keys(SAINTS).length).toBe(free.length);
});
test('rzeźby stoją na moście, twarzą do jezdni', () => {
  for (const s of sites) { const o = deck.at(deck.along(s.x, s.z)), a = Math.hypot(s.x - o.p[0], s.z - o.p[1]), b = Math.hypot(s.x + Math.sin(s.yaw) - o.p[0], s.z + Math.cos(s.yaw) - o.p[1]); expect(deck.contains(s.x, s.z), s.key).toBe(true); expect(b, s.key).toBeLessThan(a - 0.9); }
});
test('siatki są pełne, zwrócone na zewnątrz i mieszczą się w limicie', () => {
  expect(statSync('public/props/saints.bin').size).toBeLessThan(4e6); let all = 0;
  for (const [key, m] of Object.entries(models)) {
    for (const kind of ['stone', 'far', 'base'] as const) {
      const g = m[kind]!, p = g.getAttribute('position'), i = g.index!, q = (k: number) => [p.getX(i.getX(k)), p.getY(i.getX(k)), p.getZ(i.getX(k))]; let vol = 0;
      for (let k = 0; k < i.count; k += 3) { const [a, b, c] = [q(k), q(k + 1), q(k + 2)]; vol += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
      expect(vol, `${key} ${kind}`).toBeGreaterThan(0); if (kind === 'stone') all += i.count / 3;
    }
    m.stone!.computeBoundingBox(); const b = m.stone!.boundingBox!; expect(b.max.y, key).toBeGreaterThan(4); expect(b.max.y, key).toBeLessThan(7); expect(m.far!.index!.count).toBeLessThan(m.stone!.index!.count / 4);
  }
  expect(all).toBeLessThan(420000);
});
test('przez cały most da się przejść środkiem i nie wchodzi się w cokoły', () => {
  const w = new CollisionWorld(city, terrain, createDecks(city, terrain)); for (const p of saintPosts(sites)) w.addPost(p.x, p.z, p.r, p.y);
  for (let u = 20; u < deck.length - 20; u += 1) { const m = deck.at(u).p, y = deck.height(u), q = w.move([m[0], m[1]], [m[0] + 0.01, m[1]], y, 0.3); expect(Math.hypot(q[0] - m[0], q[1] - m[1]), `${u}`).toBeLessThan(0.05); }
  for (const s of sites) { const o = deck.at(deck.along(s.x, s.z)); let p: [number, number] = [o.p[0], o.p[1]]; for (let i = 0; i < 80; i++) { const q = w.move(p, [p[0] - Math.sin(s.yaw) * 0.1, p[1] - Math.cos(s.yaw) * 0.1], s.y, 0.3); p = [q[0], q[1]]; } expect((p[0] - s.x) * Math.sin(s.yaw) + (p[1] - s.z) * Math.cos(s.yaw), s.key).toBeGreaterThan(s.d - 0.1); }
});
