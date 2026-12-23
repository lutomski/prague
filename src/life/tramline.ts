import type { CityData } from '../data/types.ts';
import { unpack } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import type { CollisionWorld } from '../physics/collision.ts';
import type { Intent } from '../player/controller.ts';

/** Ruch tramwajów po prawdziwych trasach linii. Bez grafiki, więc cały dzień da się przejechać w teście. */
type Line = CityData['lines'][number];
export interface Stop { n: string; s: number }
/** Człon wagonu: od `from` do `to` metrów za czołem, oparty na torze w punktach `a` i `b`. */
export interface Section { from: number; to: number; a: number; b: number; mid?: boolean }
export interface TramType { name: '15T' | 'T3' | 'bus' | 'midi'; len: number; sections: Section[]; /** Środki drzwi, metry za czołem; wszystkie po prawej. */ doors: number[]; floor: number; /** Gdzie wolno chodzić. */ walk: [number, number]; half: number }
export const TYPES: Record<'15T' | 'T3', TramType> = {
  '15T': { name: '15T', len: 31.4, sections: [{ from: 0, to: 11.3, a: 2.7, b: 11.45 }, { from: 11.6, to: 19.8, a: 11.45, b: 19.95, mid: true }, { from: 20.1, to: 31.4, a: 19.95, b: 28.7 }], doors: [5, 9.2, 13.6, 17.8, 22.2, 26.4], floor: 0.42, walk: [2.6, 30.4], half: 1.23 },
  T3: { name: 'T3', len: 29.2, sections: [{ from: 0, to: 14, a: 3.8, b: 10.2 }, { from: 15.2, to: 29.2, a: 19, b: 25.4 }], doors: [1.75, 7, 12.25, 16.95, 22.2, 27.45], floor: 0.88, walk: [2.2, 13.2], half: 1.25 },
};
/** Linię 23 i historyczne obsługują klasyczne Tatry T3, dwójkę czasem też; resztę Škoda 15T. */
const typeOf = (ref: string, n: number): TramType => (/^(23|41|42)$/.test(ref) || (ref === '2' && n % 2) ? TYPES.T3 : TYPES['15T']);

const GRID = 2, TOP = 10.5, GO = 0.95, BRAKE = 1.1, DWELL = 19, NARROW = 2.25;
export class Path {
  readonly len: number; private readonly xs: Float32Array; private readonly ys: Float32Array; private readonly zs: Float32Array; private readonly lim: Float32Array;
  constructor(pts: P2[], ground: (x: number, z: number) => number, rule = { top: TOP, side: 0.8, least: 3.2 }) {
    const acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); this.len = acc[acc.length - 1];
    const n = Math.floor(this.len / GRID) + 2; this.xs = new Float32Array(n); this.ys = new Float32Array(n); this.zs = new Float32Array(n); this.lim = new Float32Array(n);
    for (let i = 0, k = 0; i < n; i++) { const s = Math.min(this.len, i * GRID); while (k < pts.length - 2 && acc[k + 1] < s) k++; const u = (s - acc[k]) / (acc[k + 1] - acc[k] || 1); this.xs[i] = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * u; this.zs[i] = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * u; }
    // Tory na mapie to łamana; dwa wygładzenia zdejmują szarpnięcia na wierzchołkach.
    for (let r = 0; r < 2; r++) for (const a of [this.xs, this.zs]) { const c = a.slice(); for (let i = 1; i < n - 1; i++) a[i] = (c[i - 1] + 2 * c[i] + c[i + 1]) / 4; }
    for (let i = 0; i < n; i++) this.ys[i] = ground(this.xs[i], this.zs[i]);
    for (let r = 0; r < 4; r++) { const c = this.ys.slice(); for (let i = 1; i < n - 1; i++) this.ys[i] = (c[i - 1] + 2 * c[i] + c[i + 1]) / 4; }
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 4), b = Math.min(n - 1, i + 4), h = (p: number, q: number) => Math.atan2(this.xs[q] - this.xs[p], this.zs[q] - this.zs[p]), d = h(i, b) - h(a, i), turn = b > i && a < i ? Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / ((b - a) * GRID * 0.5) : 0; this.lim[i] = Math.max(rule.least, Math.min(rule.top, Math.sqrt(rule.side / Math.max(turn, 1e-3)))); }
    for (let i = n - 2; i >= 0; i--) this.lim[i] = Math.min(this.lim[i], Math.sqrt(this.lim[i + 1] ** 2 + 2 * rule.side * GRID));
  }
  private get(a: Float32Array, s: number) { const k = Math.max(0, Math.min(this.len, s)) / GRID, i = Math.min(a.length - 2, Math.floor(k)); return a[i] + (a[i + 1] - a[i]) * (k - i); }
  x(s: number) { return this.get(this.xs, s); } y(s: number) { return this.get(this.ys, s); } z(s: number) { return this.get(this.zs, s); } limit(s: number) { return this.get(this.lim, s); }
}

