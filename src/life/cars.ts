import type { CityData } from '../data/types.ts';
import { unpack } from '../data/geo.ts';
import { rng } from '../data/geo.ts';
import { seen } from '../world/parts.ts';
import type { View } from '../world/parts.ts';
import { BUSES, FLEET } from './carTypes.ts';
import type { CarType, Frame } from './carTypes.ts';
import { Path, findGates } from './tramline.ts';
import type { Gate, Stop, Sweep, TramType } from './tramline.ts';

/** Ruch samochodowy po prawdziwych ulicach. Bez grafiki, więc cały kwadrans da się przejechać w teście. */
type BusLine = CityData['buses'][number];
/** Autobus na linii: przystanek, na którym stoi, i otwarcie drzwi 0..1. */
export interface OnLine { line: BusLine; kind: TramType; open: number; at: Stop | null; wait: number; next: number }
export interface Car { id: number; bus: OnLine | null; type: Frame & Partial<CarType>; paint: number; run: number; path: Path; /** przedni zderzak, metry trasy */ s: number; v: number; brake: boolean; still: number; held: Gate[]; ask: Gate | null; asked: number; free: boolean; polite: number }
/** Pieszy; `cross`: jest na przejściu, więc auto czeka, aż zejdzie. */
export interface OnFoot { x: number; z: number; cross?: boolean }
export interface Step { hour: number; walkers: readonly OnFoot[]; trams: readonly Sweep[]; eye: View | null }

const LANE = 1.6, FULL = 34, GO = 1.9, BRAKE = 2.4, STAND = 1.6, VIEW = 135, DWELL = 13, HEADWAY = 250;
const busHours = (h: number) => h >= 5 && h < 23.8;
/** Ile aut jest w mieście o danej godzinie, 0..1. */
export function busy(h: number): number { return h < 5 ? 0.18 : h < 7 ? 0.18 + (h - 5) * 0.41 : h < 19 ? 1 : h < 23 ? 1 - (h - 19) * 0.17 : 0.32 - (h - 23) * 0.14; }

export class CarTraffic {
  readonly cars: Car[] = []; readonly paths: Path[]; readonly gates: Gate[][]; nearest = Infinity;
  private readonly clash = new Map<string, boolean>(); private readonly speed: Float32Array[]; private readonly r = rng(8128); private t = 0; private count = 0; private next = 0; private running = true; private hour: number; private readonly lines: BusLine[]; private readonly first: number; private readonly due: number[];
  constructor(drives: CityData['drives'], ground: (x: number, z: number) => number, hour: number, lines: BusLine[] = []) {
    this.lines = lines; this.first = drives.length; this.due = lines.map((_, i) => (i * 67) % 110); drives = [...drives, ...lines];
    this.hour = hour; this.paths = drives.map((d) => new Path(unpack(d.p), ground, { top: 13, side: 1.7, least: 2.6 }));
    this.speed = drives.map((d) => { const n = d.p.length / 2, a = new Float32Array(n); for (let i = 0; i < d.v.length; i += 2) a.fill(d.v[i + 1] / 3.6, d.v[i]); return a; });
    this.gates = findGates(this.paths, 9); this.fill();
  }
  get on(): boolean { return this.running; }
  set on(v: boolean) { if (v === this.running) return; this.running = v; if (v) this.fill(); else for (const c of [...this.cars]) if (!c.bus) this.cars.splice(this.cars.indexOf(c), 1); }
  /** Linie z gotowym torem jazdy, do stawiania słupków. */
  get busRuns(): { ref: string; to: string; stops: Stop[]; path: Path }[] { return this.lines.map((l, k) => ({ ref: l.ref, to: l.to, stops: l.stops, path: this.paths[this.first + k] })); }
  /** Autobus do sprawdzania samej trasy. */
  probe(k: number): Car { return this.make(this.first + k, 0); }
  /** Rozjazd bez widza, żeby auta były już w całym mieście. */
  private fill() { const step: Step = { hour: this.hour, walkers: [], trams: [], eye: null }; this.next = 0; for (let i = 0; i < 1400; i++) this.update(0.2, step); }

