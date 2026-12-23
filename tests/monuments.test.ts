import { existsSync, readFileSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';
import { decodeSaints } from '../src/landmarks/bridgeSaints.ts';
import { CHARLES, HUS, MONUMENTS, monumentPosts } from '../src/landmarks/monuments.ts';
import type { Monument } from '../src/landmarks/monuments.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { createDecks } from '../src/world/decks.ts';
import { Terrain } from '../src/world/terrain.ts';
import { city } from './helpers.ts';

const terrain = new Terrain(city.terrain);
test('pomniki mają wszystkie części i wymiary bliskie prawdziwym', () => {
  const f = readFileSync('public/props/monuments.bin'), m = decodeSaints<Monument>(f.buffer.slice(f.byteOffset, f.byteOffset + f.length) as ArrayBuffer); expect(f.length).toBeLessThan(1.6e6); expect(Object.keys(m).sort()).toEqual([...MONUMENTS].sort());
  const size = (k: Monument) => { const g = m[k].stone!; g.computeBoundingBox(); return g.boundingBox!; };
  expect(size('hus').max.x - size('hus').min.x).toBeGreaterThan(8); expect(size('hus').max.y).toBeGreaterThan(6); expect(size('karel').max.y).toBeGreaterThan(9); expect(size('karel').max.y).toBeLessThan(10.5);
});
test('stary powielany skan zniknął z gry', () => { expect(existsSync('public/props/gothic_statue.glb')).toBe(false); expect(statSync('public/props/monuments.bin').size).toBeGreaterThan(1e5); });
test('pomniki stoją na placach zgodnie z mapą i nie wchodzą w domy', () => {
  const p = city.points.find((q) => q.k === 'statue' && q.n === 'Karel IV.')!; expect(Math.hypot(p.x - CHARLES.x, p.z - CHARLES.z)).toBeLessThan(1);
  const w = new CollisionWorld(city, terrain, createDecks(city, terrain)); for (const q of monumentPosts()) for (let a = 0; a < 6.28; a += 0.5) { const x = q.x + Math.cos(a) * q.r, z = q.z + Math.sin(a) * q.r; expect(w.solid(x, z, w.groundAt(x, z, -1e9) + 1), `${x},${z}`).toBeFalsy(); }
});
test('Husa i Karola można obejść dookoła', () => {
  const w = new CollisionWorld(city, terrain, createDecks(city, terrain)); for (const q of monumentPosts()) w.addPost(q.x, q.z, q.r);
  for (const [c, R] of [[HUS, 9], [CHARLES, 4.4]] as const) for (let a = 0; a < 6.28; a += 0.3) { const x = c.x + Math.cos(a) * R, z = c.z + Math.sin(a) * R; expect(w.blocked(x, z, w.groundAt(x, z, -1e9)), `${x.toFixed(1)},${z.toFixed(1)}`).toBeFalsy(); }
});