/** Przejazd linii przez skrzyżowanie torów: od `a` do `b` metrów trasy. */
export interface Gate { zone: number; run: number; a: number; b: number }
const APRON = 12, CLEAR = 38;
/** Szuka miejsc, gdzie tory różnych linii się przecinają, schodzą albo rozchodzą, i łączy bliskie w jedno skrzyżowanie. */
export function findGates(paths: Path[], clear = CLEAR): Gate[][] {
  const S = paths.map((p) => { const out: { x: number; z: number; h: number }[] = []; for (let d = 0; d <= p.len; d += GRID) out.push({ x: p.x(d), z: p.z(d), h: Math.atan2(p.x(d + 2) - p.x(d - 2), p.z(d + 2) - p.z(d - 2)) }); return out; });
  const cell = new Map<number, [number, number][]>(), key = (i: number, j: number) => i * 100003 + j;
  S.forEach((l, k) => l.forEach((q, i) => { const c = key(Math.floor(q.x / 3), Math.floor(q.z / 3)), v = cell.get(c); if (v) v.push([k, i]); else cell.set(c, [[k, i]]); }));
  const hot: { x: number; z: number }[] = [], seen = new Set<number>();
  S.forEach((l, k) => { for (const q of l) {
    const ci = Math.floor(q.x / 3), cj = Math.floor(q.z / 3), spot = key(Math.round(q.x / 2), Math.round(q.z / 2)); if (seen.has(spot)) continue;
    search: for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const [m, n] of cell.get(key(i, j)) ?? []) {
      if (m === k) continue; const o = S[m][n], dx = o.x - q.x, dz = o.z - q.z; if (dx * dx + dz * dz > NARROW * NARROW) continue;
      // Ten sam tor w tę samą stronę to zwykła jazda jeden za drugim.
      if (Math.cos(o.h - q.h) > 0.985 && Math.abs(dx * Math.cos(q.h) - dz * Math.sin(q.h)) < 0.4) continue;
      seen.add(spot); hot.push({ x: q.x, z: q.z }); break search;
    }
  } });
  const up = hot.map((_, i) => i), root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, near = new Map<number, number[]>();
  hot.forEach((q, i) => { const a = Math.floor(q.x / APRON), b = Math.floor(q.z / APRON); for (let u = a - 1; u <= a + 1; u++) for (let v = b - 1; v <= b + 1; v++) for (const j of near.get(key(u, v)) ?? []) if (Math.hypot(hot[j].x - q.x, hot[j].z - q.z) < APRON) up[root(i)] = root(j); const c = key(a, b); near.set(c, [...(near.get(c) ?? []), i]); });
  const label = S.map((l) => l.map((q) => { const a = Math.floor(q.x / APRON), b = Math.floor(q.z / APRON); for (let u = a - 1; u <= a + 1; u++) for (let v = b - 1; v <= b + 1; v++) for (const j of near.get(key(u, v)) ?? []) if (Math.hypot(hot[j].x - q.x, hot[j].z - q.z) < APRON) return j; return -1; }));
  // Gdy między skrzyżowaniami nie zmieści się tramwaj, trzeba je przejechać za jednym razem.
  for (const l of label) { let last = -1, at = -1e9; l.forEach((j, i) => { if (j < 0) return; if (last >= 0 && (i - at) * GRID < clear) up[root(j)] = root(last); last = j; at = i; }); }
  return label.map((l, run) => { const out: Gate[] = []; l.forEach((j, i) => { if (j < 0) return; const g = out[out.length - 1]; if (g && i * GRID - g.b < clear) g.b = i * GRID; else out.push({ zone: root(j), run, a: i * GRID, b: i * GRID }); }); return out; });
}

