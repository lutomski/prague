import { expect, test } from 'vitest';
import { city } from './helpers.ts';
import { rng } from '../src/data/geo.ts';
import { Terrain } from '../src/world/terrain.ts';
import { createDecks } from '../src/world/decks.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { WalkGraph } from '../src/life/walkGraph.ts';

const terrain = new Terrain(city.terrain), world = new CollisionWorld(city, terrain, createDecks(city, terrain)), g = new WalkGraph(city, world);
test('żadna trasa nie przecina budynku ani wody, także na skraju swojej szerokości', () => {
  let bad = 0;
  for (const e of g.edges) for (let t = 0; t <= 1; t += 0.25) for (const k of [-1, 0, 1]) { const p = g.point(e, t, e.clear * k); if (world.blocked(p.x, p.z, world.groundAt(p.x, p.z, p.y + 0.5))) bad++; }
  expect(g.edges.length).toBeGreaterThan(1500); expect(bad).toBe(0);
});
test('spacer nigdy nie utyka i zawraca tylko w ślepej uliczce', () => {
  const r = rng(1);
  for (let k = 0; k < 40; k++) {
    let e = 0, dir: 1 | -1 = 1; do e = Math.floor(r() * g.edges.length); while (!g.edges[e].open);
    for (let i = 0; i < 200; i++) {
      const n = g.next(e, dir, r), node = dir > 0 ? g.edges[e].b : g.edges[e].a;
      expect(n.dir > 0 ? g.edges[n.edge].a : g.edges[n.edge].b).toBe(node);
      expect(g.edges[n.edge].open).toBe(true); if (n.edge === e) expect(g.nodes[node].edges.filter((i) => g.edges[i].open).length).toBe(1);
      e = n.edge; dir = n.dir;
    }
  }
});
test('trasa z Rynku na Malą Stranę prowadzi przez most Karola', () => {
  const path = g.route([745, -40], [-540, -120]), deck = world.decks.find((d) => d.name === 'Karlův most')!;
  expect(path.length).toBeGreaterThan(10);
  expect(path.filter((p) => deck.contains(p.x, p.z)).length).toBeGreaterThan(1);
});
test('z mostu na Malą Stranę idzie się przez bramę między wieżami, a nie tyłami', () => {
  const r = g.route([-270, -40], [-330, -54], world.groundAt(-270, -40, 1e9)); expect(r.length).toBeGreaterThan(2);
  expect(r.some((p) => p.x < -291 && p.x > -302 && Math.abs(p.z + 47.6) < 2.5)).toBe(true); expect(Math.min(...r.map((p) => p.z))).toBeGreaterThan(-62);
});

test('przechodnie mają chodniki po obu stronach torów i przejścia między nimi', () => {
  const cross = g.edges.filter((e) => e.cross && e.open); expect(cross.length).toBeGreaterThan(150);
  for (const e of g.edges) if (e.rails) expect(e.open).toBe(false);
});
