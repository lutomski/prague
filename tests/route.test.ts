import { expect, test } from 'vitest';
import { city } from './helpers.ts';
import { Terrain } from '../src/world/terrain.ts';
import { createDecks } from '../src/world/decks.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { WalkGraph } from '../src/life/walkGraph.ts';
import { AutoWalk } from '../src/player/autoWalk.ts';
import { Player } from '../src/player/controller.ts';
import { ROUTE, Route } from '../src/story/route.ts';
import { STORIES } from '../src/story/stories.ts';
const terrain = new Terrain(city.terrain), world = new CollisionWorld(city, terrain, createDecks(city, terrain)), graph = new WalkGraph(city, world);
const walk = (p: Player, a: AutoWalk, limit: number) => { let t = 0; for (; t < limit && a.active; t += 0.05) p.update(0.05, a.steer(p, 0.05)); return t; };
test('trasa prowadzi od Rynku pod Ścianę Lennona przez osiem historii, do których da się dojść', () => {
  expect(ROUTE.stops.map((s) => s.id)).toEqual(['týn', 'południk', 'krzyże', 'skrzydło', 'orloj', 'wieża-mostowa', 'wieże-malostrańskie', 'lennon']);
  expect(ROUTE.stops.every((s) => STORIES.includes(s) && !s.menuOnly)).toBe(true);
});
for (const mode of ['walk', 'bike'] as const) test(`spacer dochodzi po kolei do każdego przystanku i sam staje (${mode})`, () => {
  const p = new Player(world, 745, -40), a = new AutoWalk(graph); if (mode === 'bike') p.mount(); let sum = 0;
  for (const s of ROUTE.stops) { a.to(p, s.at); sum += walk(p, a, 900); expect(a.arrived, s.id).toBe(true); expect(a.lost).toBe(false); expect(Math.hypot(p.x - s.at[0], p.z - s.at[1]), s.id).toBeLessThan(mode === 'bike' ? 6 : 3); }
  expect(sum / 60).toBeGreaterThan(3); expect(sum / 60).toBeLessThan(30);
}, 60000);
test('zwykły spacer po trasie nie kończy się na przystanku', () => { const p = new Player(world, 745, -40), a = new AutoWalk(graph); a.to(p, ROUTE.stops[0].at); walk(p, a, 300); a.start(p); walk(p, a, 120); expect(a.active).toBe(true); expect(a.arrived).toBe(false); });
test('przerwana trasa wraca do tego samego przystanku, a po obejrzeniu idzie do następnego', () => {
  const r = new Route(ROUTE.stops); expect(r.goal).toBe(null); r.begin(); expect(r.goal!.id).toBe('týn'); expect(r.goal!.id).toBe('týn');
  expect(r.arrive()!.id).toBe('týn'); expect(r.goal!.id).toBe('południk'); expect(r.active).toBe(true); r.end(); expect(r.active).toBe(false); expect(r.goal).toBe(null);
});
test('ostatni przystanek kończy trasę', () => { const r = new Route(ROUTE.stops); r.begin(); for (const s of ROUTE.stops) { expect(r.active).toBe(true); expect(r.arrive()).toBe(s); } expect(r.active).toBe(false); expect(r.goal).toBe(null); });