/** Tramwaj widziany przez kierowców: punkty wagonu i drogi, którą zaraz zajmie (`u` ujemne), z kierunkiem jazdy. */
export interface Sweep { x: number; z: number; r: number; pts: { x: number; z: number; h: number; u: number }[] }
export interface TramCar { id: number; line: Line & { path: Path }; type: TramType; s: number; v: number; /** Otwarcie drzwi 0..1. */ open: number; at: Stop | null; wait: number; next: number; rang: boolean; blocked: number; /** Wjechał od początku trasy, a nie przy starcie gry. */ born: boolean; /** Zajęte skrzyżowania i to, na które czeka. */ held: Gate[]; ask: Gate | null; asked: number; free: boolean }
export const onDuty = (ref: string, hour: number): boolean => { const night = hour >= 0.4 && hour < 4.6; return /^9\d$/.test(ref) ? night : /^4[12]$/.test(ref) ? hour >= 10 && hour < 18 : !night; };
const HEADWAY = (ref: string) => (/^4/.test(ref) ? 1100 : /^9/.test(ref) ? 600 : ref === '22' ? 780 : 480);

export class TramTraffic {
  readonly trams: TramCar[] = []; nearest = Infinity; ring: ((d: number) => void) | null = null;
  readonly runs: (Line & { path: Path })[]; readonly gates: Gate[][]; private readonly clash = new Map<string, boolean>(); private readonly due: number[]; private count = 0; private t = 0;
  constructor(lines: Line[], ground: (x: number, z: number) => number, hour: number) {
    this.runs = lines.map((l) => ({ ...l, path: new Path(unpack(l.p), ground) }));
    this.gates = findGates(this.runs.map((l) => l.path));
    this.due = this.runs.map((l, i) => ((i * 0.618034) % 1) * HEADWAY(l.ref));
    // Rozjazd przed startem gry, żeby tramwaje były już w mieście.
    for (let i = 0; i < 2600; i++) this.update(0.25, hour, []); for (const t of this.trams) t.born = false;
  }
  /** Punkt toru `u` metrów za czołem; ujemne wartości leżą przed nim. */
  point(t: TramCar, u: number): [number, number, number] { const p = t.line.path; return [p.x(t.s - u), p.z(t.s - u), p.y(t.s - u)]; }
  body(t: TramCar): [number, number, number][] { const out: [number, number, number][] = []; for (let u = 0; u <= t.type.len + 0.1; u += t.type.len / 8) out.push(this.point(t, u)); return out; }
  pose(t: TramCar, c: Section): { x: number; y: number; z: number; yaw: number; pitch: number } {
    const a = this.point(t, c.a), b = this.point(t, c.b), L = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, k = ((c.from + c.to) / 2 - c.a) / (c.b - c.a);
    return { x: a[0] + (b[0] - a[0]) * k, y: a[2] + (b[2] - a[2]) * k, z: a[1] + (b[1] - a[1]) * k, yaw: Math.atan2(a[0] - b[0], a[1] - b[1]), pitch: -Math.atan2(a[2] - b[2], L) };
  }
  /** Miejsce w wagonie: metry za czołem i w bok (dodatnie w prawo). */
  inside(t: TramCar, u: number, side: number): { x: number; y: number; z: number; yaw: number } {
    const c = t.type.sections.find((q) => u <= q.to + 0.2) ?? t.type.sections[t.type.sections.length - 1], p = this.pose(t, c), f = (c.from + c.to) / 2 - u;
    return { x: p.x + Math.sin(p.yaw) * f - Math.cos(p.yaw) * side, y: p.y - Math.sin(p.pitch) * f + t.type.floor, z: p.z + Math.cos(p.yaw) * f + Math.sin(p.yaw) * side, yaw: p.yaw };
  }
  door(t: TramCar, i: number) { return this.inside(t, t.type.doors[i], t.type.half + 0.75); }

