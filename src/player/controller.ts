import type { CollisionWorld } from '../physics/collision.ts';

export type Ground = Pick<CollisionWorld, 'groundAt' | 'move' | 'freeSpot'>;
export interface Intent { forward: number; side: number; fast: boolean }
export interface ParkedBike { x: number; z: number; y: number; yaw: number }
const WALK = 1.5, RUN = 3.2, RIDE = 7, MAX_DT = 0.1;

export class Player {
  x: number; z: number; y: number;
  /** Kierunek patrzenia; 0 to północ (-Z), rośnie w lewo jak obrót kamery. */
  yaw = 0; pitch = 0;
  /** Kierunek ciała albo roweru. */
  heading = 0;
  speed = 0; lean = 0; mode: 'walk' | 'bike' = 'walk';
  /** Droga przebyta łącznie: napędza kroki i obrót kół. */
  travelled = 0;
  private vx = 0; private vz = 0;
  /** Miasto albo podziemie: oba mają te same trzy metody. */
  world: Ground;
  constructor(world: Ground, x: number, z: number) { this.world = world; this.x = x; this.z = z; this.y = world.groundAt(x, z, -1e9); }

  mount(bike?: ParkedBike) {
    this.mode = 'bike'; this.speed = 0; this.vx = this.vz = 0;
    if (bike) { this.x = bike.x; this.z = bike.z; this.y = this.world.groundAt(bike.x, bike.z, bike.y); this.heading = this.yaw = bike.yaw; } else this.heading = this.yaw;
  }
  dismount(): ParkedBike {
    const bike = { x: this.x, z: this.z, y: this.y, yaw: this.heading };
    const [x, z] = this.world.freeSpot(this.x - Math.cos(this.heading) * 0.8, this.z + Math.sin(this.heading) * 0.8, this.y, 0.35, [this.x, this.z]);
    this.x = x; this.z = z; this.y = this.world.groundAt(x, z, this.y);
    this.mode = 'walk'; this.speed = this.lean = this.vx = this.vz = 0;
    return bike;
  }

  update(dt: number, i: Intent) {
    dt = Math.min(dt, MAX_DT);
    const px = this.x, pz = this.z;
    let tx: number, tz: number, r = 0.35;
    if (this.mode === 'walk') {
      const L = Math.max(1, Math.hypot(i.forward, i.side)), v = i.fast ? RUN : WALK, s = Math.sin(this.yaw), c = Math.cos(this.yaw), k = 1 - Math.exp(-dt * 9);
      this.vx += (((-s * i.forward + c * i.side) / L) * v - this.vx) * k; this.vz += (((-c * i.forward - s * i.side) / L) * v - this.vz) * k;
      tx = this.vx * dt; tz = this.vz * dt;
      if (Math.hypot(this.vx, this.vz) > 0.15) this.heading = turn(this.heading, Math.atan2(-this.vx, -this.vz), 1 - Math.exp(-dt * 10));
    } else {
      const a = i.forward > 0 ? (i.fast ? 3 : 2) * (1 - (this.speed / RIDE) ** 3) : i.forward < 0 ? (this.speed > 0 ? -5 : -1) : -0.28 * Math.sign(this.speed) - this.speed * 0.05;
      this.speed = Math.max(-1, Math.min(RIDE, this.speed + a * dt));
      if (!i.forward && Math.abs(this.speed) < 0.05) this.speed = 0;
      // Im szybciej, tym łagodniejszy skręt.
      const rate = -i.side * Math.min(1, Math.abs(this.speed) / 1.2) * (2.1 / (1 + Math.abs(this.speed) * 0.28)) * Math.sign(this.speed || 1);
      this.heading += rate * dt; this.yaw += rate * dt;
      this.lean += (rate * this.speed * 0.045 - this.lean) * (1 - Math.exp(-dt * 6));
      tx = -Math.sin(this.heading) * this.speed * dt; tz = -Math.cos(this.heading) * this.speed * dt; r = 0.5;
    }
    [this.x, this.z] = this.world.move([this.x, this.z], [this.x + tx, this.z + tz], this.y, r);
    const real = Math.hypot(this.x - px, this.z - pz), want = Math.hypot(tx, tz);
    if (this.mode === 'walk') this.speed = dt > 0 ? real / dt : 0;
    else if (want > 1e-4 && real < want * 0.6) this.speed *= Math.max(0, 1 - dt * 8);
    this.travelled += real;
    const g = this.world.groundAt(this.x, this.z, this.y);
    this.y += (g - this.y) * (Math.abs(g - this.y) > 1.2 ? 1 : 1 - Math.exp(-dt * 14));
  }
}
export function turn(a: number, b: number, k: number): number { const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; }
