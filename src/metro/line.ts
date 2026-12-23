import type { Intent } from '../player/controller.ts';

/**
 * Metro linii A pod Wełtawą: układ dwóch stacji, chodzenie po nich i rozkład pociągów. Bez rysowania.
 * Własny układ metryczny: X wzdłuż torów (wschód dodatni), Z w poprzek, Y od poziomu peronu. Pociągi na zachód jadą po z < 0.
 */
export interface Lane { z: number; dir: -1 | 0 | 1 }
export interface Station { name: string; x: number; depth: number; /** strona schodów: 1 na wschód, -1 na zachód */ out: 1 | -1; nave: [number, number]; gaps: number[]; gap: number; foot: number; top: number; hall: [number, number]; lanes: Lane[] }
export const PLATFORM = 50, EDGE = 8.3, PYLON: [number, number] = [2.9, 5], TRACK = 10, SLOPE = Math.tan(Math.PI / 6), HALL = 13, /** nachylenie schodów z hali na ulicę */ STAIR = 0.56, LANE = 0.55, BELT = 0.9;
/** Wymiary i głębokość według opisu stacji: Staroměstská ma osiem par przejść i krótką nawę, Malostranská cztery pary i nawę dłuższą. */
function station(name: string, x: number, depth: number, out: 1 | -1, half: number, pairs: number, gap: number): Station {
  const nave: [number, number] = [x - half, x + half], step = (half * 2 - 2) / pairs, gaps = Array.from({ length: pairs }, (_, i) => x - half + 1 + step * (i + 0.5)), foot = x + out * (half + 5), top = foot + (out * depth) / SLOPE;
  return { name, x, depth, out, nave, gaps, gap, foot, top, hall: [top + out * 8, 0], lanes: [{ z: -1.75, dir: -1 }, { z: 0, dir: -1 }, { z: 1.75, dir: 1 }] };
}
export const STATIONS: [Station, Station] = [station('Staroměstská', 0, 28, 1, 26, 8, 2.8), station('Malostranská', -620, 32, -1, 34, 4, 4.2)];
export const stationAt = (x: number): Station => STATIONS[x > -310 ? 0 : 1];

type Rect = [number, number, number, number];
/** Podłoga to suma prostokątów; wszystko poza nimi jest ścianą. Ma te same metody, z których korzysta chodzący gość. */
export class MetroWorld {
  private readonly rects: Rect[] = [];
  constructor() {
    const add = (a: number, b: number, z0: number, z1: number) => this.rects.push([Math.min(a, b), Math.max(a, b), z0, z1]);
    for (const s of STATIONS) {
      add(...s.nave, -PYLON[0], PYLON[0]); add(s.foot - s.out * 5.1, s.foot + s.out * 0.1, -2.6, 2.6);
      for (const m of [1, -1]) { add(s.x - PLATFORM, s.x + PLATFORM, Math.min(PYLON[1] * m, EDGE * m), Math.max(PYLON[1] * m, EDGE * m)); for (const g of s.gaps) add(g - s.gap / 2, g + s.gap / 2, Math.min(2.8 * m, 5.1 * m), Math.max(2.8 * m, 5.1 * m)); }
      for (const l of s.lanes) add(s.foot, s.top, l.z - LANE, l.z + LANE);
      add(s.top - s.out * 0.1, s.top + s.out * HALL, -5, 5);
    }
  }
  private open(x: number, z: number): boolean { return this.rects.some((r) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3]); }
  private fits(x: number, z: number, r: number): boolean { for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; if (!this.open(x + Math.cos(a) * r, z + Math.sin(a) * r)) return false; } return true; }
  /** Czwarty argument istnieje dla zgodności z miastem na powierzchni; tu jest promień. */
  blocked(x: number, z: number, r = 0.01): boolean { return !this.fits(x, z, r); }
  /** Peron ciągnie się obok tunelu schodów, więc wznosi się tylko środek. */
  groundAt(x: number, z = 0, _y = 0): number { const s = stationAt(x), u = (x - s.foot) * s.out; if (Math.abs(z) > 4.95 && u < (s.top - s.foot) * s.out) return 0; return Math.max(0, Math.min(s.depth, u * SLOPE)); }
  move(from: [number, number], to: [number, number], _y: number, r: number): [number, number] {
    let [x, z] = from; const n = Math.max(1, Math.ceil(Math.hypot(to[0] - x, to[1] - z) / 0.1)), dx = (to[0] - x) / n, dz = (to[1] - z) / n;
    for (let i = 0; i < n; i++) {
      if (this.fits(x + dx, z + dz, r)) { x += dx; z += dz; continue; }
      if (this.fits(x + dx, z, r)) x += dx; else if (this.fits(x, z + dz, r)) z += dz;
      // Przy wejściu na schody i w przejściu narożnik sam naprowadza na środek.
      else for (const e of [0.03, -0.03]) if (Math.abs(dx) > Math.abs(dz) ? this.fits(x + dx, z + e * 10, r) : this.fits(x + e * 10, z + dz, r)) { if (Math.abs(dx) > Math.abs(dz)) z += e; else x += e; break; }
    }
    return [x, z];
  }
  freeSpot(x: number, z: number, _y: number, r: number): [number, number] {
    for (let d = 0; d < 30; d += 0.2) for (let i = 0, n = Math.max(1, Math.round(d * 12)); i < n; i++) { const a = (i / n) * Math.PI * 2, q: [number, number] = [x + Math.cos(a) * d, z + Math.sin(a) * d]; if (this.fits(q[0], q[1], r)) return q; }
    return [x, z];
  }
  lane(x: number, z: number): { s: Station; l: Lane } | null { const s = stationAt(x), u = (x - s.foot) * s.out, U = (s.top - s.foot) * s.out; if (u < 0 || u > U) return null; const l = s.lanes.find((q) => Math.abs(q.z - z) <= LANE); return l ? { s, l } : null; }
  /** Ruchome schody niosą tego, kto na nich stoi. */
  carry(p: { x: number; y: number; z: number }, dt: number) { const q = this.lane(p.x, p.z); if (!q) return; p.x += q.s.out * q.l.dir * BELT * Math.cos(Math.PI / 6) * dt; p.y = this.groundAt(p.x, p.z); }
}

