import { describe, expect, test } from 'vitest';
import { Terrain } from '../src/world/terrain.ts';
import { city } from './helpers.ts';
import { unpack, assembleRings, area, cleanRing, pointInRing, project, groupPolygons } from '../src/data/geo.ts';
import type { P2 } from '../src/data/geo.ts';

describe('rzutowanie', () => {
  test('środek układu daje zero', () => {
    const [x, z] = project(50.0868, 14.411);
    expect(Math.abs(x) + Math.abs(z)).toBeLessThan(1e-9);
  });
  test('0.001° szerokości na północ to około 111 m w stronę -Z', () => {
    expect(project(50.0878, 14.411)[1]).toBeGreaterThan(-112);
    expect(project(50.0878, 14.411)[1]).toBeLessThan(-110);
  });
});

describe('wielokąty', () => {
  const sq: P2[] = [[0, 0], [10, 0], [10, 10], [0, 10]];
  test('niedomknięty i domknięty pierścień dają ten sam obrys', () => {
    expect(cleanRing([...sq, [0, 0]])).toEqual(cleanRing(sq));
    expect(cleanRing(sq)).toHaveLength(4);
  });
  test('powtórzone i współliniowe punkty znikają', () => {
    expect(cleanRing([[0, 0], [5, 0], [5, 0], [10, 0], [10, 10], [0, 10]])).toHaveLength(4);
  });
  test('zdegenerowany obrys zwraca null', () => {
    expect(cleanRing([[0, 0], [1, 1]])).toBeNull();
    expect(cleanRing([[0, 0], [5, 0], [10, 0]])).toBeNull();
  });
  test('obrys ma zawsze dodatnie pole', () => {
    expect(area(cleanRing([...sq].reverse())!)).toBeCloseTo(100);
  });
  test('kawałki relacji sklejają się w jeden pierścień mimo różnych kierunków', () => {
    const rings = assembleRings([[[0, 0], [10, 0]], [[0, 10], [10, 10], [10, 0]], [[0, 10], [0, 0]]]);
    expect(rings).toHaveLength(1);
    expect(Math.abs(area(rings[0]))).toBeCloseTo(100);
  });
  test('dziedziniec trafia do właściwego obrysu', () => {
    const inner: P2[] = [[2, 2], [4, 2], [4, 4], [2, 4]];
    const other: P2[] = [[50, 0], [60, 0], [60, 10]];
    const g = groupPolygons([other, sq], [inner]);
    expect(g).toHaveLength(2);
    expect(g.find((p) => p.outer.length === 4)!.holes).toHaveLength(1);
    expect(g.find((p) => p.outer.length === 3)!.holes).toHaveLength(0);
  });
  test('punkt w środku', () => {
    expect(pointInRing(5, 5, sq)).toBe(true);
    expect(pointInRing(15, 5, sq)).toBe(false);
  });
});

describe('pomniki i mury', () => {
  test('pomnik niższy niż metr nie dostaje dachu domu', () => {
    expect(city.buildings.filter((b) => b.b < 1 && b.e < 1 && b.r > 1).map((b) => b.id)).toEqual([]);
  });
  test('żaden mur ogrodowy nie leży na moście', () => {
    const decks = city.bridges.map((b) => unpack(b.o));
    const bad = city.walls.filter((w) => { const p = unpack(w.p); return p.some((q, i) => i > 0 && decks.some((d) => pointInRing((q[0] + p[i - 1][0]) / 2, (q[1] + p[i - 1][1]) / 2, d))); });
    expect(bad.length).toBe(0);
  });
});
test('wieża ratusza stoi na ziemi, a nie wisi od 41 metra', () => {
  const at = (x: number, z: number) => city.buildings.filter((b) => pointInRing(x, z, unpack(b.o)));
  const low = at(691, -27).filter((b) => b.b < 1);
  expect(low).toHaveLength(1);
  expect(low[0].e).toBeGreaterThan(38);
  // Miejsce na model Orloja: bez bryły podcienia przed ścianą wieży.
  expect(at(693, -21)).toHaveLength(0);
});
test('wieża widokowa na Petřínie nie jest zwykłym blokiem', () => { expect(city.far.some((b) => Math.hypot(b.o[0] / 10 + 1136, b.o[1] / 10 - 366) < 20)).toBe(false); });
test('bryły kościołów nie wiszą w powietrzu nad niższą częścią', () => {
  const all = city.buildings.map((b) => ({ b, r: unpack(b.o) }));
  for (const { b, r } of all) {
    if (b.b < 4 || b.k === 'roof' || area(r) < 60) continue; // wykusze i wieżyczki mają prawo wisieć
    const c = r.reduce((s, p) => [s[0] + p[0] / r.length, s[1] + p[1] / r.length], [0, 0]);
    const under = all.filter((q) => q.b !== b && q.b.b < b.b && q.b.e > 6 && pointInRing(c[0], c[1], q.r));
    if (under.length) expect(Math.min(...under.map((q) => q.b.e)), `${b.id} od ${b.b} m`).toBeGreaterThan(b.b - 1);
  }
});
test('żaden dom nie zapada się okapem pod ulicę po wyższej stronie', () => {
  const t = new Terrain(city.terrain);
  const sunk = city.buildings.filter((b) => b.b === 0 && b.k === 'house' && b.e > 3).filter((b) => { const h = unpack(b.o).map(([x, z]) => t.heightAt(x, z)); return Math.min(...h) + b.e < Math.max(...h) + 2.4; });
  expect(sunk.map((b) => `${b.id} e${b.e}`)).toEqual([]);
});
test('wyższa wieża małostrańska stoi na ziemi, a droga prowadzi obok niej przez bramę', () => {
  expect(city.buildings.find((b) => b.id === 389652949)!.b).toBe(0);
  expect(city.buildings.filter((b) => b.b < 3 && pointInRing(-296, -47.5, unpack(b.o))).map((b) => b.id)).toEqual([]);
});
test('krawężnik na Malostranskim náměstí nie jest murem', () => {
  const near = city.walls.filter((w) => unpack(w.p).some((p) => Math.hypot(p[0] + 466, p[1] + 150) < 12)); expect(near).toHaveLength(0);
});
