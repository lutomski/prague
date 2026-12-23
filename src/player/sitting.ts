import type { Seat } from '../life/people.ts';
import { turn } from './controller.ts';

interface Body { x: number; y: number; z: number; yaw: number; pitch: number; heading: number; speed: number }
const DOWN = 0.9, UP = 0.6, EYE = 1.2;
/** Siadanie na krześle i ławce. Wstając, gracz wraca tam, skąd przyszedł, więc nie utknie między stolikami. */
export class Sitting {
  seat: Seat | null = null; eye = EYE; private k = 0; private rising = false; private from = { x: 0, y: 0, z: 0 }; private turning = false; private lastYaw = 0;
  get active(): boolean { return this.seat !== null; }
  get settled(): boolean { return this.active && !this.rising && this.k >= 1; }

  /** Najbliższe wolne miejsce, chętniej z widokiem na ulicę niż na ścianę. */
  near(p: { x: number; y: number; z: number }, seats: Seat[], taken: (s: Seat) => boolean): Seat | null {
    let best: Seat | null = null, d = 9;
    for (const s of seats) { const far = Math.hypot(s.x - p.x, s.z - p.z), e = far - (s.view ?? 0) * 0.4; if (far < 1.6 && e < d && Math.abs(s.y - p.y) < 1 && !taken(s)) { d = e; best = s; } }
    return best;
  }
  sit(p: Body, s: Seat) { this.seat = s; this.k = 0; this.rising = false; this.from = { x: p.x, y: p.y, z: p.z }; this.turning = true; this.lastYaw = p.yaw; }
  stand() { if (this.seat) this.rising = true; }
  abandon() { this.seat = null; }

  update(dt: number, p: Body, standing: number) {
    const s = this.seat; if (!s) return;
    // Ruch myszą od razu przerywa samoczynny obrót.
    if (p.yaw !== this.lastYaw) this.turning = false;
    this.k = this.rising ? Math.max(0, Math.min(1, this.k) - dt / UP) : Math.min(1, this.k + dt / DOWN);
    const e = this.k * this.k * (3 - 2 * this.k), f = this.from;
    p.x = f.x + (s.x - f.x) * e; p.y = f.y + (s.y - f.y) * e; p.z = f.z + (s.z - f.z) * e; p.speed = 0; p.heading = s.yaw + Math.PI; this.eye = standing + (EYE - standing) * e;
    if (this.turning && !this.rising) { p.yaw = turn(p.yaw, s.yaw + Math.PI, 1 - Math.exp(-dt * 5)); if (this.k >= 1 && Math.abs(Math.sin((p.yaw - s.yaw - Math.PI) / 2)) < 0.002) this.turning = false; }
    this.lastYaw = p.yaw;
    if (this.rising && this.k <= 0) { p.x = f.x; p.y = f.y; p.z = f.z; this.seat = null; }
  }
}
