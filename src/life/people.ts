import type { View } from '../world/parts.ts';
import { rng } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import type { CollisionWorld } from '../physics/collision.ts';
import { turn } from '../player/controller.ts';
import type { Crowd, Clip, Pose } from './crowd.ts';
import type { WalkGraph } from './walkGraph.ts';

interface Walker extends Pose { edge: number; dir: 1 | -1; t: number; off: number; speed: number; friend: number; dodge: number; pause: number }
export interface Seat { x: number; y: number; z: number; yaw: number }
const NEAR = 25, REACH = 135;

/** Spacerowicze wokół gracza: kto zostanie daleko z tyłu, pojawia się w innej uliczce. */
export class People {
  private readonly walkers: Walker[] = []; private readonly still: Pose[] = []; private readonly r = rng(77);
  private readonly crowd: Crowd; private readonly graph: WalkGraph; private readonly world: CollisionWorld;
  constructor(crowd: Crowd, graph: WalkGraph, world: CollisionWorld, seats: Seat[], groups: { at: P2; n: number; spread: number; look?: P2 }[], count: number, start: P2) {
    this.crowd = crowd; this.graph = graph; this.world = world;
    const r = this.r, who = () => Math.floor(r() * crowd.people.length);
    const pose = (clip: Clip): Pose => ({ who: who(), x: 0, y: 0, z: 0, yaw: r() * 6.28, clip, frame: r() * 30, scale: 0.96 + r() * 0.07, shade: r() });
    for (const s of seats) if (r() < 0.34) { const p = { ...pose('sit'), ...s }; if (/Child/.test(crowd.people[p.who].name)) continue; this.still.push(p); }
    for (const g of groups) for (let i = 0; i < g.n; i++) {
      // Stoją w kółkach po dwoje i troje, zwróceni do siebie albo do zabytku.
      const c: P2 = [g.at[0] + (r() - 0.5) * g.spread, g.at[1] + (r() - 0.5) * g.spread], k = 1 + Math.floor(r() * 3), a0 = r() * 6.28;
      for (let j = 0; j < k; j++) {
        const a = a0 + (j / k) * 6.28, x = c[0] + Math.cos(a) * 0.62, z = c[1] + Math.sin(a) * 0.62, y = world.groundAt(x, z, 1e9);
        if (world.blocked(x, z, y)) continue;
        const f = g.look && r() < 0.7 ? g.look : k > 1 ? c : [c[0] + r() - 0.5, c[1] + r() - 0.5];
        this.still.push({ ...pose(r() < 0.5 ? 'idle' : 'look'), x, y, z, yaw: Math.atan2(f[0] - x, f[1] - z) + (r() - 0.5) * 0.4 });
      }
    }
    for (let i = 0; i < count; i++) { const w: Walker = { ...pose('walk'), edge: 0, dir: 1, t: 0, off: 0, speed: 1, friend: -1, dodge: 0, pause: 0 }; if (i % 3 === 1) w.friend = i - 1; this.walkers.push(w); this.place(w, { x: start[0], z: start[1] }, 3); }
  }

  private place(w: Walker, eye: { x: number; z: number }, min: number) {
    const g = this.graph, r = this.r;
    for (let k = 0; k < 60; k++) {
      const i = Math.floor(r() * g.edges.length), e = g.edges[i], p = g.point(e, 0.5, 0), d = Math.hypot(p.x - eye.x, p.z - eye.z);
      if (d < min || d > REACH - 10 || r() > (e.kind === 'ped' ? 1 : 0.35)) continue;
      w.edge = i; w.dir = r() < 0.5 ? 1 : -1; w.t = r(); w.off = r() * 2 - 1;
      w.clip = r() < 0.55 ? 'stroll' : 'walk'; w.speed = this.crowd.pace(w.who, w.clip as 'walk') * (0.95 + r() * 0.2);
      const q = g.point(e, w.t, 0); w.x = q.x; w.z = q.z; w.y = this.world.groundAt(q.x, q.z, q.y + 0.5);
      const a = g.nodes[e.a], b = g.nodes[e.b]; w.yaw = Math.atan2((b.x - a.x) * w.dir, (b.z - a.z) * w.dir);
      return;
    }
  }

