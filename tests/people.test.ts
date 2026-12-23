import { beforeAll, expect, test } from 'vitest';
import type { Crowd, Pose } from '../src/life/crowd.ts';
import { FAR } from '../src/life/crowd.ts';
import { People } from '../src/life/people.ts';
import { WalkGraph } from '../src/life/walkGraph.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { createDecks } from '../src/world/decks.ts';
import { seen } from '../src/world/parts.ts';
import type { View } from '../src/world/parts.ts';
import { Terrain } from '../src/world/terrain.ts';
import { city } from './helpers.ts';

let world: CollisionWorld, graph: WalkGraph;
beforeAll(() => { const t = new Terrain(city.terrain), d = createDecks(city, t); world = new CollisionWorld(city, t, d); graph = new WalkGraph(city, world); });

const eye: View = { x: 738, z: -36, dx: 0.82, dz: -0.57, cos: Math.cos(1) };
/** Udawany tłum zapisuje, kogo i gdzie narysowano. */
function setup() {
  const drawn = new Map<Pose, [number, number]>(), clips = { walk: [0, 36, 1.1], stroll: [36, 42, 0.8], idle: [78, 32], look: [110, 32], sit: [142, 16], brolly: [158, 36] };
  const crowd = { people: Array.from({ length: 6 }, (_, i) => ({ name: `Male_Adult_0${i}`, clips, grip: [-0.19, 1.2, 0.27] })), begin() { drawn.clear(); }, end() {}, draw(p: Pose) { drawn.set(p, [p.x, p.z]); }, pace: (_: number, c: 'walk' | 'stroll') => clips[c][2] } as unknown as Crowd;
  return { drawn, people: new People(crowd, graph, world, [{ x: 745, y: 6, z: -45, yaw: 0 }], [{ at: [760, -50], n: 8, spread: 20 }], 190, [738, -36]) };
}
const visible = (x: number, z: number) => Math.hypot(x - eye.x, z - eye.z) < FAR - 1 && seen(eye, x, z, 8);

function watch(steps: number, change?: (p: People, i: number) => void) {
  const { people, drawn } = setup(); people.update(0.05, eye, eye, []);
  let old = new Map(drawn), jumps = 0, pops = 0, inView = 0;
  for (let i = 0; i < steps; i++) {
    change?.(people, i); people.update(0.05, eye, eye, []);
    for (const [p, [x, z]] of drawn) { const o = old.get(p); if (visible(x, z)) { inView++; if (!o) pops++; else if (Math.hypot(o[0] - x, o[1] - z) > 0.45) jumps++; } }
    for (const [p, [x, z]] of old) if (!drawn.has(p) && visible(x, z)) pops++;
    old = new Map(drawn);
  }
  return { jumps, pops, inView: inView / steps, people, drawn };
}
test('nikt nie przeskakuje ani nie pojawia się na oczach patrzącego', () => { const r = watch(2400); expect(r.inView).toBeGreaterThan(8); expect(r).toMatchObject({ jumps: 0, pops: 0 }); });
test('zmiana pogody nie usuwa ludzi w polu widzenia, tylko tych poza nim', () => {
  const r = watch(600, (p, i) => { if (i === 5) p.weather(0.3, 0, 1); }); expect(r).toMatchObject({ jumps: 0, pops: 0 });
  const far = [...r.drawn.values()].filter(([x, z]) => !visible(x, z)).length; expect(far).toBeLessThan(90);
});
test('po przeniesieniu w inne miejsce ludzie są tam od razu', () => {
  const { people, drawn } = setup(); people.update(0.05, eye, eye, []); const there: View = { ...eye, x: -480, z: -150 }; people.update(0.05, there, there, []);
  expect([...drawn.values()].filter(([x, z]) => Math.hypot(x - there.x, z - there.z) < 135).length).toBeGreaterThan(60);
});
test('nikt nie wchodzi w stojący tramwaj', () => {
  const inside = (on: boolean) => {
    const { people, drawn } = setup(), axis = Array.from({ length: 22 }, (_, i): [number, number] => [752 + i * 1.5, -70 + i * 0.6]); let hits = 0;
    if (on) people.avoid = (x, z) => { let d = 2.4, a = 0, b = 0; for (const [p, q] of axis) { const e = Math.hypot(x - p, z - q); if (e < d) { d = e; a = x - p; b = z - q; } } return d < 2.4 ? { x: a / (d || 1), z: b / (d || 1), d } : null; };
    for (let i = 0; i < 1800; i++) { people.update(0.05, eye, eye, []); if (i > 200) for (const [p, [x, z]] of drawn) if ((p.clip === 'walk' || p.clip === 'stroll') && axis.some(([a, b]) => Math.hypot(a - x, b - z) < 1.15)) hits++; }
    return hits;
  };
  expect(inside(false)).toBeGreaterThan(50); expect(inside(true)).toBe(0);
});
