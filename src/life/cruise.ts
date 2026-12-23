import * as THREE from 'three';
import type { P2 } from '../data/geo.ts';
import type { CollisionWorld } from '../physics/collision.ts';
import type { Intent } from '../player/controller.ts';

/** Połowa długości i szerokości kadłuba oraz najwyższy punkt nad wodą. */
export const HULL = { half: 7, beam: 1.75, top: 3.1, floor: 0.5, gate: 3 };
const SPEED = 4.4, ACC = 0.35, DWELL = 25, BOARD = 7, BOATS = 3, PONTOON = 2.6;

/** Kamienny murek na krawędzi nabrzeża, nad którym przechodzi podest. */
export const CURB = 0.33;

export interface Stop { name: string; pl: string; s: number; /** krawędź nabrzeża naprzeciw burty */ edge: P2; /** kierunek od brzegu na wodę */ out: P2; /** kierunek płynięcia */ dir: P2; center: P2; /** miejsce na brzegu przy zejściu */ land: P2; landY: number }
export interface Sail { x: number; z: number; yaw: number; v: number; stop: Stop | null; /** sekundy do odpłynięcia albo do następnego przystanku */ left: number; next: Stop }

/** Przystanie istnieją naprawdę; kolejność zgodna z trasą, wszystkie po lewej burcie. */
const DOCKS: { name: string; pl: string; from: P2; dir: P2 }[] = [
  { name: 'Přístaviště Judita', pl: 'Przystań przy moście Karola', from: [189, 2], dir: [0, 1] },
  { name: 'Cihelná', pl: 'Brzeg Malej Strany', from: [6, -220], dir: [0.3, -0.95] },
  { name: 'Dvořákovo nábřeží', pl: 'Przystań pod mostem Čecha', from: [372, -530], dir: [-0.72, 0.69] },
  { name: 'Four Seasons', pl: 'Nabrzeże Starego Miasta', from: [198, -126], dir: [0, 1] },
];
/** Punkty trasy między kolejnymi przystaniami: przęsła mostów i łagodne nawroty. */
const LEGS: P2[][] = [
  [[168, 26], [142, 27], [120, 35], [112, 52], [105, 76], [88, 97], [62, 103], [38, 91], [26, 66], [21, 34], [27, 2], [38, -45], [38, -112], [30, -170]],
  [[36, -262], [72, -292], [98, -308], [108, -335], [128, -390], [172, -465], [224, -535], [276, -592], [322, -632], [362, -640], [388, -622], [388, -594]],
  [[312, -503], [262, -438], [218, -376], [170, -335], [150, -303], [142, -270], [150, -225], [174, -175]],
  [[186, -85], [182, -45]],
];