  /** Punkt trasy `u` metrów za przednim zderzakiem; ujemne leżą przed nim. */
  private at(c: Car, u: number): [number, number] { return [c.path.x(c.s - u), c.path.z(c.s - u)]; }
  body(c: Car): [number, number][] { const L = c.type.len, n = Math.ceil(L / 1.5), out: [number, number][] = []; for (let i = 0; i <= n; i++) out.push(this.at(c, 0.7 + ((L - 1.4) * i) / n)); return out; }
  pose(c: Car): { x: number; y: number; z: number; yaw: number; pitch: number; steer: number } {
    const p = c.path, f = c.s - c.type.nose, b = f - c.type.base, x0 = p.x(b), z0 = p.z(b), y0 = p.y(b), dx = p.x(f) - x0, dz = p.z(f) - z0, dy = p.y(f) - y0, yaw = Math.atan2(dx, dz), h = Math.atan2(p.x(f + 1) - p.x(f - 0.5), p.z(f + 1) - p.z(f - 0.5)), d = h - yaw;
    // Środek modelu leży w połowie rozstawu osi.
    return { x: x0 + dx / 2, y: y0 + dy / 2, z: z0 + dz / 2, yaw, pitch: -Math.atan2(dy, Math.hypot(dx, dz) || 1), steer: Math.max(-0.6, Math.min(0.6, Math.atan2(Math.sin(d), Math.cos(d)) * 1.6)) };
  }
  /** Punkty, które widzi motorniczy. */
  obstacles(): { x: number; z: number }[] { return this.cars.flatMap((c) => this.body(c).map(([x, z]) => ({ x, z }))); }

  private hidden(eye: View | null, x: number, z: number): boolean { return !eye || Math.hypot(x - eye.x, z - eye.z) > VIEW || !seen(eye, x, z, 40); }
  private limit(c: Car): number { const a = this.speed[c.run], ahead = Math.min(a.length - 1, Math.floor((c.s + c.v * 1.2) / 2)), now = Math.min(a.length - 1, Math.floor(c.s / 2)); return Math.min(c.path.limit(c.s), a[now], a[ahead]) * c.type.pace; }