// Rozkład: w każdą stronę co półtorej minuty, po dwa pociągi naraz na tym odcinku.
export const PERIOD = 90, DWELL = 24, CARS = 5, CAR = 19.4, DOORS = [-7.2, -2.4, 2.4, 7.2];
const V = 16, ACC = 1.1, AWAY = 330, SPAN = STATIONS[0].x - STATIONS[1].x, T_ACC = V / ACC, D_ACC = (V * V) / (2 * ACC), T_AWAY = T_ACC + (AWAY - D_ACC) / V, T_RUN = 2 * T_ACC + (SPAN - 2 * D_ACC) / V, LIFE = 2 * T_AWAY + 2 * DWELL + T_RUN;
export interface Train { id: string; dir: 1 | -1; x: number; v: number; /** 0..1 */ open: number; at: Station | null; /** sekundy do odjazdu, gdy stoi */ left: number; age: number }
/** Pokonana droga i prędkość po czasie t od ruszenia. */
const gain = (t: number): [number, number] => (t < T_ACC ? [(ACC * t * t) / 2, ACC * t] : [D_ACC + V * (t - T_ACC), V]);
function pose(dir: 1 | -1, a: number): Omit<Train, 'id' | 'dir' | 'age'> {
  const first = dir < 0 ? STATIONS[0] : STATIONS[1], last = dir < 0 ? STATIONS[1] : STATIONS[0], halt = (s: Station, t: number) => ({ x: s.x, v: 0, at: s, left: DWELL - t, open: Math.max(0, Math.min(1, (t - 1.2) / 1.4, (DWELL - 2.2 - t) / 1.4)) }), go = (x: number, v: number) => ({ x, v, open: 0, at: null, left: 0 });
  if (a < T_AWAY) { const [d, v] = gain(T_AWAY - a); return go(first.x - dir * d, v); } a -= T_AWAY;
  if (a < DWELL) return halt(first, a); a -= DWELL;
  if (a < T_RUN) { const h = a < T_RUN / 2, [d, v] = gain(h ? a : T_RUN - a); return go(h ? first.x + dir * d : last.x - dir * d, v); } a -= T_RUN;
  if (a < DWELL) return halt(last, a); a -= DWELL;
  const [d, v] = gain(a); return go(last.x + dir * d, v);
}
export function trains(t: number): Train[] {
  const out: Train[] = [];
  for (const dir of [1, -1] as const) { const T = t + (dir > 0 ? 41 : 0); for (let n = Math.floor(T / PERIOD); T - n * PERIOD < LIFE; n--) { const age = T - n * PERIOD; out.push({ id: `${dir}/${n}`, dir, age, ...pose(dir, age) }); } }
  return out;
}
/** Sekundy do najbliższego przyjazdu; zero, gdy pociąg stoi z otwartymi drzwiami. */
export function waitFor(s: Station, dir: 1 | -1, t: number): number {
  const first = (dir < 0) === (s === STATIONS[0]), due = T_AWAY + (first ? 0 : DWELL + T_RUN); let best = Infinity;
  for (const q of trains(t)) if (q.dir === dir) { if (q.at === s) return 0; if (q.age < due) best = Math.min(best, due - q.age); }
  return Number.isFinite(best) ? best : due + PERIOD - ((t + (dir > 0 ? 41 : 0)) % PERIOD);
}

