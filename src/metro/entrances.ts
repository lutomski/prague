import type { CityData } from '../data/types.ts';
import type { CollisionWorld } from '../physics/collision.ts';

export interface Entrance { x: number; z: number; station: string }
/** Zejścia z ulicy na dwie stacje, przez które prowadzi przejazd. Położenie pochodzi z OpenStreetMap. */
export function entrances(city: CityData, world: CollisionWorld): Entrance[] {
  const out: Entrance[] = [];
  for (const [x0, z0] of city.metro) {
    if (x0 > 700 || out.some((e) => Math.hypot(e.x - x0, e.z - z0) < 9)) continue;
    const y = world.groundAt(x0, z0, 1e9), [x, z] = world.freeSpot(x0, z0, y, 0.6); out.push({ x, z, station: x > 0 ? 'Staroměstská' : 'Malostranská' });
  }
  return out;
}
/** Kierunek z najdłuższym wolnym widokiem, żeby po wyjściu nie stać twarzą do ściany. */
export function openView(world: Pick<CollisionWorld, 'blocked'>, x: number, z: number, y: number): number {
  let best = 0, far = -1;
  for (let k = 0; k < 24; k++) { const yaw = (k / 24) * Math.PI * 2; let d = 1; while (d < 60 && !world.blocked(x - Math.sin(yaw) * d, z - Math.cos(yaw) * d, y + 1)) d += 1; if (d > far) { far = d; best = yaw; } }
  return best;
}
/** Zejście w zasięgu ręki albo nic. */
export const entranceNear = (list: Entrance[], x: number, z: number): Entrance | null => list.find((e) => Math.hypot(e.x - x, e.z - z) < 3.4) ?? null;
