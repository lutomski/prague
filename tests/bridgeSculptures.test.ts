import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { bridgeStatues } from '../src/landmarks/bridges.ts';
import { PARTS, footprint, isOwnSculpture, sculptureSites } from '../src/landmarks/bridgeSculptures.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { createDecks } from '../src/world/decks.ts';
import { Terrain } from '../src/world/terrain.ts';
import { city } from './helpers.ts';

const terrain = new Terrain(city.terrain), deck = createDecks(city, terrain).find((d) => d.name === 'Karlův most')!;
const sites = sculptureSites(deck, city, (x, z) => terrain.heightAt(x, z));

test('Nepomucen i Kalwaria stoją na moście twarzą do jezdni', () => {
  for (const s of [sites.nepomuk, sites.calvary]) {
    expect(deck.contains(s.x, s.z)).toBe(true); expect(s.y).toBeCloseTo(deck.height(deck.along(s.x, s.z)), 1);
    const o = deck.at(deck.along(s.x, s.z)), a = Math.hypot(s.x - o.p[0], s.z - o.p[1]), b = Math.hypot(s.x + Math.sin(s.yaw) - o.p[0], s.z + Math.cos(s.yaw) - o.p[1]); expect(b).toBeLessThan(a - 0.9);
  }
});
test('ich miejsc nie zajmuje już powielona figura', () => {
  const own = bridgeStatues(deck, city).filter((s) => isOwnSculpture(s.name)); expect(own.map((s) => s.name).sort()).toEqual(['svatý Jan Nepomucký', 'svatý Kříž s Kalvárií']);
});
test('Bruncvík stoi poza balustradą, na słupie od gruntu, z głową poniżej poręczy', () => {
  const b = sites.bruncvik, s = deck.along(b.x, b.z), top = deck.height(s);
  expect(deck.contains(b.x, b.z)).toBe(false); expect(b.ground).toBeCloseTo(terrain.heightAt(b.x, b.z), 1); expect(b.y - b.ground).toBeGreaterThan(3); expect(b.y + 2.4).toBeLessThan(top + 1);
});
test('plik z rzeźbami ma wszystkie części i mieści się w limicie', () => {
  const f = readFileSync('public/props/statues.glb'), j = JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12)).toString()); expect(f.length).toBeLessThan(2.5e6);
  expect(j.nodes.map((n: { name: string }) => n.name).sort()).toEqual([...PARTS].sort());
  expect(j.meshes.reduce((q: number, m: { primitives: { indices: number }[] }) => q + j.accessors[m.primitives[0].indices].count / 3, 0)).toBeLessThan(125000);
});
test('ściany rzeźb są zwrócone na zewnątrz', () => {
  const f = readFileSync('public/props/statues.glb'), n = f.readUInt32LE(12), j = JSON.parse(f.subarray(20, 20 + n).toString()), bin = f.subarray(28 + n);
  for (const o of j.nodes) if (!/gold/.test(o.name) || /relief/.test(o.name)) {
    const p = j.meshes[o.mesh].primitives[0], view = (i: number) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView]; return { a, at: (v.byteOffset ?? 0) + (a.byteOffset ?? 0), v }; };
    const I = view(p.indices), V = view(p.attributes.POSITION), w = I.a.componentType === 5125 ? 4 : 2, idx = (k: number) => (w === 4 ? bin.readUInt32LE(I.at + k * 4) : bin.readUInt16LE(I.at + k * 2)), q = (k: number) => [0, 4, 8].map((d) => bin.readFloatLE(V.at + k * (V.v.byteStride ?? 12) + d));
    // Objętość ze znakiem jest dodatnia tylko przy ścianach skierowanych na zewnątrz.
    let vol = 0; for (let k = 0; k < I.a.count; k += 3) { const [a, b, c] = [q(idx(k)), q(idx(k + 1)), q(idx(k + 2))]; vol += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); } expect(vol, o.name).toBeGreaterThan(0);
  }
});
test('w cokoły się nie wchodzi, a środkiem mostu przechodzi się swobodnie', () => {
  const w = new CollisionWorld(city, terrain, createDecks(city, terrain)); for (const p of footprint(sites)) w.addPost(p.x, p.z, p.r, p.y);
  for (const k of ['nepomuk', 'calvary'] as const) {
    const s = sites[k], o = deck.at(deck.along(s.x, s.z)), mid: [number, number] = [o.p[0], o.p[1]]; let p = mid, y = s.y;
    for (let i = 0; i < 80; i++) { const q = w.move(p, [p[0] - Math.sin(s.yaw) * 0.1, p[1] - Math.cos(s.yaw) * 0.1], y, 0.3); p = [q[0], q[1]]; }
    expect((p[0] - s.x) * Math.sin(s.yaw) + (p[1] - s.z) * Math.cos(s.yaw), k).toBeGreaterThan(0.75);
    for (let u = -5; u <= 5; u += 0.5) { const m = deck.at(deck.along(...mid) + u).p, q = w.move([m[0], m[1]], [m[0] + 0.01, m[1]], y, 0.3); expect(Math.hypot(q[0] - m[0], q[1] - m[1])).toBeLessThan(0.05); }
  }
});
