/** Miejsca postojowe na prawdziwych obrysach z mapy: auta równolegle, prostopadle albo skosem do krawężnika. */
import { pointInRing } from '../src/data/geo.ts';
import type { P2 } from '../src/data/geo.ts';

export interface Lot { ring: P2[]; orientation?: string }
const HALF_L = 2.35, HALF_W = 0.95;
const corners = (x: number, z: number, yaw: number, l: number, w: number): P2[] => { const s = Math.sin(yaw), c = Math.cos(yaw); return [[1, 1], [1, -1], [-1, -1], [-1, 1], [0, 1], [0, -1]].map(([a, b]) => [x + s * l * a + c * w * b, z + c * l * a - s * w * b]); };
/** Zwraca [x, z, kąt] każdego miejsca; auto patrzy w stronę (sin, cos) kąta. */
export function slots(lots: Lot[], r: () => number): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (const lot of lots) {
    const R = lot.ring, n = R.length, len = R.map((p, i) => Math.hypot(R[(i + 1) % n][0] - p[0], R[(i + 1) % n][1] - p[1])), P = len.reduce((a, b) => a + b, 0); let A = 0; R.forEach((p, i) => { const q = R[(i + 1) % n]; A += (p[0] * q[1] - q[0] * p[1]) / 2; });
    const sign = A > 0 ? 1 : -1; let D = 2; for (let k = 0; k < 8; k++) D = Math.abs(A) / Math.max(1, P / 2 - D);
    const kind = lot.orientation ?? (D < 3.4 ? 'parallel' : 'perpendicular'), turn = kind === 'parallel' ? 0 : kind === 'diagonal' ? Math.PI / 3.4 : Math.PI / 2, step = kind === 'parallel' ? 5.7 : kind === 'diagonal' ? 3.2 : 2.55, deep = kind === 'parallel' ? 1.05 : Math.min(D / 2, 2.6), mine: [number, number, number][] = [];
    for (const i of [...R.keys()].sort((a, b) => len[b] - len[a])) {
      if (len[i] < (kind === 'parallel' ? 4.6 : 2.4)) continue; const p = R[i], q = R[(i + 1) % n], ux = (q[0] - p[0]) / len[i], uz = (q[1] - p[1]) / len[i], nx = -uz * sign, nz = ux * sign, fit = Math.max(1, Math.floor(len[i] / step)), pad = (len[i] - fit * step) / 2;
      for (let k = 0; k < fit; k++) {
        const s = pad + (k + 0.5) * step, x = p[0] + ux * s + nx * deep, z = p[1] + uz * s + nz * deep, along = Math.atan2(ux, uz), into = Math.atan2(nx, nz), d = Math.atan2(Math.sin(into - along), Math.cos(into - along)), yaw = along + Math.sign(d) * turn;
        if (!corners(x, z, yaw, HALF_L - 0.45, HALF_W - 0.35).every((c) => pointInRing(c[0], c[1], R))) continue;
        if (mine.some((m) => { const dx = x - m[0], dz = z - m[1], a = Math.abs(dx * Math.sin(m[2]) + dz * Math.cos(m[2])), b = Math.abs(dx * Math.cos(m[2]) - dz * Math.sin(m[2])); return a < 2 * HALF_L + 0.4 && b < 2 * HALF_W + 0.25; })) continue;
        mine.push([x, z, yaw + (kind !== 'parallel' && r() < 0.3 ? Math.PI : 0)]);
      }
    }
    out.push(...mine);
  }
  return out;
}
