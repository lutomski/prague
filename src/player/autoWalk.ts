import type { WalkGraph, Spot } from '../life/walkGraph.ts';
import type { P2 } from '../data/geo.ts';
import { turn } from './controller.ts';
import type { Intent, Player } from './controller.ts';

/** Przystanki trasy spacerowej tam i z powrotem. */
export const STOPS: P2[] = [[745, -40], [186, 70], [-30, 27], [-305, -48.5], [-540, -120]];
/** Spokojny spacer bez sterowania: idzie między przystankami i rozgląda się dookoła. */
export class AutoWalk {
  active = false;
  private path: Spot[] = []; private i = 0; private stop_ = 0; private dir = 1; private t = 0; private stuck = 0; private best = Infinity;
  /** Węzły, do których nie udało się dojść; trasa je omija. */
  private readonly avoid = new Set<number>(); private fails = 0; private back = 0;
  /** Prawda, gdy spacer skończył się sam, bo stąd nie ma drogi. */
  lost = false;
  /** Prawda, gdy spacer stanął u celu podanego w `to`. */
  arrived = false; private goal: P2 | null = null;
  private readonly graph: WalkGraph;
  constructor(graph: WalkGraph) { this.graph = graph; }
  /** Prowadzi do jednego miejsca i tam staje. */
  to(p: Player, goal: P2) { this.reset(goal); this.plan(p); }
  private reset(goal: P2 | null) {
    this.goal = goal; this.active = true; this.lost = this.arrived = false; this.stuck = this.fails = this.back = 0; this.avoid.clear(); this.best = Infinity; this.t = 0;
  }
  start(p: Player) {
    this.reset(null);
    const d = STOPS.map((s) => Math.hypot(s[0] - p.x, s[1] - p.z)), k = d.indexOf(Math.min(...d));
    this.dir = k === STOPS.length - 1 ? -1 : this.dir; if (k === 0) this.dir = 1;
    this.stop_ = d[k] > 30 ? k : k + this.dir; this.plan(p);
  }
  stop() { this.active = false; }
  private plan(p: Player) {
    const goal = this.goal ?? STOPS[this.stop_]; this.path = this.graph.route([p.x, p.z], goal, p.y, this.avoid); this.i = 0; this.best = Infinity; this.t = 0;
    if (!this.path.length) { this.avoid.clear(); this.path = this.graph.route([p.x, p.z], goal, p.y); }
    // Ostatnie kroki z ulicy prosto do miejsca, z którego się ogląda.
    if (this.goal) { const e = this.path[this.path.length - 1] ?? p, last = this.graph.straight(e, goal); if (last) this.path.push(last); else if (!this.path.length) { this.active = false; this.lost = true; } }
  }
  steer(p: Player, dt: number): Intent {
    if (!this.active) return { forward: 0, side: 0, fast: false };
    const reach = p.mode === 'bike' ? 2.6 : 1.1;
    while (this.i < this.path.length && Math.hypot(this.path[this.i].x - p.x, this.path[this.i].z - p.z) < reach && Math.abs(this.path[this.i].y - p.y) < 3) { this.i++; this.best = Infinity; this.t = 0; }
    if (this.goal && this.i >= this.path.length) { this.active = false; this.arrived = true; return { forward: 0, side: 0, fast: false }; }
    if (this.i >= this.path.length) { this.stop_ += this.dir; if (this.stop_ >= STOPS.length || this.stop_ < 0) { this.dir *= -1; this.stop_ += this.dir * 2; } this.fails = 0; this.avoid.clear(); this.plan(p); return { forward: 0, side: 0, fast: false }; }
    // Utknięcie: najpierw odejście w bok, potem nowa trasa z pominięciem węzła, do którego nie ma dojścia.
    const left = Math.hypot(this.path[this.i].x - p.x, this.path[this.i].z - p.z); this.t += dt;
    if (left < this.best - 0.5) { this.best = left; this.t = this.stuck = 0; }
    if (this.t > 3) {
      this.t = 0; this.best = left;
      this.stuck++; this.back = p.mode === 'bike' ? 1.6 : 0;
      if (this.stuck > 1) { const n = this.path[this.i].n; if (n !== undefined) this.avoid.add(n); this.stuck = 0; if (++this.fails > 12) { this.active = false; this.lost = true; return { forward: 0, side: 0, fast: false }; } this.plan(p); }
    }
    const g = this.path[this.i], want = Math.atan2(p.x - g.x, p.z - g.z) + (this.stuck ? Math.sin(this.stuck * 2.1) * 1.1 : 0);
    if (p.mode === 'walk') { p.yaw = turn(p.yaw, want, 1 - Math.exp(-dt * 2.6)); return { forward: Math.cos(turn(p.yaw, want, 1) - p.yaw) > 0.2 ? 1 : 0, side: 0, fast: false }; }
    const d = turn(0, want - p.heading, 1);
    // Rower pod ścianą cofa się i skręca, bo w miejscu nie zawróci.
    if (this.back > 0) { this.back -= dt; return { forward: -1, side: p.speed < 0 ? Math.max(-1, Math.min(1, d * 2.2)) : 0, fast: false }; }
    return { forward: Math.abs(d) > 0.7 ? (p.speed > 1.4 ? -1 : 0.5) : p.speed < 4.2 ? 1 : 0, side: Math.max(-1, Math.min(1, -d * 2.2)), fast: false };
  }
}
