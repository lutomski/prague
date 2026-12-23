import { expect, test } from 'vitest';
import { city } from './helpers.ts';
import { createDecks } from '../src/world/decks.ts';
import { Terrain } from '../src/world/terrain.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { WalkGraph } from '../src/life/walkGraph.ts';
import { Gaze, Guide, whereIs } from '../src/story/guide.ts';
import { STORIES } from '../src/story/stories.ts';

const terrain = new Terrain(city.terrain), world = new CollisionWorld(city, terrain, createDecks(city, terrain)), graph = new WalkGraph(city, world), S = STORIES[0];
const stand = (x: number, z: number, more = {}) => ({ x, z, speed: 0, bike: false, aboard: false, ...more }), run = (g: Guide, s: number, h: ReturnType<typeof stand>) => { for (let t = 0; t < s; t += 0.1) g.update(0.1, h); };

test('każda historia ma krótki tekst, źródło i miejsce, do którego da się dojść z Rynku', () => {
  for (const s of STORIES) {
    expect(s.text.length, s.id).toBeLessThanOrEqual(230); expect(s.sources.length, s.id).toBeGreaterThan(0); for (const [, u] of s.sources) expect(u).toMatch(/^https:\/\//);
    const y = world.groundAt(s.at[0], s.at[1], 1e9), q = world.freeSpot(s.at[0], s.at[1], y, 0.4); expect(Math.hypot(q[0] - s.at[0], q[1] - s.at[1]), s.id).toBeLessThan(2);
    expect(graph.route([738, -36], s.at, world.groundAt(738, -36, -1e9)).length, s.id).toBeGreaterThan(0);
  }
});
test('z miejsca historii widać to, co ona opisuje', () => {
  for (const s of STORIES) {
    const eye = world.groundAt(s.at[0], s.at[1], 1e9) + 1.68, goal = terrain.heightAt(...s.look) + s.up, d = Math.hypot(s.look[0] - s.at[0], s.look[1] - s.at[1]);
    for (let k = 1; k < d - 9; k += 0.5) { const f = k / d; expect(world.solid(s.at[0] + (s.look[0] - s.at[0]) * f, s.at[1] + (s.look[1] - s.at[1]) * f, eye + (goal - eye) * f), `${s.id} po ${k} m`).toBe(false); }
  }
});
test('zaproszenie pojawia się po wejściu, gaśnie i wraca dopiero na postoju', () => {
  const g = new Guide(STORIES), [x, z] = S.at; run(g, 1, stand(x + 60, z)); expect(g.offer).toBe(null);
  run(g, 1, stand(x, z, { speed: 1.4 })); expect(g.offer?.id).toBe(S.id); run(g, 9, stand(x, z, { speed: 1.4 })); expect(g.offer).toBe(null); expect(g.near?.id).toBe(S.id); run(g, 2.5, stand(x, z)); expect(g.offer?.id).toBe(S.id);
});
test('znana historia nie zaczepia w ruchu, rower zaprasza dopiero po zatrzymaniu, a w tramwaju jest cisza', () => {
  const [x, z] = S.at, g = new Guide(STORIES, new Set([S.id])); run(g, 1, stand(x, z, { speed: 1.4 })); expect(g.offer).toBe(null); run(g, 2.5, stand(x, z)); expect(g.offer?.id).toBe(S.id);
  const b = new Guide(STORIES); run(b, 1, stand(x, z, { bike: true, speed: 4 })); expect(b.offer).toBe(null); run(b, 1, stand(x, z, { bike: true })); expect(b.offer?.id).toBe(S.id);
  const t = new Guide(STORIES); run(t, 3, stand(x, z, { aboard: true })); expect(t.offer).toBe(null); expect(t.toggle()).toBe(null);
});
test('karta otwiera się tylko na prośbę, zostaje w pobliżu i znika po odejściu', () => {
  const [x, z] = S.at, g = new Guide(STORIES); run(g, 5, stand(x, z)); expect(g.card).toBe(null); expect(g.toggle()?.id).toBe(S.id); expect(g.card?.id).toBe(S.id); expect(g.offer).toBe(null); expect(g.known.has(S.id)).toBe(true);
  run(g, 30, stand(x + S.r + 10, z)); expect(g.card?.id).toBe(S.id); run(g, 0.2, stand(x + S.r + 16, z)); expect(g.card).toBe(null);
  run(g, 1, stand(x, z)); g.toggle(); g.toggle(); expect(g.card).toBe(null); g.toggle(); g.update(0.1, stand(x, z, { aboard: true })); expect(g.card).toBe(null);
});
test('kierunek mówi, gdzie patrzeć', () => {
  const p = { x: 0, z: 0, y: 0, yaw: 0, pitch: 0 }; expect(whereIs(p, [0, -30, 2])).toBe(null); expect(whereIs(p, [30, 0, 2])).toBe('Po prawej'); expect(whereIs(p, [-30, 0, 30])).toBe('Po lewej, wysoko'); expect(whereIs(p, [0, 30, 2])).toBe('Za tobą'); expect(whereIs({ ...p, pitch: -0.9 }, [0, -30, 25])).toBe('Przed tobą, wysoko');
});
test('wzrok obraca się krótszą drogą, a mysz natychmiast go przerywa', () => {
  const p = { x: 0, z: 0, y: 0, yaw: 3, pitch: 0 }, g = new Gaze(); g.to(p, [10, 10, 1.68]); let most = 0; for (let i = 0; i < 90; i++) { const was = p.yaw; g.step(1 / 60, p); most = Math.max(most, Math.abs(p.yaw - was)); } expect(g.active).toBe(false); expect(whereIs(p, [10, 10, 1.68])).toBe(null); expect(most).toBeLessThan(0.1);
  p.yaw = 0; g.to(p, [10, 10, 1.68]); g.step(0.1, p); g.cancel(); const y = p.yaw; g.step(0.5, p); expect(p.yaw).toBe(y);
});