  /** Miejsce przed zderzakiem: metry do przeszkody i czy to ktoś na przejściu. */
  private room(c: Car, reach: number, step: Step, others: { c: Car; b: [number, number][] }[]): number {
    const P: [number, number, number][] = []; for (let d = 0; d <= reach; d += 1.5) P.push([c.path.x(c.s + d), c.path.z(c.s + d), d]); const [hx, hz] = P[0]; let best = Infinity;
    const meet = (x: number, z: number, r: number, keep = 0) => { for (const [a, b, d] of P) { if (d - keep >= best) return; const q = Math.hypot(a - x, b - z); if (q < r) { best = Math.max(0, d - Math.sqrt(Math.max(0, r * r - q * q)) * 0.6 - keep); return; } } };
    for (const o of others) { if (o.c === c) continue; const m = o.b[o.b.length >> 1]; if (Math.hypot(m[0] - hx, m[1] - hz) > reach + 6) continue; for (const [x, z] of o.b) { const fx = P[1][0] - hx, fz = P[1][1] - hz; if ((x - hx) * fx + (z - hz) * fz > 0) meet(x, z, LANE + 0.15); } }
    let waits = false; for (const w of step.walkers) { if (Math.hypot(w.x - hx, w.z - hz) > reach + 4) continue; const was = best; meet(w.x, w.z, 1.45, 1); if (w.cross && c.polite < 18) { meet(w.x, w.z, 3.1, 1.6); if (best < was) waits = true; } } c.polite = waits ? c.polite + 0.1 : Math.max(0, c.polite - 0.02);
    let mine: [number, number][] | null = null;
    for (const t of step.trams) {
      if (Math.hypot(t.x - hx, t.z - hz) > reach + t.r) continue; mine ??= this.body(c); const inside = t.pts.some((q) => q.u < 0 && mine!.some(([x, z]) => Math.hypot(q.x - x, q.z - z) < 2.35));
      for (const q of t.pts) for (const [a, b, d] of P) { if (d >= best) break; if (Math.hypot(a - q.x, b - q.z) > 2.3) continue;
        const i = Math.min(P.length - 2, Math.round(d / 1.5)), h = Math.atan2(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
        // Tramwaj jadący za autem tym samym torem hamuje sam; przed nadjeżdżającym w poprzek auto czeka.
        if (q.u < 0 && (inside || Math.cos(h - q.h) > 0.8)) break; best = Math.max(0, d - 1.4); break; }
    }
    return best;
  }

  private clashes(a: Gate, b: Gate): boolean {
    const key = `${a.run}:${a.a}|${b.run}:${b.a}`, known = this.clash.get(key); if (known !== undefined) return known; const p = this.paths[a.run], q = this.paths[b.run]; let hit = false;
    // Ten sam wjazd i ten sam pas to jazda jeden za drugim.
    for (let u = a.a; u <= a.b && !hit; u += 2) for (let v = b.a; v <= b.b; v += 2) if (Math.hypot(p.x(u) - q.x(v), p.z(u) - q.z(v)) < 2.3) { const g = Math.atan2(p.x(u + 2) - p.x(u - 2), p.z(u + 2) - p.z(u - 2)) - Math.atan2(q.x(v + 2) - q.x(v - 2), q.z(v + 2) - q.z(v - 2)); if (Math.cos(g) < 0.985 || Math.hypot(p.x(a.a) - q.x(b.a), p.z(a.a) - q.z(b.a)) > 1.2) { hit = true; break; } }
    this.clash.set(key, hit); return hit;
  }
  /** Czy `o` stoi, bo tuż przed nim jest `c`: wtedy nie ruszy, dopóki `c` nie odjedzie. */
  private behind(o: Car, c: Car, b: [number, number][]): boolean { if (o.v > 0.1) return false; for (let d = 0.5; d < 9; d += 1.5) { const x = o.path.x(o.s + d), z = o.path.z(o.s + d); if (b.some(([p, q]) => Math.hypot(p - x, q - z) < LANE)) return true; } return false; }
  /** Wjazd na skrzyżowanie: nikt nie jedzie w poprzek, a za skrzyżowaniem jest miejsce na całe auto. */
  private enter(c: Car, g: Gate, others: { c: Car; b: [number, number][] }[]): boolean {
    if (c.ask !== g) { c.ask = g; c.asked = this.t; } const p = c.path, end = Math.min(p.len, g.b + c.type.len + 2.5), mx = p.x((g.a + end) / 2), mz = p.z((g.a + end) / 2); c.free = true;
    for (const o of others) { if (o.c === c || o.c.v > 3 && o.c.held.length) continue; const m = o.b[o.b.length >> 1]; if (Math.hypot(m[0] - mx, m[1] - mz) > (end - g.a) / 2 + 6) continue; for (const [x, z] of o.b) for (let d = Math.max(g.a, c.s + 1); d <= end && c.free; d += 1.5) if (Math.hypot(p.x(d) - x, p.z(d) - z) < LANE) c.free = false; if (!c.free) return false; }
    let mine: [number, number][] | null = null; for (const { c: o } of others) { if (o === c) continue; if (o.held.some((h) => h.zone === g.zone && this.clashes(g, h)) && !this.behind(o, c, (mine ??= this.body(c)))) return false; if (o.ask?.zone === g.zone && o.free && (o.asked < c.asked || (o.asked === c.asked && o.id < c.id)) && this.clashes(g, o.ask)) return false; }
    c.held.push(g); c.ask = null; return true;
  }

  /** Długi pojazd nie zmieści się między bliskimi skrzyżowaniami, więc zajmuje je razem albo czeka przed pierwszym. */
  private enterAll(c: Car, g: Gate, others: { c: Car; b: [number, number][] }[]): boolean {
    if (!c.bus) return this.enter(c, g, others); const row = [g], all = this.gates[c.run], since = c.ask ? c.asked : this.t, had = c.held.length;
    for (let i = all.indexOf(g) + 1; i < all.length && all[i].a - row[row.length - 1].b < c.type.len + 3; i++) row.push(all[i]);
    for (const q of row) if (!this.enter(c, q, others)) { c.held.length = had; c.ask = row[0]; c.asked = since; return false; } return true;
  }
  private make(run: number, s: number): Car {
    const line = this.lines[run - this.first], b = line && BUSES[line.ref === '194' ? 'midi' : 'bus'];
    return { id: this.count, bus: line ? { line, kind: b.kind, open: 0, at: null, wait: 0, next: Math.max(0, line.stops.findIndex((q) => q.s > s)) } : null, type: b ?? FLEET[0], paint: this.r(), run, path: this.paths[run], s, v: 5, brake: false, still: 0, held: [], ask: null, asked: 0, free: false, polite: 0 };
  }
  /** Autobus wjeżdża według rozkładu, gdy początek trasy jest pusty i niewidoczny. */
  private dispatch(eye: View | null, others: { c: Car; b: [number, number][] }[]) {
    this.lines.forEach((l, k) => {
      if (this.t < this.due[k]) return; const run = this.first + k, path = this.paths[run], c = this.make(run, BUSES[l.ref === '194' ? 'midi' : 'bus'].len + 0.5), b = this.body(c);
      if (b.some(([x, z]) => !this.hidden(eye, x, z)) || others.some((o) => o.b.some(([x, z]) => b.some(([a, e]) => Math.hypot(a - x, e - z) < 6) || Math.hypot(x - path.x(c.s + 6), z - path.z(c.s + 6)) < 6)) || this.gates[run].some((g) => g.a <= c.s + 6 && !this.enter(c, g, others))) { this.due[k] = this.t + 2; return; }
      this.due[k] = this.t + HEADWAY + this.r() * 60; this.count++; this.cars.push(c); others.push({ c, b });
    });
  }
  private spawn(eye: View | null, others: { c: Car; b: [number, number][] }[]) {
    const run = Math.floor(this.r() * this.first), path = this.paths[run], last = this.cars.slice(-3); let k = Math.floor(this.r() * FLEET.length); if (last.some((c) => c.type === FLEET[k])) k = Math.floor(this.r() * FLEET.length); const type = FLEET[k], s = type.len + 0.5;
    if (!this.hidden(eye, path.x(s), path.z(s)) || others.some((o) => o.b.some(([x, z]) => Math.hypot(x - path.x(s), z - path.z(s)) < 13 || Math.hypot(x - path.x(1), z - path.z(1)) < 8))) return;
    const c: Car = { ...this.make(run, s), type }; if (this.gates[run].some((g) => g.a <= s + 6 && !this.enter(c, g, others))) return;
    this.count++; this.cars.push(c); others.push({ c, b: this.body(c) });
  }

  update(dt: number, step: Step) {
    this.hour = step.hour; this.nearest = Infinity; if (!this.running && !this.lines.length) return; dt = Math.min(dt, 0.2); this.t += dt; const others = this.cars.map((c) => ({ c, b: this.body(c) }));
    if (busHours(step.hour)) this.dispatch(step.eye, others);
    if (this.running && this.first && this.t > this.next && this.cars.reduce((n, c) => n + (c.bus ? 0 : 1), 0) < FULL * busy(step.hour)) { this.next = this.t + 0.8 + this.r() * 2.4; this.spawn(step.eye, others); }
    for (const c of [...this.cars]) {
      const p = c.path; if (c.held.length) c.held = c.held.filter((g) => g.b > c.s - c.type.len);
      const B = c.bus; if (B?.at) { B.wait -= dt; const goal = B.wait > 2.2 && B.wait < DWELL - 0.8 ? 1 : 0; B.open += Math.max(-dt / 1.2, Math.min(dt / 1.2, goal - B.open)); if (B.wait <= 0) { B.at = null; B.open = 0; B.next++; } }
      const call = B?.line.stops[B.next], halt = call ? Math.max(0, call.s - c.s) : Infinity;
      if (B?.at) { c.ask = null; c.v = 0; c.brake = true; c.still = 0; if (step.eye) { const [x, z] = this.at(c, c.type.len / 2); this.nearest = Math.min(this.nearest, Math.hypot(x - step.eye.x, z - step.eye.z) + 14); } continue; }
      if (call && c.ask && call.s < c.ask.a) c.ask = null;
      const reach = (c.v * c.v) / (2 * BRAKE) + 7 + c.v, gate = this.gates[c.run].find((g) => g.b > c.s && !c.held.includes(g)), stop = gate && gate.a - c.s < reach + 3 && !(halt < gate.a - c.s) && !this.enterAll(c, gate, others) ? Math.max(0, gate.a - 0.8 - c.s) : Infinity, gap = this.room(c, reach, step, others), end = p.len - 0.3 - c.s;
      const want = Math.min(this.limit(c), Math.sqrt(2 * BRAKE * 0.75 * Math.max(0, gap - STAND)), Math.sqrt(2 * BRAKE * 0.75 * stop), halt < 0.25 ? 0 : Math.max(0.35, Math.sqrt(2 * BRAKE * 0.42 * halt))), was = c.v;
      c.v = want < c.v ? Math.max(want, c.v - (gap < 5 ? 6.5 : BRAKE * 1.5) * dt) : Math.min(want, c.v + GO * c.type.pace * dt); if (c.v < 0.03 && want < 0.06) c.v = 0; c.brake = c.v < was - 0.4 * dt || c.v < 0.05; c.s += Math.min(c.v * dt, Math.max(0, end)); c.still = c.v < 0.1 ? c.still + dt : 0; if (B && call && call.s - c.s < 0.3) { B.at = call; B.wait = DWELL; c.v = 0; }
      const [x, z] = this.at(c, c.type.len / 2); if (step.eye) this.nearest = Math.min(this.nearest, Math.hypot(x - step.eye.x, z - step.eye.z) + Math.max(0, 14 - c.v * 5));
      // Kto dojechał albo utknął na dobre, znika tylko poza wzrokiem.
      if ((end < 1 || c.still > 80) && this.hidden(step.eye, x, z)) this.cars.splice(this.cars.indexOf(c), 1);
    }
  }
}