export class Line {
  readonly stops: Stop[] = []; readonly cycle: number; readonly length: number; readonly path: THREE.Vector3[];
  private readonly legs: { from: number; len: number; time: number }[] = [];
  constructor(world: CollisionWorld) {
    // Krawędź nabrzeża wyznacza mapa: idziemy od brzegu prostopadle, aż zacznie się woda.
    const edge = (p: P2, n: P2): P2 => { let d = 0; while (d < 40 && !world.inRiver(p[0] + n[0] * d, p[1] + n[1] * d)) d += 0.1; return [p[0] + n[0] * d, p[1] + n[1] * d]; };
    const pts: P2[] = [], marks: number[] = [];
    DOCKS.forEach((k, i) => {
      let l = Math.hypot(...k.dir), d: P2 = [k.dir[0] / l, k.dir[1] / l], n: P2 = [-d[1], d[0]];
      const at = (u: number): P2 => [k.from[0] + d[0] * u, k.from[1] + d[1] * u], a = edge(at(-8), n), b = edge(at(8), n);
      l = Math.hypot(b[0] - a[0], b[1] - a[1]); d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; n = [-d[1], d[0]];
      // Najdalej wysunięty fragment brzegu decyduje, jak blisko wolno stanąć.
      const mid: P2 = [(a[0] + b[0]) / 2 - n[0] * 8, (a[1] + b[1]) / 2 - n[1] * 8], reach = Math.max(...[-9, -6, -3, 0, 3, 6, 9].map((u) => { const q: P2 = [mid[0] + d[0] * u, mid[1] + d[1] * u], e = edge(q, n); return Math.hypot(e[0] - q[0], e[1] - q[1]); }));
      const e: P2 = [mid[0] + n[0] * reach, mid[1] + n[1] * reach], off = PONTOON + HULL.beam + 0.12, c: P2 = [e[0] + n[0] * off, e[1] + n[1] * off], stairs = HULL.gate - 3.4;
      const p: P2 = [e[0] + d[0] * stairs - n[0] * 1.3, e[1] + d[1] * stairs - n[1] * 1.3], y = world.groundAt(p[0], p[1], -1e9), land = world.freeSpot(p[0], p[1], y, 0.4);
      this.stops.push({ name: k.name, pl: k.pl, s: 0, edge: e, out: n, dir: d, center: c, land, landY: world.groundAt(land[0], land[1], y) });
      for (const u of [-13, 0, 11]) { if (u === 0) marks.push(pts.length); pts.push([c[0] + d[0] * u + (u ? n[0] * 0.5 : 0), c[1] + d[1] * u + (u ? n[1] * 0.5 : 0)]); }
      pts.push(...LEGS[i]);
    });
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], 0, p[1])), true, 'centripetal'); curve.arcLengthDivisions = 4000;
    this.length = curve.getLength(); this.path = curve.getSpacedPoints(Math.round(this.length * 2)); this.path.pop();
    marks.forEach((m, i) => { const w = new THREE.Vector3(pts[m][0], 0, pts[m][1]); let best = 0; this.path.forEach((q, j) => { if (q.distanceToSquared(w) < this.path[best].distanceToSquared(w)) best = j; }); this.stops[i].s = (best / this.path.length) * this.length; });
    let sum = 0;
    this.stops.forEach((s, i) => { const len = (this.stops[(i + 1) % this.stops.length].s - s.s + this.length) % this.length, time = len / SPEED + SPEED / ACC; this.legs.push({ from: s.s, len, time }); sum += DWELL + time; });
    this.cycle = sum;
  }
  point(s: number): P2 { const n = this.path.length, u = (((s / this.length) % 1) + 1) % 1 * n, i = Math.floor(u) % n, a = this.path[i], b = this.path[(i + 1) % n], f = u - Math.floor(u); return [a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f]; }

  /** Rozkład jest stały: miejsce statku zależy tylko od czasu, więc odstępy nigdy się nie zmieniają. */
  at(t: number): Sail {
    t = ((t % this.cycle) + this.cycle) % this.cycle;
    let i = 0; while (i < this.legs.length - 1 && t >= DWELL + this.legs[i].time) t -= DWELL + this.legs[i++].time;
    const g = this.legs[i], next = this.stops[(i + 1) % this.stops.length], ramp = SPEED / ACC;
    let s = g.from, v = 0, left = DWELL - t, stop: Stop | null = this.stops[i];
    if (t >= DWELL) {
      const u = t - DWELL, w = g.time - u; stop = null; left = w;
      if (u < ramp) { s += (ACC * u * u) / 2; v = ACC * u; } else if (w < ramp) { s += g.len - (ACC * w * w) / 2; v = ACC * w; } else { s += (SPEED * ramp) / 2 + SPEED * (u - ramp); v = SPEED; }
    }
    const [x, z] = this.point(s), a = this.point(s - 7), b = this.point(s + 7);
    return { x, z, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), v, stop, left, next };
  }
  boats(t: number): Sail[] { return Array.from({ length: BOATS }, (_, i) => this.at(t + (i * this.cycle) / BOATS)); }
}

type Body = { x: number; y: number; z: number; yaw: number; heading: number; speed: number; travelled: number };
type V3 = [number, number, number];
/** Gracz jako pasażer: wejście po schodkach, spacer po pokładzie, zejście na brzeg. */
export class Voyage {
  private readonly line: Line; private n = -1; private phase: 'ląd' | 'wsiada' | 'płynie' | 'wysiada' = 'ląd'; private k = 0; private lx = 0; private lz = 0; private yaw = 0; private from: V3 = [0, 0, 0]; private stop: Stop | null = null;
  constructor(line: Line) { this.line = line; }
  get active() { return this.phase !== 'ląd'; }
  get sailing() { return this.phase === 'płynie'; }
  boat(t: number): Sail | null { return this.n < 0 ? null : this.line.at(t + (this.n * this.line.cycle) / BOATS); }
  static bob(t: number, b: Sail) { return Math.sin(t * 0.9 + b.next.s) * 0.025; }
  private near(p: { x: number; y: number; z: number }): Stop | null { return this.line.stops.find((s) => Math.hypot(p.x - s.land[0], p.z - s.land[1]) < 5 && Math.abs(p.y - s.landY) < 1.6) ?? null; }
  canBoard(p: Body, t: number): number | null { const s = this.active ? null : this.near(p); if (!s) return null; const i = this.line.boats(t).findIndex((b) => b.stop === s && b.left > BOARD); return i < 0 ? null : i + 1; }
  /** Ile sekund do najbliższego statku na przystanku, przy którym stoi gracz. */
  wait(p: Body, t: number): { stop: Stop; seconds: number } | null {
    const s = this.active ? null : this.near(p); if (!s) return null;
    for (let u = 0; u < this.line.cycle; u += 1) if (this.line.boats(t + u).some((b) => b.stop === s && b.left > BOARD)) return { stop: s, seconds: u };
    return null;
  }
  board(p: Body, t: number) { const i = this.canBoard(p, t); if (!i) return; this.n = i - 1; this.stop = this.near(p); this.phase = 'wsiada'; this.k = 0; this.from = [p.x, p.y, p.z]; this.yaw = this.boat(t)!.yaw; }
  canLeave(t: number): Stop | null { const b = this.boat(t); return this.sailing && b?.stop && b.left > BOARD ? b.stop : null; }
  leave(t: number) { const s = this.canLeave(t); if (!s) return; this.stop = s; this.phase = 'wysiada'; this.k = 0; this.from = [this.lx, HULL.floor, this.lz]; }
  /** Przerwanie rejsu, gdy gracz przenosi się z menu w inne miejsce. */
  abandon() { this.phase = 'ląd'; this.n = -1; }