  /** Jak daleko przed czołem droga jest wolna. */
  private room(t: TramCar, reach: number, walkers: { x: number; z: number }[], cars: { x: number; z: number }[]): { d: number; person: boolean } {
    const my: [number, number, number][] = []; for (let d = 0; d <= reach; d += 2) my.push([t.line.path.x(t.s + d), t.line.path.z(t.s + d), d]);
    let best = Infinity, person = false; const [hx, hz] = my[0];
    for (const w of walkers) if (Math.hypot(w.x - hx, w.z - hz) < reach + 4) for (const [x, z, d] of my) if (d < best && Math.hypot(w.x - x, w.z - z) < 1.9) { best = d; person = true; }
    for (const w of cars) if (Math.hypot(w.x - hx, w.z - hz) < reach + 4) for (const [x, z, d] of my) if (d < best && Math.hypot(w.x - x, w.z - z) < 1.9) { best = d; person = false; }
    for (const o of this.trams) {
      if (o === t) continue; const c = this.point(o, o.type.len / 2); if (Math.hypot(c[0] - hx, c[1] - hz) > reach + 50) continue;
      for (let u = 0; u <= o.type.len; u += 2) { const x = o.line.path.x(o.s - u), z = o.line.path.z(o.s - u); for (const [a, b, d] of my) { if (d >= best) break; if (Math.hypot(a - x, b - z) < NARROW) { best = d; person = false; break; } } }
    }
    return { d: best, person };
  }

  /** Czy przejazdy się wykluczają. Wjazd z tego samego toru to jazda za sobą, nie kolizja. */
  private clashes(a: Gate, b: Gate): boolean {
    const key = `${a.run}:${a.a}|${b.run}:${b.a}`, known = this.clash.get(key); if (known !== undefined) return known;
    const p = this.runs[a.run].path, q = this.runs[b.run].path; let hit = false;
    if (Math.hypot(p.x(a.a) - q.x(b.a), p.z(a.a) - q.z(b.a)) > 2.2 || Math.hypot(p.x(a.a + 4) - q.x(b.a + 4), p.z(a.a + 4) - q.z(b.a + 4)) > 2.2) for (let u = a.a; u <= a.b && !hit; u += GRID) for (let v = b.a; v <= b.b; v += GRID) if (Math.hypot(p.x(u) - q.x(v), p.z(u) - q.z(v)) < NARROW + 0.5) { hit = true; break; }
    this.clash.set(key, hit); return hit;
  }
  /** Zajmuje skrzyżowanie, gdy nikt nie jedzie w poprzek i za skrzyżowaniem jest miejsce na cały tramwaj. */
  private enter(t: TramCar, g: Gate): boolean {
    if (t.ask !== g) { t.ask = g; t.asked = this.t; }
    const p = t.line.path, end = Math.min(p.len, g.b + t.type.len + 5); t.free = true;
    for (const o of this.trams) {
      if (o === t) continue; const c = this.point(o, o.type.len / 2); if (Math.hypot(c[0] - p.x((g.a + end) / 2), c[1] - p.z((g.a + end) / 2)) > (end - g.a) / 2 + o.type.len) continue;
      for (let u = 0; u <= o.type.len && t.free; u += 2) { const x = o.line.path.x(o.s - u), z = o.line.path.z(o.s - u); for (let d = Math.max(g.a, t.s); d <= end; d += GRID) if (Math.hypot(p.x(d) - x, p.z(d) - z) < NARROW) { t.free = false; break; } }
      if (!t.free) return false;
    }
    for (const o of this.trams) { if (o === t) continue; if (o.held.some((h) => h.zone === g.zone && this.clashes(g, h))) return false; if (o.ask?.zone === g.zone && o.free && (o.asked < t.asked || (o.asked === t.asked && o.id < t.id)) && this.clashes(g, o.ask)) return false; }
    t.held.push(g); t.ask = null; return true;
  }

