import { expect, test } from 'vitest';
import { city } from './helpers.ts';
import { createDecks } from '../src/world/decks.ts';
import { Terrain } from '../src/world/terrain.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { dayAt } from '../src/world/daytime.ts';
import { COLUMN } from '../src/landmarks/marianColumn.ts';
import { MERIDIAN, crossSpots, lennonPath } from '../src/landmarks/traces.ts';
import { STORIES } from '../src/story/stories.ts';
const terrain = new Terrain(city.terrain), world = new CollisionWorld(city, terrain, createDecks(city, terrain));
test('jest 28 krzyży: cztery rzędy po sześć i cztery z przodu, wszystkie na wolnym bruku przy ratuszu', () => {
  const c = crossSpots(); expect(c).toHaveLength(28);
  for (const p of c) { expect(world.blocked(p[0], p[1], terrain.heightAt(...p))).toBe(false); expect(Math.hypot(p[0] - 698, p[1] + 44)).toBeLessThan(6); }
  c.forEach((p, i) => c.slice(i + 1).forEach((q) => expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeGreaterThan(0.9)));
});
test('o 13:00 cień kolumny pada wzdłuż linii południka', () => {
  const s = dayAt(13).sun, len = COLUMN.top / Math.tan(Math.asin(s[1])), tip = [COLUMN.x - (s[0] / Math.hypot(s[0], s[2])) * len, COLUMN.z - (s[2] / Math.hypot(s[0], s[2])) * len];
  expect(Math.abs(tip[0] - MERIDIAN.x)).toBeLessThan(0.2); expect(tip[1]).toBeLessThan(MERIDIAN.z0); expect(tip[1]).toBeGreaterThan(MERIDIAN.z1); expect(MERIDIAN.z0 - MERIDIAN.z1).toBeCloseTo(10);
});
test('Ściana Lennona biegnie wzdłuż muru z mapy, a malunek patrzy na plac', () => {
  const { l, h } = lennonPath(city); expect(h).toBe(3); let L = 0; for (let i = 1; i < l.length; i++) L += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); expect(L).toBeGreaterThan(34); expect(L).toBeLessThan(38);
  const s = STORIES.find((q) => q.id === 'lennon')!; expect(s.at[1]).toBeGreaterThan(l[2][1] + 5);
});
test('historie stojące blisko siebie zapraszają każda u siebie', () => { for (const s of STORIES) { const near = [...STORIES].sort((a, b) => Math.hypot(a.at[0] - s.at[0], a.at[1] - s.at[1]) - Math.hypot(b.at[0] - s.at[0], b.at[1] - s.at[1])); expect(near[0].id).toBe(s.id); expect(Math.hypot(near[1].at[0] - s.at[0], near[1].at[1] - s.at[1]), s.id).toBeGreaterThan(6); } });
