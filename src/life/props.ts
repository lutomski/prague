import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { CityData } from '../data/types.ts';
import { rng, unpack } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import type { CollisionWorld } from '../physics/collision.ts';
import type { Deck } from '../world/decks.ts';
import type { Materials } from '../world/materials.ts';
import type { View } from '../world/parts.ts';
import { Field, merge, part, tube } from '../world/parts.ts';
import { bridgeStatues } from '../landmarks/bridges.ts';
import { PARTS, createBridgeSculptures, footprint, isOwnSculpture, sculptureSites } from '../landmarks/bridgeSculptures.ts';
import { COLUMN, createMarianColumn } from '../landmarks/marianColumn.ts';
import type { Lamp } from '../world/lamplight.ts';
import type { WalkGraph } from './walkGraph.ts';
import type { Seat } from './people.ts';
import { createSigns, menuBoard, tableSetting } from './signs.ts';
import { findVenues, layGarden, streetFinder } from './venues.ts';
import type { ParkedBike } from '../player/controller.ts';
import { bikeMaterial, parkedBikeGeometry } from './bike.ts';

type Model = { g: THREE.BufferGeometry; m: THREE.Material }[];
async function model(name: string, keep: (n: string) => boolean = () => true, move?: THREE.Matrix4): Promise<Model> {
  const s = await new GLTFLoader().loadAsync(`./props/${name}.glb`), out: Model = [];
  s.scene.updateMatrixWorld(true);
  s.scene.traverse((o) => { if (o instanceof THREE.Mesh && (keep(o.name) || keep(o.parent?.name ?? ''))) { const g = o.geometry.clone().applyMatrix4(o.matrixWorld); if (move) g.applyMatrix4(move); out.push({ g, m: o.material }); } });
  return out;
}
async function sculptures() {
  const s = await new GLTFLoader().loadAsync('./props/statues.glb'); s.scene.updateMatrixWorld(true);
  return Object.fromEntries(PARTS.map((n) => { const o = s.scene.getObjectByName(n) as THREE.Mesh; return [n, o.geometry.clone().applyMatrix4(o.matrixWorld)]; })) as Record<(typeof PARTS)[number], THREE.BufferGeometry>;
}
const T = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);

export interface Props { object: THREE.Group; seats: Seat[]; bikes: (ParkedBike & { hide(v: boolean): void })[]; lamps: Lamp[]; glow(k: number): void; update(eye: View): void }

