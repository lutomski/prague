import type { Car, CarTraffic } from './cars.ts';
import type { Stop, TramRide, TramTraffic } from './tramline.ts';

/** To, czego potrzebuje pasażer: tramwaj albo autobus. */
type Ridden = NonNullable<TramRide['tram']>;
export type Rideable = ConstructorParameters<typeof TramRide>[0];
/** Autobus widziany oczami pasażera. */
export class BusCar implements Ridden {
  readonly car: Car; constructor(car: Car) { this.car = car; }
  get type() { return this.car.bus!.kind; } get line() { return this.car.bus!.line; } get s() { return this.car.s; } get v() { return this.car.v; }
  get open(): number { return this.car.bus!.open; } get at(): Stop | null { return this.car.bus!.at; } get next(): number { return this.car.bus!.next; } get wait(): number { return this.car.bus!.wait; }
}
export class BusStopper {
  private readonly traffic: CarTraffic; private readonly seen = new WeakMap<Car, BusCar>();
  constructor(traffic: CarTraffic) { this.traffic = traffic; }
  get trams(): BusCar[] { return this.traffic.cars.filter((c) => c.bus).map((c) => this.seen.get(c) ?? this.seen.set(c, new BusCar(c)).get(c)!); }
  /** Środek nadwozia, z którego liczą się wszystkie miejsca w środku. */
  middle(b: BusCar): { x: number; y: number; z: number; yaw: number; pitch: number; steer: number } { const q = this.traffic.pose(b.car), t = b.car.type, f = t.nose + t.base / 2 - t.len / 2; return { ...q, x: q.x + Math.sin(q.yaw) * f, y: q.y - Math.sin(q.pitch) * f, z: q.z + Math.cos(q.yaw) * f }; }
  inside(b: BusCar, u: number, side: number) { const p = this.middle(b), f = b.type.len / 2 - u; return { x: p.x + Math.sin(p.yaw) * f - Math.cos(p.yaw) * side, y: p.y - Math.sin(p.pitch) * f + b.type.floor, z: p.z + Math.cos(p.yaw) * f + Math.sin(p.yaw) * side, yaw: p.yaw }; }
  door(b: BusCar, i: number) { return this.inside(b, b.type.doors[i], b.type.half + 0.75); }
  /** Za ile sekund i jaki autobus podjedzie na przystanek obok gracza. */
  soon(p: { x: number; z: number }): { ref: string; to: string; seconds: number } | null {
    let best: { ref: string; to: string; seconds: number } | null = null;
    for (const b of this.trams) for (const s of b.line.stops.slice(b.next)) { if (s.s < b.s + 1 || s.s - b.s > 900) continue; const path = b.car.path, u = s.s - 2; if (Math.hypot(path.x(u) - p.x, path.z(u) - p.z) > 10) continue; const between = b.line.stops.filter((q) => q.s > b.s && q.s < s.s).length, seconds = (s.s - b.s) / 6.2 + between * 14 + Math.max(0, b.wait); if (!best || seconds < best.seconds) best = { ref: b.line.ref, to: b.line.to, seconds }; }
    return best;
  }
}
/** Jeden sposób wsiadania do tramwajów i autobusów. */
export function joinRides(trams: TramTraffic, buses: BusStopper): Rideable {
  type T = Parameters<TramTraffic['door']>[0];
  return { get trams() { return [...trams.trams, ...buses.trams]; }, door: (t, i) => (t instanceof BusCar ? buses.door(t, i) : trams.door(t as T, i)), inside: (t, u, side) => (t instanceof BusCar ? buses.inside(t, u, side) : trams.inside(t as T, u, side)) };
}
