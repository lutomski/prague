/** Trasy przejazdu samochodów: prawdziwe ulice, kierunki ruchu i ograniczenia prędkości z OSM. */
type P2 = [number, number];
interface Way { type: string; id: number; nodes?: number[]; tags?: Record<string, string>; geometry?: { lat: number; lon: number }[] }
interface Arc { a: number; b: number; p: P2[]; off: number; v: number; len: number; name: string }
export interface Drive { p: number[]; v: number[] }

export const WIDTH: Record<string, number> = { secondary: 9, tertiary: 7.5, secondary_link: 5, tertiary_link: 5, residential: 5.5, unclassified: 5.5, living_street: 5 };
const STEP = 2;
const closed = /^(private|no|delivery|destination|permit|agricultural|forestry)$/;
export const drivable = (t: Record<string, string>) => t.highway in WIDTH && t.area !== 'yes' && !t.tunnel && !closed.test(t.motor_vehicle ?? t.vehicle ?? t.access ?? '');

export function makeDrives(raw: Way[], project: (lat: number, lon: number) => P2, edge: (p: P2) => boolean, r: () => number, count: number): Drive[] {
  const ways = raw.filter((e) => e.type === 'way' && e.tags && e.nodes && e.geometry && drivable(e.tags)), at = new Map<number, P2>(), uses = new Map<number, number>();
  for (const w of ways) w.nodes!.forEach((n, i) => { at.set(n, project(w.geometry![i].lat, w.geometry![i].lon)); uses.set(n, (uses.get(n) ?? 0) + (i && i < w.nodes!.length - 1 ? 2 : 1)); });
  const out = new Map<number, Arc[]>(), into = new Map<number, number>();
  for (const w of ways) {
    const t = w.tags!, one = t.junction === 'roundabout' || t.oneway === 'yes' ? 1 : t.oneway === '-1' ? -1 : 0, W = parseFloat(t.width) || WIDTH[t.highway], v = Math.min(12.5, (parseFloat(t.maxspeed) || (t.highway === 'living_street' ? 20 : 40)) / 3.6), off = one ? 0 : Math.max(1.35, Math.min(2.3, W / 4));
    const add = (n: number[]) => { let from = 0; for (let i = 1; i < n.length; i++) if (i === n.length - 1 || uses.get(n[i])! !== 2) { const p = n.slice(from, i + 1).map((k) => at.get(k)!), len = p.reduce((s, q, k) => (k ? s + Math.hypot(q[0] - p[k - 1][0], q[1] - p[k - 1][1]) : 0), 0), arc = { a: n[from], b: n[i], p, off, v, len, name: t.name ?? '' }; (out.get(arc.a) ?? out.set(arc.a, []).get(arc.a)!).push(arc); into.set(arc.b, (into.get(arc.b) ?? 0) + 1); from = i; } };
    if (one >= 0) add(w.nodes!); if (one <= 0) add([...w.nodes!].reverse());
  }
  const rim = [...uses].filter(([n, k]) => k === 1 && edge(at.get(n)!)).map(([n]) => n), ins = rim.filter((n) => out.has(n)), outs = new Set(rim.filter((n) => into.has(n)));
  /** Najszybsze drogi z jednego wjazdu do wszystkich wyjazdów, bez zawracania. */
  const routes = (s: number, load: Map<Arc, number>): Arc[][] => {
    const best = new Map<Arc, number>(), via = new Map<Arc, Arc | null>(), open: Arc[] = [], cost = (a: Arc) => (a.len / a.v) * (1 + (load.get(a) ?? 0) * 0.5) + 3;
    for (const a of out.get(s) ?? []) { best.set(a, cost(a)); via.set(a, null); open.push(a); }
    const done = new Set<Arc>(), ends: Arc[] = [];
    while (open.length) { let k = 0; open.forEach((a, i) => { if (best.get(a)! < best.get(open[k])!) k = i; }); const a = open.splice(k, 1)[0]; if (done.has(a)) continue; done.add(a); if (outs.has(a.b)) { ends.push(a); continue; }
      const A = a.p[a.p.length - 1], B = a.p[a.p.length - 2], h = Math.atan2(A[0] - B[0], A[1] - B[1]);
      for (const n of out.get(a.b) ?? []) { if (n.b === a.a && n.a === a.b) continue; const g = Math.atan2(n.p[1][0] - n.p[0][0], n.p[1][1] - n.p[0][1]), turn = Math.abs(Math.atan2(Math.sin(g - h), Math.cos(g - h))); if (turn > 2.35) continue; const c = best.get(a)! + cost(n) + turn * 3; if (c < (best.get(n) ?? 1e9)) { best.set(n, c); via.set(n, a); open.push(n); } } }
    return ends.map((e) => { const l: Arc[] = []; for (let a: Arc | null = e; a; a = via.get(a)!) l.unshift(a); return l; });
  };
  const load = new Map<Arc, number>(), drives: Drive[] = [];
  for (let k = 0; k < count * 6 && drives.length < count; k++) {
    const all = routes(ins[k % ins.length], load).map((l) => ({ l, len: l.reduce((s, a) => s + a.len, 0) })).filter((q) => q.l.reduce((s, a) => s + (edge(a.p[a.p.length >> 1]) ? 0 : a.len), 0) > 420); if (!all.length) continue;
    // Pierwszeństwo ma trasa, która pokazuje najwięcej jeszcze pustych ulic.
    const gain = (l: Arc[]) => l.reduce((s, a) => s + a.len / (1 + 3 * (load.get(a) ?? 0)), 0), pick = all.map((q) => ({ ...q, g: gain(q.l) * (0.8 + r() * 0.4) })).sort((a, b) => b.g - a.g)[0]; if (gain(pick.l) < 160) continue;
    for (const a of pick.l) load.set(a, (load.get(a) ?? 0) + 1); drives.push(lay(pick.l));
  }
  return drives;
}
/** Środek pasa: prawa strona ulicy, z zaokrąglonymi zakrętami. */
export function lay(l: Pick<Arc, 'p' | 'off' | 'v'>[]): Drive {
  const pts: { x: number; z: number; o: number; v: number }[] = []; let left = 0;
  for (const a of l) for (let i = 0; i + 1 < a.p.length; i++) { const [p, q] = [a.p[i], a.p[i + 1]], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (!L) continue; let s = left; for (; s < L; s += STEP) pts.push({ x: p[0] + ((q[0] - p[0]) * s) / L, z: p[1] + ((q[1] - p[1]) * s) / L, o: a.off, v: a.v }); left = s - L; }
  const soft = (get: (q: (typeof pts)[number]) => number, n: number) => { let c = pts.map(get); for (let r = 0; r < n; r++) c = c.map((v, i) => (i && i < c.length - 1 ? (c[i - 1] + 2 * v + c[i + 1]) / 4 : v)); return c; };
  const o = soft((q) => q.o, 14), xs = soft((q) => q.x, 4), zs = soft((q) => q.z, 4), side = xs.map((_, i) => { const a = Math.max(0, i - 1), b = Math.min(xs.length - 1, i + 1), dx = xs[b] - xs[a], dz = zs[b] - zs[a], L = Math.hypot(dx, dz) || 1; return [-dz / L, dx / L]; });
  let X = xs.map((x, i) => x + side[i][0] * o[i]), Z = zs.map((z, i) => z + side[i][1] * o[i]); for (let r = 0; r < 3; r++) [X, Z] = [X, Z].map((c) => c.map((v, i) => (i && i < c.length - 1 ? (c[i - 1] + 2 * v + c[i + 1]) / 4 : v)));
  const p: number[] = [], v: number[] = []; X.forEach((x, i) => { p.push(Math.round(x * 10), Math.round(Z[i] * 10)); v.push(Math.round(pts[i].v * 3.6)); });
  // Prędkość zapisana odcinkami: od punktu, kilometry na godzinę.
  const runs: number[] = []; v.forEach((k, i) => { if (!i || k !== v[i - 1]) runs.push(i, k); }); return { p, v: runs };
}