/** Rzeczy stojące na ulicach: latarnie, ławki, ogródki kawiarni, posągi i stojaki z rowerami. */
export async function createProps(city: CityData, world: CollisionWorld, graph: WalkGraph, mat: Materials, start: P2): Promise<Props> {
  const [own, lamp, set, statue, bench] = await Promise.all([sculptures(), model('street_lamp_01'), model('outdoor_table_chair_set_01'), model('gothic_statue'), model('modular_street_seating', (n) => /^(arm_rest|back_support|crossbar|legs|seat$|seat_back|suspended_support_01)/.test(n), T(1.16, 0, 0))]);
  const object = new THREE.Group(), r = rng(11), seats: Seat[] = [], fields: Field[] = [], used: P2[] = [];
  const field = (m: Model, range: number, cast = true) => { const f = new Field(m, range, cast); fields.push(f); object.add(f.object); return f; };
  // Rzeczy nie mogą zagradzać przejścia, więc liczy się odległość od osi najbliższej ulicy.
  const street = streetFinder(graph);
  const roads = city.roads.filter((q) => q.k === 'road').map((q) => ({ l: unpack(q.p), w: q.w / 2 }));
  const onRoad = (x: number, z: number, m: number) => roads.some(({ l, w }) => l.some((p, i) => { const q = l[i + 1]; if (!q) return false; const L = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - p[0]) * (q[0] - p[0]) + (z - p[1]) * (q[1] - p[1])) / L)); return Math.hypot(x - p[0] - (q[0] - p[0]) * t, z - p[1] - (q[1] - p[1]) * t) < w + m; }));
  const clear = (x: number, z: number, m: number) => { const y = world.groundAt(x, z, -1e9); for (const [a, b] of [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]]) if (world.blocked(x + a, z + b, y)) return false; return !used.some((u) => Math.hypot(u[0] - x, u[1] - z) < m * 1.7); };

  // Latarnie z mapy i pary na moście Karola.
  const lamps = field(lamp, 190), lights: Lamp[] = [], addLamp = (x: number, y: number, z: number, yaw: number) => { lamps.add(x, y, z, yaw, 1.12); lights.push({ x, y: y + 3.95, z }); };
  for (const p of city.points) if (p.k === 'lamp') {
    // Latarnie nad wodą należą do mostów; pary na moście Karola stoją niżej w kodzie.
    if (world.inRiver(p.x, p.z) || world.decks.some((d) => { const s = d.along(p.x, p.z), o = d.at(s); return d.length > 60 && s > 8 && s < d.length - 8 && Math.hypot(p.x - o.p[0], p.z - o.p[1]) < 13; })) continue;
    const [x, z] = world.freeSpot(p.x, p.z, world.groundAt(p.x, p.z, -1e9), 0.3), y = world.groundAt(x, z, -1e9); if (Math.hypot(x - p.x, z - p.z) > 3) continue; addLamp(x, y, z, r() * 6); world.addPost(x, z, 0.14); }
  const deck = world.decks.find((d) => d.name === 'Karlův most') as Deck, sts = bridgeStatues(deck, city), ss = [...new Set(sts.map((s) => Math.round(s.s)))].sort((a, b) => a - b).filter((s, i, l) => !i || s - l[i - 1] > 4);
  ss.slice(1).forEach((s, i) => { const m = (s + ss[i]) / 2, o = deck.at(m); for (const k of [-1, 1]) addLamp(o.p[0] - o.d[1] * k * 4.15, deck.height(m), o.p[1] + o.d[0] * k * 4.15, Math.atan2(o.d[0], o.d[1])); });


  // Gdzie mapa nie ma latarni, w wąskich ulicach wiszą kinkiety na ścianach kamienic.
  const pane = new THREE.MeshStandardMaterial({ color: '#d8cfb8', roughness: 0.35 }), iron = '#1f2422';
  const wall = field([{ m: bikeMaterial(), g: merge([tube([[0, 0, 0], [0, 0.32, 0.12], [0, 0.36, 0.5], [0, 0.26, 0.62]], 0.022, iron), tube([[0, -0.18, 0], [0, 0.05, 0.2], [0, 0.3, 0.34]], 0.014, iron), part(new THREE.BoxGeometry(0.12, 0.46, 0.04), iron, { p: [0, 0.03, 0.02] }), part(new THREE.CylinderGeometry(0.03, 0.2, 0.13, 6), iron, { p: [0, 0.2, 0.62] }), part(new THREE.CylinderGeometry(0.1, 0.07, 0.05, 6), iron, { p: [0, -0.27, 0.62] })]) }, { m: pane, g: new THREE.CylinderGeometry(0.165, 0.1, 0.38, 6).translate(0, -0.055, 0.62) }], 150, false);
  const near = new Map<string, Lamp[]>(), note = (l: Lamp) => { const c = `${Math.floor(l.x / 22)},${Math.floor(l.z / 22)}`; (near.get(c) ?? near.set(c, []).get(c)!).push(l); }, dark = (x: number, z: number) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const l of near.get(`${Math.floor(x / 22) + a},${Math.floor(z / 22) + b}`) ?? []) if (Math.hypot(l.x - x, l.z - z) < 21) return false; return true; };
  lights.forEach(note);
  for (const e of graph.edges) for (let s = 5; s < e.len; s += 7) {
    const p = graph.point(e, s / e.len, 0); if (!dark(p.x, p.z) || world.inRiver(p.x, p.z)) continue;
    const a = graph.nodes[e.a], b = graph.nodes[e.b], ux = (b.x - a.x) / e.len, uz = (b.z - a.z) / e.len, y = world.groundAt(p.x, p.z, p.y + 0.5), first = r() < 0.5 ? 1 : -1;
    for (const k of [first, -first]) {
      let d = 0.8; while (d < 8 && !world.solid(p.x - uz * k * d, p.z + ux * k * d, y + 1)) d += 0.1; if (d >= 8 || !world.solid(p.x - uz * k * d, p.z + ux * k * d, y + 4.4)) continue;
      const x = p.x - uz * k * (d - 0.08), z = p.z + ux * k * (d - 0.08); wall.add(x, y + 3.9, z, Math.atan2(uz * k, -ux * k)); const l = { x: x + uz * k * 0.7, y: y + 3.85, z: z - ux * k * 0.7 }; lights.push(l); note(l); break;
    }
  }
  const bulbs = [pane, ...lamp.map((q) => q.m as THREE.MeshStandardMaterial).filter((m) => /glass|bulb/.test(m.name))]; for (const m of bulbs) m.emissive.setRGB(1, 0.58, 0.25);

  // Posągi: grupy z mapy na cokołach.
  const sand = statue.map(({ g, m }) => { const o = m as THREE.MeshStandardMaterial; return { g, m: new THREE.MeshStandardMaterial({ color: '#7f7a72', roughness: 0.95, normalMap: o.normalMap, normalScale: new THREE.Vector2(0.7, 0.7) }) }; });
  const figures = field(sand, 260), base = new THREE.BoxGeometry(1, 1, 1);
  const plinth = field([{ g: merge([part(base, '#98969a', { p: [0, 0.2, 0], s: [2.1, 0.4, 1.7] }), part(base, '#a3a1a2', { p: [0, 1.15, 0], s: [1.7, 1.6, 1.3] }), part(base, '#b0aeac', { p: [0, 2.02, 0], s: [1.95, 0.18, 1.55] })]), m: mat.stone }], 260);
  const sites = sculptureSites(deck, city, (x, z) => world.groundAt(x, z, -1e9)), sculpted = createBridgeSculptures(own, sites, mat); object.add(sculpted); for (const p of footprint(sites)) world.addPost(p.x, p.z, p.r, p.y);
  sts.forEach((s, i) => {
    if (isOwnSculpture(s.name)) return;
    const o = deck.at(s.s), y = deck.height(s.s), yaw = Math.atan2(o.d[1] * s.side, -o.d[0] * s.side), n = /,| a |se /.test(s.name) ? 3 : 1;
    plinth.add(s.x, y, s.z, yaw, [n > 1 ? 1.35 : 0.95, 1, 0.95]);
    for (let k = 0; k < n; k++) { const u = n > 1 ? (k - 1) * 0.8 : 0, h = k === 1 || n === 1 ? 1.42 : 1.08; figures.add(s.x + Math.cos(yaw) * u, y + 2.1, s.z - Math.sin(yaw) * u, yaw + (k - 1) * (n > 1 ? 0.6 : 0) + (i % 3) * 0.2, [(i + k) % 2 ? h : -h, h * (1 + (i % 4) * 0.05), h]); }
  });
  // Ujemna skala odwraca trójkąty, więc rysujemy obie strony.
  for (const f of sand) f.m.side = THREE.DoubleSide;
  const gold = statue.map(({ g }) => ({ g, m: new THREE.MeshStandardMaterial({ color: '#e0ae48', metalness: 0.9, roughness: 0.32 }) }));
  const cy = world.groundAt(COLUMN.x, COLUMN.z, -1e9), turn = COLUMN.yaw; object.add(createMarianColumn(mat, cy)); world.addPost(COLUMN.x, COLUMN.z, 3); used.push([COLUMN.x, COLUMN.z]);
  field(gold, 400).add(COLUMN.x, cy + COLUMN.top, COLUMN.z, 1.2, 1.15);
  for (const a of [-1.55, 1.55]) for (const b of [-1.55, 1.55]) figures.add(COLUMN.x + a * Math.cos(turn) + b * Math.sin(turn), cy + 2.39, COLUMN.z - a * Math.sin(turn) + b * Math.cos(turn), Math.atan2(a, b) + turn, [a * b > 0 ? 0.75 : -0.75, 0.8, 0.75]);
  // Pomnik Jana Husa: ciemny brąz na szerokim kamiennym cokole.
  const hx = 752, hz = -88, hy = world.groundAt(hx, hz, -1e9), bronze = field(statue.map(({ g }) => ({ g, m: new THREE.MeshStandardMaterial({ color: '#4d5a4c', metalness: 0.55, roughness: 0.55 }) })), 300);
  const hus = new THREE.Mesh(merge([part(new THREE.CylinderGeometry(7.6, 7.8, 0.45, 48), '#a49c8e', { p: [0, 0.2, 0], s: [1, 1, 0.72] }), part(new THREE.CylinderGeometry(6.4, 6.7, 0.5, 48), '#aea698', { p: [0, 0.65, 0], s: [1, 1, 0.68] }), part(new THREE.CylinderGeometry(3.4, 4.4, 1.3, 32), '#938b7d', { p: [0, 1.5, 0], s: [1, 1, 0.6] })]), mat.stone);
  hus.position.set(hx, hy, hz); hus.castShadow = hus.receiveShadow = true; object.add(hus); world.addPost(hx, hz, 6.2); used.push([hx, hz]);
  bronze.add(hx, hy + 2.1, hz, 2.7, [1.9, 2.5, 1.9]); for (const [a, b, q, s] of [[-2.3, 0.3, 2.2, 1.3], [2.4, 0.2, 3.3, 1.35], [-1.3, 1.1, 2.6, 1.05], [1.4, -1, 0.4, 1.2], [-3.2, -0.5, 1.2, 1]]) bronze.add(hx + a, hy + 1.6, hz + b, q, [s, s, a > 0 ? s : -s]);

  // Ławki twarzą do ulicy.
  const benches = field(bench, 110);
  for (const p of city.points) if (p.k === 'bench') {
    const y = world.groundAt(p.x, p.z, -1e9); if (!clear(p.x, p.z, 0.7)) continue;
    const { yaw } = street(p.x, p.z); benches.add(p.x, y, p.z, yaw); used.push([p.x, p.z]); world.addPost(p.x, p.z, 0.55);
    for (const u of [-0.5, 0.45]) if (r() < 0.5) seats.push({ x: p.x + Math.cos(yaw) * u + Math.sin(yaw) * 0.02, y: y + 0.0, z: p.z - Math.sin(yaw) * u + Math.cos(yaw) * 0.02, yaw });
  }
  // Ogródki kawiarni.
  const tables = field(set, 130), cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  const canopy = (c: string) => { const l = [part(new THREE.CylinderGeometry(0.025, 0.025, 2.55, 8), '#6b4d33', { p: [0, 1.27, 0] }), part(new THREE.CylinderGeometry(0.26, 0.3, 0.09, 16), '#4a4a4c', { p: [0, 0.045, 0] }), part(new THREE.ConeGeometry(1.62, 0.55, 8, 1, true), c, { p: [0, 2.5, 0] }), part(new THREE.CylinderGeometry(1.62, 1.6, 0.17, 8, 1, true), c, { p: [0, 2.145, 0] })]; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + Math.PI / 8 * 0; l.push(tube([[0, 2.42, 0], [Math.sin(a) * 1.58, 2.2, Math.cos(a) * 1.58]], 0.009, '#6b4d33', 4)); } return merge(l); };
  const shades = ['#eadfc6', '#8c2f2b', '#e6e0d2', '#3d5a48'].map((c) => field([{ g: canopy(c), m: cloth }], 170));
  const pot = field([{ g: merge([part(new THREE.CylinderGeometry(0.3, 0.22, 0.46, 14), '#a8623f', { p: [0, 0.23, 0] }), part(new THREE.CylinderGeometry(0.28, 0.28, 0.02, 14), '#3b2a1e', { p: [0, 0.45, 0] }), ...Array.from({ length: 150 }, (_, i) => {
    // Liście niżej i na zewnątrz, drobne kwiaty na wierzchu kopuły.
    const a = i * 2.39996, q = Math.sqrt(i / 150), leaf = i % 5 < 3, h = 0.47 + Math.cos(q * 1.45) * 0.3 + ((i * 37) % 11) * 0.006, R = q * 0.4;
    return leaf ? part(new THREE.SphereGeometry(0.055, 5, 3), ['#3f6a2e', '#557f3a', '#2f5526'][i % 3], { p: [Math.cos(a) * R, h - 0.03, Math.sin(a) * R], r: [i, a, 0.5], s: [1, 0.22, 0.6] }) : part(new THREE.SphereGeometry(0.03, 6, 4), ['#c8324a', '#e6c04a', '#d877a0', '#f2ece0'][(i * 7) % 4], { p: [Math.cos(a) * R, h + 0.025, Math.sin(a) * R], s: [1, 0.6, 1] });
  })]), m: cloth }], 90);
  const top = field([{ g: tableSetting().translate(0, 0.735, 0), m: cloth }], 45, false), board = field([{ g: menuBoard(), m: cloth }], 90), flame = new THREE.MeshStandardMaterial({ color: '#f3e6c8', emissive: '#ff9a3c', roughness: 0.6 }), candle = field([{ g: new THREE.SphereGeometry(0.022, 8, 6).scale(1, 1.5, 1).translate(-0.08, 0.8, 0.12), m: flame }], 90, false);
  const venues = findVenues(city, world, street); object.add(createSigns(venues));
  // Osobne ogródki z mapy należą do najbliższego lokalu.
  for (const p of city.points) if (p.k === 'seating') { const v = [...venues].sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (v && Math.hypot(v.x - p.x, v.z - p.z) < 25) v.garden = true; }
  let cafe = 0;
  for (const v of venues) if (v.garden) {
    const color = cafe++ % 4, set = layGarden(v, (x, z) => street(x, z).d > 2.6 && clear(x, z, 1.05) && !onRoad(x, z, 1.2), (x, z) => world.groundAt(x, z, -1e9));
    for (const { x, y, z, turn: a } of set) {
      tables.add(x, y, z, a); top.add(x, y, z, a); candle.add(x, y, z, a); used.push([x, z]); world.addPost(x, z, 0.75);
      shades[color].add(x + Math.cos(a) * 0.48, y, z - Math.sin(a) * 0.48, a, [0.86, 1, 0.86]); lights.push({ x, y: y + 2.1, z, p: 0.3 });
      chairs.forEach((c) => { seats.push({ x: x + Math.cos(a) * c.x + Math.sin(a) * c.z, y, z: z - Math.sin(a) * c.x + Math.cos(a) * c.z, yaw: a + c.yaw, place: v.name, view: Math.sin(a + c.yaw) * v.nx + Math.cos(a + c.yaw) * v.nz }); });
    }
    if (!set.length) continue;
    for (const u of [-1.9, 1.9]) { const x = v.x + v.nx * 0.55 - v.nz * u, z = v.z + v.nz * 0.55 + v.nx * u; if (clear(x, z, 0.35)) pot.add(x, world.groundAt(x, z, -1e9), z, r() * 6); }
    for (const u of [3, -3, 1.2]) { const x = v.x + v.nx * 1.1 - v.nz * u, z = v.z + v.nz * 1.1 + v.nx * u; if (!clear(x, z, 0.4) || street(x, z).d < 1.4) continue; board.add(x, world.groundAt(x, z, -1e9), z, Math.atan2(v.nx, v.nz) + 0.5); world.addPost(x, z, 0.3); used.push([x, z]); break; }
  }

  // Stojaki i rowery: z mapy oraz przy starcie.
  const bm = bikeMaterial(), park = [0, 1, 2, 3].map((k) => field([{ g: parkedBikeGeometry(k), m: bm }], 120)), hoop = field([{ g: tube([[0, 0, -0.35], [0, 0.72, -0.35], [0, 0.82, -0.25], [0, 0.82, 0.25], [0, 0.72, 0.35], [0, 0, 0.35]], 0.024, '#7b7f86', 8), m: bm }], 110), bikes: Props['bikes'] = [];
  const rack = (at: P2, n: number) => {
    const y0 = world.groundAt(at[0], at[1], -1e9), c = world.freeSpot(at[0], at[1], y0, 1.2), yaw = street(...c).yaw;
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * 0.85, x = c[0] + Math.cos(yaw) * u, z = c[1] - Math.sin(yaw) * u, y = world.groundAt(x, z, -1e9);
      if (world.blocked(x, z, y)) continue;
      hoop.add(x + Math.cos(yaw) * 0.2, y, z - Math.sin(yaw) * 0.2, yaw); world.addPost(x + Math.cos(yaw) * 0.2, z - Math.sin(yaw) * 0.2, 0.1);
      const f = park[i % 4], id = f.add(x, y, z, yaw + Math.PI); bikes.push({ x, y, z, yaw: yaw + Math.PI, hide(v) { f.items[id].hidden = v; f.dirty(); } });
    }
    used.push(c);
  };
  rack(start, 6);
  for (const p of city.points) if (p.k === 'bike' && p.x > -1040 && p.x < 945 && p.z > -730 && p.z < 395) rack([p.x, p.z], 4);
  return { lamps: lights, glow(k) { flame.emissiveIntensity = k * 6; candle.object.visible = k > 0.01; for (const m of bulbs) m.emissiveIntensity = k * (m === pane ? 3.2 : /bulb/.test(m.name) ? 9 : 2.2); }, object, seats, bikes, update(eye) { for (const f of fields) f.update(eye); for (const g of sculpted.children) g.visible = Math.hypot(g.position.x - eye.x, g.position.z - eye.z) < 420; } };
}
/** Krzesła w zestawie, w układzie stolika; ustalane na podstawie modelu. */
const chairs: Seat[] = [{ x: 0.04, y: 0, z: 0.57, yaw: Math.PI + 0.24 }, { x: -0.06, y: 0, z: -0.5, yaw: 0.27 }];
