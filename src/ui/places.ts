import type { CityData } from '../data/types.ts';
import { unpack } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';

export interface Place { name: string; pl: string; at: P2; r: number; look?: P2 }
const METRO: P2 = [364.4, -187.1];
export const PLACES: Place[] = [
  { name: 'Staroměstské náměstí', pl: 'Rynek Staromiejski', at: [745, -40], r: 62, look: [820, -90] },
  { name: 'Orloj', pl: 'Zegar astronomiczny', at: [698, -9], r: 17, look: [693, -22] },
  { name: 'Křižovnické náměstí', pl: 'Przed mostem Karola', at: [232, 76], r: 28, look: [186, 70] },
  { name: 'Karlův most', pl: 'Most Karola', at: [120, 55], r: 0, look: [-740, -455] },
  { name: 'Kampa', pl: 'Wyspa pod mostem', at: [-172, 24], r: 60, look: [-150, 90] },
  { name: 'Malostranské náměstí', pl: 'Rynek Małej Strany', at: [-482, -150], r: 75, look: [-545, -128] },
  { name: 'Přístaviště Judita', pl: 'Rejs po Wełtawie', at: [187, 4], r: 11, look: [120, 0] },
  { name: 'Metro Staroměstská', pl: 'Metrem pod Wełtawą', at: METRO, r: 7 },
  { name: 'Katedrála sv. Víta', pl: 'Hradczany', at: [-735, -392], r: 75, look: [-765, -450] },
];

/** Nazwa miejsca: znany punkt albo najbliższa podpisana ulica. */
export class PlaceFinder {
  private readonly streets: { n: string; l: P2[] }[]; private readonly deck: (x: number, z: number) => boolean;
  constructor(city: CityData, deck: (x: number, z: number) => boolean) { this.deck = deck; this.streets = city.roads.filter((r) => r.n && !/most/.test(r.n)).map((r) => ({ n: r.n!, l: unpack(r.p) })); }
  at(x: number, z: number): { name: string; pl: string } | null {
    if (this.deck(x, z)) return PLACES[3];
    const p = PLACES.filter((q) => Math.hypot(q.at[0] - x, q.at[1] - z) < q.r).sort((a, b) => a.r - b.r)[0];
    if (p) return p;
    let d = 13, n = '';
    for (const s of this.streets) for (let i = 0; i + 1 < s.l.length; i++) { const a = s.l[i], b = s.l[i + 1], L = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / L)), q = Math.hypot(x - a[0] - (b[0] - a[0]) * t, z - a[1] - (b[1] - a[1]) * t); if (q < d) { d = q; n = s.n; } }
    return n ? { name: n, pl: '' } : null;
  }
}