  /** Co tramwaje zajmują i zaraz zajmą; na przystanku droga przed czołem jest wolna aż do odjazdu. */
  sweeps(): Sweep[] { return this.trams.map((t) => { const far = t.wait > 3 ? 1 : 9 + t.v * 3.6, pts: Sweep['pts'] = [], c = this.point(t, t.type.len / 2); for (let u = -far; u <= t.type.len; u += 1.8) { const [x, z] = this.point(t, u), q = this.point(t, u + 1), w = this.point(t, u - 1); pts.push({ x, z, u, h: Math.atan2(w[0] - q[0], w[1] - q[1]) }); } return { x: c[0], z: c[1], r: t.type.len / 2 + far, pts }; }); }

  update(dt: number, hour: number, walkers: { x: number; z: number }[], cars: { x: number; z: number }[] = []) {
    dt = Math.min(dt, 0.25); this.t += dt; this.nearest = Infinity;
    this.runs.forEach((l, i) => {
      if (this.t < this.due[i]) return; if (!onDuty(l.ref, hour)) { this.due[i] = this.t + 20 + (i * 7) % 60; return; }
      const type = typeOf(l.ref, this.count), t: TramCar = { id: this.count, line: l, type, s: type.len + 1, v: 6, open: 0, at: null, wait: 0, next: 0, rang: false, blocked: 0, born: true, held: [], ask: null, asked: 0, free: false };
      const mine = this.body(t); if (this.trams.some((o) => { const b = this.body(o); return mine.some((p) => b.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 14)); })) return;
      if (this.gates[i].some((g) => g.a <= t.s + 4 && !this.enter(t, g))) return;
      this.count++; this.trams.push(t); this.due[i] = this.t + HEADWAY(l.ref);
    });
    for (const t of [...this.trams]) {
      const l = t.line, p = l.path; if (t.held.length) t.held = t.held.filter((g) => g.b > t.s - t.type.len);
      if (t.wait > 0) {
        t.wait -= dt; t.v = 0; const goal = t.wait > 2.2 && t.wait < DWELL - 0.8 ? 1 : 0; t.open += Math.max(-dt / 1.3, Math.min(dt / 1.3, goal - t.open));
        if (t.wait <= 0) { t.at = null; t.open = 0; t.next++; }
      } else {
        const stop = t.line.stops[t.next], reach = (t.v * t.v) / (2 * BRAKE) + 11, gate = this.gates[this.runs.indexOf(l)].find((g) => g.b > t.s && !t.held.includes(g)), line = gate && gate.a - t.s < reach + 6 && !this.enter(t, gate) ? Math.max(0, gate.a - 1 - t.s) : Infinity, gap = this.room(t, reach, walkers, cars), left = stop ? stop.s - t.s : Infinity;
        if (gap.person && !t.rang) { t.rang = true; const q = this.point(t, 0), w = walkers[0]; this.ring?.(w ? Math.hypot(w.x - q[0], w.z - q[1]) : 0); } if (!gap.person) t.rang = false;
        const want = Math.min(p.limit(t.s), Math.sqrt(2 * BRAKE * 0.85 * Math.max(0, gap.d - 4.5)), Math.sqrt(2 * BRAKE * 0.85 * line), Math.sqrt(2 * 0.8 * Math.max(0, left)) + 0.12);
        t.v = want < t.v ? Math.max(want, t.v - (gap.d < 8 ? 3.2 : BRAKE * 1.6) * dt) : Math.min(want, t.v + GO * dt); if (gap.d < 3) t.v = 0;
        t.s += t.v * dt; t.blocked = t.v < 0.05 ? t.blocked + dt : 0;
        if (stop && stop.s - t.s < 0.15) { t.at = stop; t.wait = DWELL; t.v = 0; }
        if (t.s >= p.len - 0.5) { this.trams.splice(this.trams.indexOf(t), 1); continue; }
      }
      if (walkers[0]) { const c = this.point(t, t.type.len / 2); this.nearest = Math.min(this.nearest, Math.max(0, Math.hypot(c[0] - walkers[0].x, c[1] - walkers[0].z) - t.type.len * 0.35)); }
    }
  }
}