  update(dt: number, eye: View, player: { x: number; z: number }, extra: Pose[]) {
    dt = Math.min(dt, 0.1);
    const g = this.graph, c = this.crowd;
    c.begin();
    for (const p of extra) c.draw(p, eye);
    for (const p of this.still) { p.frame += dt * (p.clip === 'sit' ? 1.2 : 2.8); c.draw(p, eye); }
    this.walkers.forEach((w, i) => {
      const lead = w.friend >= 0 ? this.walkers[w.friend] : null;
      if (lead) {
        // Para idzie ramię w ramię.
        const s = Math.cos(lead.yaw) * 0.72, q = -Math.sin(lead.yaw) * 0.72;
        w.clip = lead.clip; w.y = lead.y; w.yaw = lead.yaw;
        const px = w.x, pz = w.z, k = Math.hypot(lead.x + s - w.x, lead.z + q - w.z) > 4 ? 1 : 1 - Math.exp(-dt * 5);
        w.x += (lead.x + s - w.x) * k; w.z += (lead.z + q - w.z) * k;
        if (this.world.blocked(w.x, w.z, w.y)) { w.x = lead.x; w.z = lead.z; }
        w.frame += ((k === 1 ? 0 : Math.hypot(w.x - px, w.z - pz)) / c.pace(w.who, w.clip as 'walk')) * 30;
        c.draw(w, eye); return;
      }
      const far = Math.hypot(w.x - eye.x, w.z - eye.z);
      if (far > REACH) { this.place(w, eye, i % 4 ? 60 : 40); }
      const e = g.edges[w.edge], step = w.speed * dt;
      w.t += (w.dir * step) / e.len;
      if (w.t > 1 || w.t < 0) { const over = (w.t > 1 ? w.t - 1 : -w.t) * e.len, n = g.next(w.edge, w.dir, this.r); if (n.dir !== w.dir) w.off *= -1; w.edge = n.edge; w.dir = n.dir; w.t = n.dir > 0 ? Math.min(1, over / g.edges[n.edge].len) : 1 - Math.min(1, over / g.edges[n.edge].len); }
      const q = g.edges[w.edge], p = g.point(q, w.t, q.clear * w.off);
      // Ustępują drogi graczowi, odchylając się w bok.
      let tx = p.x, tz = p.z; const dx = tx - player.x, dz = tz - player.z, d = Math.hypot(dx, dz) || 1;
      if (d < 1.7) { const k = (1.7 - d) * 0.9, sx = -dz / d, sz = dx / d; tx += (dx / d) * k * 0.6 + sx * k; tz += (dz / d) * k * 0.6 + sz * k; }
      const k = 1 - Math.exp(-dt * 3.2), px = w.x, pz = w.z;
      let mx = (tx - w.x) * k, mz = (tz - w.z) * k; const L = Math.hypot(mx, mz), cap = w.speed * 1.6 * dt;
      if (L > cap) { mx *= cap / L; mz *= cap / L; }
      if (!this.world.blocked(w.x + mx, w.z + mz, w.y)) { w.x += mx; w.z += mz; } else { w.x += (p.x - w.x) * k * 0.3; w.z += (p.z - w.z) * k * 0.3; }
      const moved = Math.hypot(w.x - px, w.z - pz);
      if (moved > 0.0015) w.yaw = turn(w.yaw, Math.atan2(w.x - px, w.z - pz), 1 - Math.exp(-dt * 5));
      const gy = this.world.groundAt(w.x, w.z, w.y + 0.5); w.y += (gy - w.y) * (far < NEAR ? 1 - Math.exp(-dt * 12) : 1);
      w.frame += (moved / c.pace(w.who, w.clip as 'walk')) * 30;
      c.draw(w, eye);
    });
    c.end();
  }
}