interface Rider { x: number; y: number; z: number; yaw: number; heading: number; speed: number }
/** Jazda w wagonie: gość stoi albo przechadza się między ławkami, a pociąg go niesie. */
export class MetroRide {
  private id: string | null = null; private u = 0; private w = 0; private readonly world: MetroWorld;
  constructor(world: MetroWorld) { this.world = world; }
  get active(): boolean { return this.id !== null; }
  train(t: number): Train | null { return trains(t).find((q) => q.id === this.id) ?? null; }
  /** Pociąg, do którego można teraz wsiąść: stoi, a drzwi są o krok. */
  near(p: { x: number; z: number }, t: number): Train | null {
    if (Math.abs(p.z) < 6.4) return null; const dir = p.z < 0 ? -1 : 1;
    return trains(t).find((q) => q.dir === dir && q.open > 0.8 && this.door(q, p.x).d < 2.6) ?? null;
  }
  private door(q: Train, x: number): { u: number; d: number } { let u = 0, d = Infinity; for (let c = 0; c < CARS; c++) for (const o of DOORS) { const k = (c - (CARS - 1) / 2) * CAR + o, e = Math.abs(q.x + k - x); if (e < d) { d = e; u = k; } } return { u, d }; }
  board(p: Rider, t: number) { const q = this.near(p, t); if (!q) return; this.id = q.id; this.u = this.door(q, p.x).u; this.w = 0; this.put(p, q); }
  canLeave(t: number): boolean { const q = this.train(t); return !!q && q.open > 0.6; }
  leave(p: Rider, t: number) { const q = this.train(t); if (!q || !this.canLeave(t)) return; const k = this.door(q, p.x); this.id = null; [p.x, p.z] = this.world.freeSpot(q.x + k.u, 7.4 * q.dir, 0, 0.35); p.y = 0; }
  abandon() { this.id = null; }
  /** Najbliższa stacja przed pociągiem albo nic, gdy to już ostatnia w tej części miasta. */
  next(t: number): Station | null { const q = this.train(t); if (!q) return null; const last = STATIONS[q.dir < 0 ? 1 : 0], first = STATIONS[q.dir < 0 ? 0 : 1]; if (q.at) return q.at === first ? last : null; return (last.x - q.x) * q.dir > 0 ? ((first.x - q.x) * q.dir > 0 ? first : last) : null; }
  private put(p: Rider, q: Train) { p.x = q.x + this.u; p.y = 0; p.z = q.dir * TRACK + this.w; p.heading = p.yaw; p.speed = 0; }
  update(dt: number, t: number, i: Intent, p: Rider) {
    const q = this.train(t); if (!q) { this.id = null; [p.x, p.z] = this.world.freeSpot(stationAt(p.x).x, 7 * Math.sign(p.z || 1), 0, 0.35); p.y = 0; return; }
    // Na drugiej stacji ostatnia chwila na wyjście: dalej jest już tylko tunel.
    if (q.at && !this.next(t) && q.left < 4.2 && q.open > 0.6) { this.leave(p, t); return; }
    const L = Math.max(1, Math.hypot(i.forward, i.side)), s = Math.sin(p.yaw), c = Math.cos(p.yaw), car = Math.round(this.u / CAR), v = 1.2 * dt;
    // Między wagonami nie ma przejścia, tak jak w prawdziwym 81-71M.
    this.u = Math.max(car * CAR - 8.2, Math.min(car * CAR + 8.2, this.u + ((-s * i.forward + c * i.side) / L) * v)); this.w = Math.max(-0.5, Math.min(0.5, this.w + ((-c * i.forward - s * i.side) / L) * v));
    this.put(p, q);
  }
}