interface Rider { x: number; y: number; z: number; yaw: number; heading: number; speed: number }
/** Przejażdżka: wsiadanie przez otwarte drzwi, chodzenie po wagonie, wysiadanie na przystanku. */
/** Pojazd z drzwiami i przystankami, do którego można wsiąść. */
export interface Ridden { readonly type: TramType; readonly line: { ref: string; to: string; stops: Stop[] }; readonly s: number; readonly v: number; readonly open: number; readonly at: Stop | null; readonly wait: number; readonly next: number }
interface Rides { readonly trams: readonly Ridden[]; door(t: Ridden, i: number): { x: number; z: number }; inside(t: Ridden, u: number, side: number): { x: number; y: number; z: number; yaw: number } }
export class TramRide {
  tram: Ridden | null = null; private u = 0; private side = 0; private last = 0; private readonly traffic: Rides; private readonly world: CollisionWorld;
  constructor(traffic: Rides, world: CollisionWorld) { this.traffic = traffic; this.world = world; }
  get active(): boolean { return this.tram !== null; }
  private doorNear(t: Ridden, x: number, z: number): { i: number; d: number } { let i = 0, d = Infinity; t.type.doors.forEach((u, k) => { if (u < t.type.walk[0] - 1 || u > t.type.walk[1]) return; const q = this.traffic.door(t, k), e = Math.hypot(q.x - x, q.z - z); if (e < d) { d = e; i = k; } }); return { i, d }; }
  near(p: { x: number; y: number; z: number }): Ridden | null { return this.traffic.trams.find((t) => t.open > 0.8 && this.doorNear(t, p.x, p.z).d < 2.2) ?? null; }
  board(p: Rider, t: Ridden) { this.tram = t; this.u = Math.max(t.type.walk[0], t.type.doors[this.doorNear(t, p.x, p.z).i]); this.side = 0.25; this.last = this.traffic.inside(t, this.u, 0).yaw; this.put(p); }
  canLeave(): boolean { return !!this.tram && this.tram.open > 0.6; }
  leave(p: Rider) {
    const t = this.tram; if (!t || !this.canLeave()) return; const q = this.traffic.door(t, this.doorNear(t, p.x, p.z).i), y = this.world.groundAt(q.x, q.z, p.y);
    [p.x, p.z] = this.world.freeSpot(q.x, q.z, y, 0.35); p.y = this.world.groundAt(p.x, p.z, y); this.tram = null;
  }
  abandon() { this.tram = null; }
  /** Następny przystanek albo nic, gdy za ostatnim w okolicy trzeba już wysiąść. */
  next(): Stop | null { const t = this.tram; return t ? (t.line.stops[t.at ? t.next + 1 : t.next] ?? null) : null; }
  private put(p: Rider) { const q = this.traffic.inside(this.tram!, this.u, this.side), turn = Math.atan2(Math.sin(q.yaw - this.last), Math.cos(q.yaw - this.last)); p.x = q.x; p.y = q.y; p.z = q.z; p.yaw += turn; p.heading = p.yaw; p.speed = 0; this.last = q.yaw; }
  update(dt: number, i: Intent, p: Rider) {
    const t = this.tram; if (!t) return;
    if (!this.traffic.trams.includes(t)) { this.tram = null; return; }
    // Na ostatnim przystanku w okolicy wysiadka tuż przed zamknięciem drzwi.
    if (t.at && !this.next() && t.wait < 3.2 && this.canLeave()) { this.leave(p); return; }
    const L = Math.max(1, Math.hypot(i.forward, i.side)), a = p.yaw - this.last, f = (-Math.cos(a) * i.forward - Math.sin(a) * i.side) / L, r = (Math.sin(a) * i.forward - Math.cos(a) * i.side) / L;
    this.u = Math.max(t.type.walk[0], Math.min(t.type.walk[1], this.u - f * 1.1 * dt)); this.side = Math.max(-0.35, Math.min(0.35, this.side + r * 1.1 * dt)); this.put(p);
  }
}
