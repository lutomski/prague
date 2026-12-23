import { expect, test } from 'vitest';
import { city } from './helpers.ts';
import { Terrain } from '../src/world/terrain.ts';
import { createDecks } from '../src/world/decks.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { WalkGraph } from '../src/life/walkGraph.ts';
import { AutoWalk } from '../src/player/autoWalk.ts';
import { Player } from '../src/player/controller.ts';

const terrain = new Terrain(city.terrain), world = new CollisionWorld(city, terrain, createDecks(city, terrain)), graph = new WalkGraph(city, world);
for (const mode of ['walk', 'bike'] as const) test(`trasa automatyczna z Rynku na Malą Stranę (${mode}) dochodzi do celu`, () => {
  const p = new Player(world, 745, -40), a = new AutoWalk(graph); if (mode === 'bike') p.mount();
  a.start(p); let onBridge = false, t = 0;
  const deck = world.decks.find((d) => d.name === 'Karlův most')!;
  for (; t < 1500 && Math.hypot(p.x + 540, p.z + 120) > 25; t += 0.05) { p.update(0.05, a.steer(p, 0.05)); onBridge ||= deck.contains(p.x, p.z); expect(world.inRiver(p.x, p.z) && !deck.contains(p.x, p.z)).toBe(false); }
  expect(t).toBeLessThan(1500); expect(onBridge).toBe(true);
});
test('ruch gracza przerywa spacer', () => { const p = new Player(world, 745, -40), a = new AutoWalk(graph); a.start(p); expect(a.active).toBe(true); a.stop(); expect(a.active).toBe(false); expect(a.steer(p, 0.05).forward).toBe(0); });
test('spacer bez sterowania dochodzi do przystanku także z Kampy, spod mostu', () => {
  const p = new Player(world, -172, 24), a = new AutoWalk(graph); a.start(p);
  const deck = world.decks.find((d) => d.name === 'Karlův most')!; let t = 0, up = false;
  for (; t < 900 && !up; t += 0.05) { p.update(0.05, a.steer(p, 0.05)); up = deck.contains(p.x, p.z) && Math.abs(p.y - deck.heightAt(p.x, p.z)) < 0.5; }
  expect(up).toBe(true);
});
test('spacer bez sterowania nie staje na stałe w losowych miejscach sieci', () => {
  const stuck: string[] = []; let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, used = graph.nodes.filter((n) => n.edges.length);
  for (let k = 0; k < 40; k++) {
    const n = used[Math.floor(r() * used.length)], p = new Player(world, n.x, n.z), a = new AutoWalk(graph); p.y = n.y; if (k % 2) p.mount(); a.start(p);
    let still = 0, worst = 0, x = p.x, z = p.z;
    for (let t = 0; t < 400; t += 0.05) { p.update(0.05, a.steer(p, 0.05)); if (Math.hypot(p.x - x, p.z - z) > 2) { x = p.x; z = p.z; still = 0; } else worst = Math.max(worst, still += 0.05); }
    if (worst > 60) stuck.push(`${k % 2 ? 'rower' : 'pieszo'} ${n.x | 0},${n.z | 0} stoi ${p.x | 0},${p.z | 0}`);
  }
  expect(stuck).toEqual([]);
}, 60000);
