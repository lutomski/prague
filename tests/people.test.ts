import { beforeAll, expect, test } from 'vitest';
import type { Crowd, Pose } from '../src/life/crowd.ts';
import type { P2 } from '../src/data/geo.ts';
import { FAR, tintOf } from '../src/life/crowd.ts';
import { People } from '../src/life/people.ts';
import { WalkGraph } from '../src/life/walkGraph.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { createDecks } from '../src/world/decks.ts';
import { seen } from '../src/world/parts.ts';
import type { View } from '../src/world/parts.ts';
import { Terrain } from '../src/world/terrain.ts';
import { city } from './helpers.ts';
import { Tracks } from '../src/life/tracks.ts';

let world: CollisionWorld, graph: WalkGraph;
beforeAll(() => { const t = new Terrain(city.terrain), d = createDecks(city, t); world = new CollisionWorld(city, t, d); graph = new WalkGraph(city, world); });

const eye: View = { x: 738, z: -36, dx: 0.82, dz: -0.57, cos: Math.cos(1) };
/** Udawany tłum zapisuje, kogo i gdzie narysowano. */
function setup() {
  const drawn = new Map<Pose, [number, number]>(), clips = { walk: [0, 36, 1.1], stroll: [36, 42, 0.8], idle: [78, 32], look: [110, 32], sit: [142, 16], brolly: [158, 36], talk: [194, 48, 0, 8], phone: [242, 32, 0, 6], photo: [274, 12, 0, 4], pick: [286, 40, 0, 10], sit2: [326, 24, 0, 4] };
  const crowd = { people: Array.from({ length: 39 }, (_, i) => ({ name: `Male_Adult_${i}`, light: i % 5 === 0, clips, grip: [-0.19, 1.2, 0.27] })), begin() { drawn.clear(); }, end() {}, draw(p: Pose) { drawn.set(p, [p.x, p.z]); }, pace: (_: number, c: 'walk' | 'stroll') => clips[c][2] } as unknown as Crowd;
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
test('obok siebie nie ma dwóch takich samych osób, a ruchy przechodzą płynnie', () => {
  const { people, drawn } = setup(); let cuts = 0, samples = 0; const twins = new Set<string>(); const acts = new Set<string>(), old = new Map<Pose, string>();
  for (let i = 0; i < 2400; i++) {
    people.update(0.05, eye, eye, []); const all = [...drawn.keys()];
    for (const p of all) { acts.add(p.clip); const was = old.get(p); if (was && was !== p.clip && visible(p.x, p.z) && !(p.fade! > 0.5 && p.from?.clip === was)) cuts++; old.set(p, p.clip); }
    if (i % 60 === 0) samples += all.length; if (i % 60 === 0) for (const a of all) for (const b of all) if (a !== b && a.who === b.who && tintOf(a.shade) === tintOf(b.shade) && visible(a.x, a.z) && Math.hypot(a.x - b.x, a.z - b.z) < 6) twins.add([all.indexOf(a), all.indexOf(b)].sort().join());
  }
  expect(cuts).toBe(0); // Mijający się obcy mogą raz na jakiś czas trafić na sobowtóra.
  expect(samples).toBeGreaterThan(4000); expect(twins.size).toBeLessThan(3); for (const c of ['walk', 'stroll', 'look', 'phone', 'talk', 'photo', 'pick']) expect(acts.has(c), c).toBe(true);
}, 20000);
test('w śniegu nikt nie chodzi w letnim ubraniu', () => {
  const { people, drawn } = setup(); people.weather(1, 0, 0, true); people.update(0.05, { ...eye, x: -480, z: -150 }, eye, []);
  expect([...drawn.keys()].length).toBeGreaterThan(40); expect([...drawn.keys()].filter((p) => p.who % 5 === 0).length).toBe(0);
});
test('w śniegu wszyscy w kadrze mają czapki lub szaliki, a zakładają je tylko niezauważeni', () => {
  const { people, drawn } = setup(); people.update(0.05, eye, eye, []); expect([...drawn.keys()].some((p) => p.warm)).toBe(false); people.weather(1, 0, 0, true); const was = new Map([...drawn.keys()].map((p) => [p, !!p.warm]));
  for (let i = 0; i < 600; i++) { people.update(0.05, eye, eye, []); for (const p of drawn.keys()) { if (was.has(p) && was.get(p) !== !!p.warm) expect(visible(p.x, p.z)).toBe(false); was.set(p, !!p.warm); } }
  const there: View = { ...eye, x: -480, z: -150 }; people.update(0.05, there, there, []); expect([...drawn.keys()].every((p) => p.warm)).toBe(true);
});
test('torbę niesie tylko samotny przechodzień bez parasola', () => {
  const { people, drawn } = setup(); people.weather(1, 1, 1); let bags = 0; for (let i = 0; i < 200; i++) { people.update(0.05, eye, eye, []); for (const p of drawn.keys()) if (p.bag) { bags++; expect(p.raise ?? 0).toBe(0); expect(p.clip).not.toBe('talk'); } } expect(bags).toBeGreaterThan(100);
});
test('przed pokazem przechodnie schodzą się pod Orloj, patrzą na zegar i po pokazie odchodzą', () => {
  const at: P2 = [693.1, -21.7], view: View = { x: 706, z: 4, dx: -0.42, dz: -0.9, cos: Math.cos(1) }, { people, drawn } = setup(); people.update(0.05, view, view, []);
  const close = () => [...drawn.keys()].filter((p) => p.watching && Math.hypot(p.x - at[0], p.z - at[1]) < 22); expect(close()).toHaveLength(0);
  let old = new Map(drawn), jumps = 0; const run = (n: number) => { for (let i = 0; i < n; i++) { people.update(0.05, view, view, []); for (const [p, [x, z]] of drawn) { const o = old.get(p); if (o && Math.hypot(o[0] - x, o[1] - z) > 0.45 && Math.hypot(x - view.x, z - view.z) < FAR - 1 && seen(view, x, z, 8)) jumps++; } old = new Map(drawn); } };
  people.gather = { at, face: [0.41, 0.91] }; run(900); const crowd = close(); expect(crowd.length).toBeGreaterThan(8);
  // Kto właśnie doszedł, może się jeszcze obracać.
  expect(crowd.filter((p) => Math.cos(Math.atan2(at[0] - p.x, at[1] - p.z) - p.yaw) > 0.9).length / crowd.length).toBeGreaterThan(0.8);
  for (const p of crowd) { for (const q of crowd) if (q !== p) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(0.45); }
  people.gather = null; run(900); expect(close()).toHaveLength(0); expect(jumps).toBe(0);
}, 20000);

/** Najbliższe przejście dla pieszych. */
const crossings = city.roads.filter((r) => r.cr).map((r) => Array.from({ length: r.p.length / 2 }, (_, i): P2 => [r.p[i * 2] / 10, r.p[i * 2 + 1] / 10]));
const toCrossing = (x: number, z: number) => { let b = 1e9; for (const l of crossings) for (let i = 0; i + 1 < l.length; i++) { const [a, c] = [l[i], l[i + 1]], dx = c[0] - a[0], dz = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); b = Math.min(b, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return b; };
test('na tory wchodzi się tylko na przejściach dla pieszych', () => {
  const tracks = new Tracks(city), wrong: string[] = []; let onRails = 0, crossed = 0;
  for (const at of [[-520, -120], [440, -20], [-430, -330]] as P2[]) {
    const { people, drawn } = setup(), here = { ...eye, x: at[0], z: at[1] };
    for (let i = 0; i < 1500; i++) { people.update(0.08, here, here, []); if (i > 60 && i % 5 === 0) for (const [x, z] of drawn.values()) if (tracks.distance(x, z) < 1.2) { onRails++; if (toCrossing(x, z) < 3.5) crossed++; else if (wrong.length < 12) wrong.push(`${x.toFixed(0)},${z.toFixed(0)}`); } }
  }
  expect(crossings.length).toBeGreaterThan(150); expect(crossed).toBeGreaterThan(20); expect({ poza: onRails - crossed, wrong }).toEqual({ poza: 0, wrong: [] });
}, 40000);
