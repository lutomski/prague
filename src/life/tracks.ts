import type { CityData } from '../data/types.ts';
import { unpack } from '../data/geo.ts';

const CELL = 6;
/** Szybkie pytanie, jak daleko do osi najbliższego toru tramwajowego. */
export class Tracks {
  private readonly cells = new Map<string, number[]>();
  constructor(city: Pick<CityData, 'trams'>) {
    for (const t of city.trams) { const l = unpack(t); for (let i = 0; i + 1 < l.length; i++) {
      const [ax, az] = l[i], [bx, bz] = l[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 3) || 1, put = new Set<string>();
      for (let k = 0; k <= n; k++) for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) put.add(`${Math.floor((ax + ((bx - ax) * k) / n) / CELL) + u},${Math.floor((az + ((bz - az) * k) / n) / CELL) + v}`);
      for (const k of put) (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push(ax, az, bx, bz);
    } }
  }
  /** Odległość w metrach, dokładna do 6 m; dalej nieskończoność. */
  distance(x: number, z: number): number {
    const l = this.cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`); let b = Infinity; if (!l) return b;
    for (let i = 0; i < l.length; i += 4) { const dx = l[i + 2] - l[i], dz = l[i + 3] - l[i + 1], t = Math.max(0, Math.min(1, ((x - l[i]) * dx + (z - l[i + 1]) * dz) / (dx * dx + dz * dz || 1))); b = Math.min(b, Math.hypot(l[i] + dx * t - x, l[i + 1] + dz * t - z)); }
    return b;
  }
}