  private onDeck(b: Sail, t: number, lx: number, ly: number, lz: number): V3 { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); return [b.x + lx * c + lz * s, ly + Voyage.bob(t, b), b.z - lx * s + lz * c]; }
  /** Droga po schodkach i pomoście, od brzegu do furtki w burcie. */
  private steps(s: Stop): V3[] { const q = (along: number, out: number, y: number): V3 => [s.edge[0] + s.dir[0] * along + s.out[0] * out, y, s.edge[1] + s.dir[1] * along + s.out[1] * out], g = HULL.gate; return [[s.land[0], s.landY, s.land[1]], q(g - 3.4, -0.9, s.landY + 0.16), q(g - 3.4, 0.6, s.landY + CURB), q(g - 0.6, 0.9, 0.78), q(g, PONTOON - 0.3, 0.78)]; }

  update(dt: number, t: number, i: Intent, p: Body) {
    const b = this.boat(t); if (!b) return;
    if (this.phase !== 'płynie') {
      const s = this.stop!, inn = this.onDeck(b, t, 0, HULL.floor, HULL.gate), way = this.steps(s);
      const route = this.phase === 'wsiada' ? [this.from, ...way, inn] : [this.onDeck(b, t, this.from[0], this.from[1], this.from[2]), inn, ...way.reverse()];
      this.k += dt * 2.3; let k = this.k, q = route[route.length - 1], done = true;
      for (let j = 1; j < route.length; j++) { const a = route[j - 1], c = route[j], L = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]); if (k < L) { const f = k / L; q = [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f, a[2] + (c[2] - a[2]) * f]; done = false; break; } k -= L; }
      this.put(p, q, dt); if (!done) return;
      if (this.phase === 'wsiada') { this.phase = 'płynie'; this.lx = 0; this.lz = HULL.gate; this.yaw = b.yaw; } else this.abandon();
      return;
    }
    // Widok skręca razem ze statkiem, a krok liczy się względem pokładu.
    const turn = Math.atan2(Math.sin(b.yaw - this.yaw), Math.cos(b.yaw - this.yaw)); this.yaw = b.yaw; p.yaw += turn; p.heading += turn;
    const L = Math.max(1, Math.hypot(i.forward, i.side)), v = (1.2 * dt) / L, wx = (-Math.sin(p.yaw) * i.forward + Math.cos(p.yaw) * i.side) * v, wz = (-Math.cos(p.yaw) * i.forward - Math.sin(p.yaw) * i.side) * v, c = Math.cos(b.yaw), s = Math.sin(b.yaw), ox = this.lx, oz = this.lz;
    this.lz = Math.max(-4.4, Math.min(4.6, this.lz + wx * s + wz * c));
    // Między ławkami jest wąskie przejście, na dziobie więcej miejsca; do przejścia trzeba trafić.
    const room = this.lz > 2.4 ? Math.min(0.95, 0.95 - (this.lz - 3) * 0.3) : 0.24, x = this.lx + wx * c - wz * s;
    if (this.lz < 2.4 && oz >= 2.4 && Math.abs(ox) > 0.24) this.lz = oz;
    this.lx = Math.max(-room, Math.min(room, x)); if (this.lz < 2.4 && oz < 2.4) this.lx = Math.max(-0.24, Math.min(0.24, this.lx)); else if (this.lz >= 2.4) this.lx = Math.max(-0.95, Math.min(0.95, this.lx));
    const q = this.onDeck(b, t, this.lx, HULL.floor, this.lz), moved = Math.hypot(this.lx - ox, this.lz - oz);
    p.x = q[0]; p.y = q[1]; p.z = q[2]; p.speed = dt > 0 ? moved / dt : 0; p.travelled += moved;
    if (moved > 1e-4) p.heading = Math.atan2(-wx, -wz);
  }
  private put(p: Body, q: V3, dt: number) { const d = Math.hypot(q[0] - p.x, q[2] - p.z); p.speed = dt > 0 ? Math.min(2, d / dt) : 0; p.travelled += d; if (d > 0.005) p.heading = Math.atan2(p.x - q[0], p.z - q[2]); p.x = q[0]; p.y = q[1]; p.z = q[2]; }
}
