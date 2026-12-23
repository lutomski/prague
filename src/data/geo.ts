/** Geometria płaska wspólna dla skryptów i aplikacji. Metry, +X wschód, +Z południe. */
export type P2 = [number, number];

export const ORIGIN = { lat: 50.0868, lon: 14.411 };
const M_LAT = 111230;
const M_LON = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180);

export function project(lat: number, lon: number): P2 {
  return [(lon - ORIGIN.lon) * M_LON, -(lat - ORIGIN.lat) * M_LAT];
}

export function area(r: P2[]): number {
  let s = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1];
  return s / 2;
}

/** Usuwa domknięcie, powtórzenia i punkty współliniowe; ustala kierunek (pole dodatnie). */
export function cleanRing(ring: P2[], tol = 0.04): P2[] | null {
  let r = ring.filter((p, i) => i === 0 || Math.hypot(p[0] - ring[i - 1][0], p[1] - ring[i - 1][1]) > 0.05);
  while (r.length > 1 && Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) <= 0.05) r.pop();
  for (let changed = true; changed && r.length >= 3;) {
    changed = false;
    for (let i = 0; i < r.length; i++) {
      const a = r[(i + r.length - 1) % r.length], b = r[i], c = r[(i + 1) % r.length];
      const dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz);
      if (L < 1e-6 || Math.abs((b[0] - a[0]) * dz - (b[1] - a[1]) * dx) / L < tol) {
        r = r.filter((_, k) => k !== i); changed = true; break;
      }
    }
  }
  if (r.length < 3) return null;
  const s = area(r);
  if (Math.abs(s) < 0.5) return null;
  return s > 0 ? r : r.reverse();
}

export function assembleRings(parts: P2[][]): P2[][] {
  const left = parts.filter((p) => p.length > 1).map((p) => [...p]);
  const same = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.02;
  const out: P2[][] = [];
  while (left.length) {
    const ring = left.pop()!;
    while (!same(ring[0], ring[ring.length - 1])) {
      const end = ring[ring.length - 1];
      const i = left.findIndex((p) => same(p[0], end) || same(p[p.length - 1], end));
      if (i < 0) break;
      const next = left.splice(i, 1)[0];
      if (!same(next[0], end)) next.reverse();
      ring.push(...next.slice(1));
    }
    out.push(ring);
  }
  return out;
}

export function pointInRing(x: number, z: number, r: P2[]): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) inside = !inside;
  }
  return inside;
}

export interface Poly { outer: P2[]; holes: P2[][] }
export function groupPolygons(outers: P2[][], inners: P2[][]): Poly[] {
  const polys = outers.map((o) => cleanRing(o)).filter((o) => o !== null).map((outer): Poly => ({ outer, holes: [] }));
  for (const i of inners) {
    const hole = cleanRing(i);
    if (hole) polys.find((p) => pointInRing(hole[0][0], hole[0][1], p.outer) || pointInRing(hole[1][0], hole[1][1], p.outer))?.holes.push(hole);
  }
  return polys;
}

/** Rozpakowuje płaską listę decymetrów na punkty w metrach. */
export function unpack(flat: number[]): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < flat.length; i += 2) out.push([flat[i] / 10, flat[i + 1] / 10]);
  return out;
}

/** Deterministyczny generator losowy. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function loadCity(url = './data/prague.json'): Promise<import('./types.ts').CityData> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Nie udało się wczytać mapy (${res.status})`);
  return res.json();
}
