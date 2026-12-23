import type { CityData } from '../data/types.ts';
import { pointInRing, unpack } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import type { Terrain } from './terrain.ts';

/** Pomost mostu: obrys z mapy, oś i profil wysokości. */
export interface Deck { id: number; name: string; ring: P2[]; axis: P2[]; length: number; contains(x: number, z: number): boolean; along(x: number, z: number): number; at(s: number): { p: P2; d: P2 }; height(s: number): number; heightAt(x: number, z: number): number }

/** Osie dużych mostów; oś mostu Karola biegnie przez środki 15 par posągów. */
const AXES: Record<number, P2[]> = {
  119016167: [[-276, -41.8], [-262.3, -36.5], [-235.3, -26.9], [-205.4, -17.9], [-175.4, -10.3], [-145.1, -0.6], [-114.3, 7.4], [-85.3, 15.2], [-55, 20.1], [-24.5, 25.8], [6, 31.3], [35.9, 36.5], [66.5, 41.9], [97.5, 48.6], [126.5, 54.5], [156.3, 62.3], [181.1, 68.2], [213.5, 74.9]],
  166823562: [[31, -337.5], [221.5, -281.5]],
  904148543: [[389, -790], [470, -601]],
};
const RISE: Record<number, number> = { 119016167: 5.8, 166823562: 2.2, 904148543: 2.6 };

export function createDecks(city: CityData, terrain: Terrain): Deck[] {
  return city.bridges.filter((b) => b.id !== 1026639304).map((b) => {
    let ring = unpack(b.o);
    let axis = AXES[b.id];
    if (!axis) {
      // Mała kładka: oś biegnie między środkami dwóch krótszych boków.
      const e = ring.map((p, i) => { const q = ring[(i + 1) % ring.length]; return { m: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as P2, l: Math.hypot(q[0] - p[0], q[1] - p[1]) }; });
      let best: [P2, P2] = [e[0].m, e[1].m], far = 0;
      for (const p of e) for (const q of e) { const d = Math.hypot(p.m[0] - q.m[0], p.m[1] - q.m[1]); if (d > far) { far = d; best = [p.m, q.m]; } }
      axis = best;
    }
    const seg = axis.slice(1).map((q, i) => Math.hypot(q[0] - axis[i][0], q[1] - axis[i][1])), length = seg.reduce((a, c) => a + c, 0);
    const along = (x: number, z: number) => {
      let s = 0, best = Infinity, out = 0;
      seg.forEach((l, i) => {
        const a = axis[i], c = axis[i + 1], t = Math.max(0, Math.min(1, ((x - a[0]) * (c[0] - a[0]) + (z - a[1]) * (c[1] - a[1])) / (l * l)));
        const d = Math.hypot(x - a[0] - (c[0] - a[0]) * t, z - a[1] - (c[1] - a[1]) * t);
        if (d < best) { best = d; out = s + t * l; }
        s += l;
      });
      return out;
    };
    const at = (s: number): { p: P2; d: P2 } => {
      let i = 0;
      while (i < seg.length - 1 && s > seg[i]) s -= seg[i++];
      const a = axis[i], c = axis[i + 1], d: P2 = [(c[0] - a[0]) / seg[i], (c[1] - a[1]) / seg[i]];
      return { p: [a[0] + d[0] * s, a[1] + d[1] * s], d };
    };
    // Trójkątne izbice filarów kończą się pod pomostem: wycinamy ich czubki, zostaje taras nad Kampą.
    if (b.id === 119016167) ring = ring.filter((p) => { const s = along(...p), o = at(s), off = (p[0] - o.p[0]) * -o.d[1] + (p[1] - o.p[1]) * o.d[0]; return off > -8 && (off < (s > 100 && s < 142 ? 11.4 : 8) || s < 25); })
      // Półmetrowe uskoki przy cokołach prostujemy: balustrada idzie wzdłuż węższego z sąsiednich boków.
      .filter((p, _, all) => { const s = along(...p), w = (q: P2) => { const t = along(...q), o = at(t); return (q[0] - o.p[0]) * -o.d[1] + (q[1] - o.p[1]) * o.d[0]; }, me = w(p); return s < 25 || s > 460 || (me > 0 && s > 100 && s < 142) || !all.some((q) => Math.abs(along(...q) - s) < 13 && w(q) * me > 0 && Math.abs(w(q)) < Math.abs(me) - 0.2); });
    const h0 = terrain.heightAt(...axis[0]), h1 = terrain.heightAt(...axis[axis.length - 1]), rise = RISE[b.id] ?? 0.35;
    const height = (s: number) => { const t = Math.max(0, Math.min(1, s / length)); return h0 + (h1 - h0) * t + rise * (1 - Math.abs(2 * t - 1) ** 2.5) + 0.03; };
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    return { id: b.id, name: b.n, ring, axis, length, along, at, height, contains: (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1 && pointInRing(x, z, ring), heightAt: (x, z) => height(along(x, z)) };
  });
}
