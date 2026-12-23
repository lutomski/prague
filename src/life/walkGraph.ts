import type { CityData } from '../data/types.ts';
import { unpack } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import { BOUNDS } from '../physics/collision.ts';
import type { CollisionWorld } from '../physics/collision.ts';
import { Tracks } from './tracks.ts';
import { PASSAGE_ROADS } from '../world/passages.ts';

export interface Node { x: number; z: number; y: number; edges: number[] }
export interface Edge { a: number; b: number; len: number; kind: string; /** wolna szerokość w każdą stronę od osi */ clear: number; /** przejście dla pieszych */ cross: boolean; /** biegnie po torach, a nie jest przejściem */ rails: boolean; /** tędy chodzą przechodnie: chodnik, deptak, przejście albo uliczka bez chodnika */ open: boolean }
export interface Spot { x: number; y: number; z: number; /** numer węzła trasy */ n?: number }

/** Sieć ulic i ścieżek, po której chodzą ludzie i tryb spaceru. */
export class WalkGraph {
  nodes: Node[] = []; edges: Edge[] = [];
  private readonly world: CollisionWorld;
  constructor(city: CityData, world: CollisionWorld) {
    this.world = world;
    const ids = new Map<string, number[]>(), nodes: Node[] = [], edges: Edge[] = [];
    const inside = (p: P2) => p[0] > BOUNDS.x0 + 5 && p[0] < BOUNDS.x1 - 5 && p[1] > BOUNDS.z0 + 5 && p[1] < BOUNDS.z1 - 5;
    const node = (p: P2, up: boolean) => {
      const y = world.groundAt(p[0], p[1], up ? 1e9 : -1e9), k = `${Math.round(p[0] * 5)},${Math.round(p[1] * 5)}`, same = ids.get(k) ?? [];
      // Ten sam punkt na mapie to dwa węzły tylko wtedy, gdy jeden leży wyraźnie nad drugim.
      let i = same.find((q) => Math.abs(nodes[q].y - y) < 1.5);
      if (i === undefined) { i = nodes.length; ids.set(k, [...same, i]); nodes.push({ x: p[0], z: p[1], y, edges: [] }); }
      return i;
    };
    const free = (a: Node, b: Node, len: number, off: number) => {
      if (a.y > b.y) { [a, b] = [b, a]; off = -off; } // od dołu: tak wychodzi na jaw, że czegoś nie da się wejść
      const nx = -(b.z - a.z) / len, nz = (b.x - a.x) / len, n = 4 * Math.ceil(len / 2);
      let y = a.y;
      for (let i = 0; i <= n; i++) { const t = i / n, x = a.x + (b.x - a.x) * t + nx * off, z = a.z + (b.z - a.z) * t + nz * off; y = world.groundAt(x, z, y + 0.1); if (world.blocked(x, z, y)) return false; }
      if (!off && Math.abs(y - b.y) > 0.8) return false; // z ziemi nie wchodzi się prosto na pomost
      return world.clearLine([a.x + nx * off, a.z + nz * off], [b.x + nx * off, b.z + nz * off], a.y + 0.2);
    };
    for (const r of [...city.roads, ...PASSAGE_ROADS]) {
      // Krótkie odcinki, żeby wysokość między węzłami szła za łukiem mostu.
      const pts = unpack(r.p).flatMap((p, i, l): P2[] => { const q = l[i + 1]; if (!q) return [p]; const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 14) || 1; return Array.from({ length: n }, (_, k): P2 => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]); });
      for (let i = 0; i + 1 < pts.length; i++) {
        if (!inside(pts[i]) || !inside(pts[i + 1])) continue;
        // Pod wieżami przy końcach mostu ulica nie ma znacznika mostu, choć biegnie po pomoście.
        const onDeck = (p: P2) => !!r.br || world.decks.some((d) => { if (d.length < 60 || !d.contains(p[0], p[1])) return false; const s = d.along(p[0], p[1]); return s < 30 || s > d.length - 60 || d.height(s) < world.groundAt(p[0], p[1], -1e9) + 1.6; });
        const a = node(pts[i], onDeck(pts[i])), b = node(pts[i + 1], onDeck(pts[i + 1])), A = nodes[a], B = nodes[b], len = Math.hypot(B.x - A.x, B.z - A.z);
        if (a === b || len < 0.3 || !free(A, B, len, 0)) continue;
        let clear = 0;
        for (const c of [r.k === 'ped' ? 4 : 2.6, 1.8, 1, 0.5]) if (c <= Math.max(1, r.w / 2 + 0.6) && free(A, B, len, c) && free(A, B, len, -c)) { clear = c; break; }
        edges.push({ a, b, len, kind: r.k, clear, cross: !!r.cr, rails: false, open: true });
      }
    }
    // Zostaje największa spójna część; odcięte dziedzińce odpadają.
    const adj = nodes.map((): number[] => []); edges.forEach((e, i) => { adj[e.a].push(i); adj[e.b].push(i); });
    const mark = new Int32Array(nodes.length).fill(-1), sizes: number[] = [];
    nodes.forEach((_, s) => { if (mark[s] >= 0) return; const c = sizes.length, q = [s]; mark[s] = c; let n = 0; while (q.length) { const v = q.pop()!; n++; for (const e of adj[v]) { const w = edges[e].a === v ? edges[e].b : edges[e].a; if (mark[w] < 0) { mark[w] = c; q.push(w); } } } sizes.push(n); });
    const best = sizes.indexOf(sizes.reduce((a, b) => Math.max(a, b), 0));
    this.nodes = nodes; this.edges = edges.filter((e) => mark[e.a] === best);
    this.edges.forEach((e, i) => { nodes[e.a].edges.push(i); nodes[e.b].edges.push(i); });
    this.pavements(new Tracks(city));
  }
  /** Oddziela trasy przechodniów od jezdni i torów. Pełna sieć zostaje dla gracza. */
  private pavements(tracks: Tracks) {
    const mid = this.edges.map((e) => this.point(e, 0.5, 0)), dir = this.edges.map((e): P2 => [(this.nodes[e.b].x - this.nodes[e.a].x) / e.len, (this.nodes[e.b].z - this.nodes[e.a].z) / e.len]);
    const gap = (e: Edge, off: number) => { let d = Infinity; for (let i = 0, n = Math.ceil(e.len); i <= n; i++) { const p = this.point(e, i / n, off); d = Math.min(d, tracks.distance(p.x, p.z)); } return d; };
    this.edges.forEach((e, i) => {
      if (e.cross) { e.clear = Math.min(e.clear, 1); return; }
      if (gap(e, 0) < 2) { e.rails = true; e.open = false; return; }
      // Obok torów szerokość kończy się na krawężniku, z miejscem dla osoby idącej obok.
      while (e.clear > 0 && Math.min(gap(e, e.clear), gap(e, -e.clear)) < 2.6) e.clear = Math.max(0, e.clear - 0.4);
      // Jezdnia, wzdłuż której jest chodnik, należy do samochodów.
      if (e.kind === 'road') e.open = !this.edges.some((o, j) => o.kind === 'foot' && !o.cross && Math.abs(mid[j].x - mid[i].x) < 13 && Math.abs(mid[j].z - mid[i].z) < 13 && Math.hypot(mid[j].x - mid[i].x, mid[j].z - mid[i].z) < 13 && Math.abs(dir[i][0] * dir[j][0] + dir[i][1] * dir[j][1]) > 0.85);
    });
    // Oderwane kawałki, po których chodziłoby się w kółko, odpadają.
    const seen = new Set<number>(); this.edges.forEach((e0, s) => { if (!e0.open || seen.has(s)) return; const part = [s]; seen.add(s); let len = 0; for (let k = 0; k < part.length; k++) { const e = this.edges[part[k]]; len += e.len; for (const v of [e.a, e.b]) for (const j of this.nodes[v].edges) if (this.edges[j].open && !seen.has(j)) { seen.add(j); part.push(j); } } if (len < 150) for (const j of part) this.edges[j].open = false; });
  }

  /** Miejsce poza siecią, do którego da się dojść wprost. */
  straight(a: Spot, b: P2): Spot | null { return this.world.clearLine([a.x, a.z], b, a.y + 0.2) ? { x: b[0], z: b[1], y: this.world.groundAt(b[0], b[1], a.y + 0.5) } : null; }
  point(e: Edge, t: number, off: number): Spot {
    const a = this.nodes[e.a], b = this.nodes[e.b], nx = -(b.z - a.z) / e.len, nz = (b.x - a.x) / e.len;
    return { x: a.x + (b.x - a.x) * t + nx * off, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t + nz * off };
  }
  /** Kolejny odcinek za węzłem; woli iść prosto, zawraca tylko w ślepej uliczce. Nie schodzi z tras przechodniów. */
  next(edge: number, dir: 1 | -1, r: () => number): { edge: number; dir: 1 | -1 } {
    const e = this.edges[edge], at = dir > 0 ? e.b : e.a, from = this.nodes[dir > 0 ? e.a : e.b], n = this.nodes[at], ux = (n.x - from.x) / e.len, uz = (n.z - from.z) / e.len;
    const opt = n.edges.filter((i) => i !== edge && this.edges[i].open);
    if (!opt.length) return { edge, dir: dir > 0 ? -1 : 1 };
    const w = opt.map((i) => { const q = this.edges[i], o = this.nodes[q.a === at ? q.b : q.a]; return 0.08 + Math.max(0, ((o.x - n.x) * ux + (o.z - n.z) * uz) / q.len + 0.5) ** 2 * (q.kind === 'ped' ? 1.6 : q.kind === 'road' ? 0.7 : 1); });
    let k = r() * w.reduce((a, b) => a + b, 0), i = 0;
    while (i < w.length - 1 && (k -= w[i]) > 0) i++;
    return { edge: opt[i], dir: this.edges[opt[i]].a === at ? 1 : -1 };
  }
  nearest(p: P2): number { let b = 0, d = Infinity; this.nodes.forEach((n, i) => { if (!n.edges.length) return; const q = Math.hypot(n.x - p[0], n.z - p[1]); if (q < d) { d = q; b = i; } }); return b; }

  /** Węzeł, od którego zacząć trasę: na tym samym poziomie i najlepiej w zasięgu prostego przejścia. */
  private entry(p: P2, y?: number, avoid?: Set<number>): number {
    if (y === undefined) return this.nearest(p);
    const near = this.nodes.map((n, i) => ({ i, d: Math.hypot(n.x - p[0], n.z - p[1]) + Math.abs(n.y - y) * (Math.abs(n.y - y) > 2 ? 100 : 4) })).filter((q) => this.nodes[q.i].edges.length && !avoid?.has(q.i)).sort((a, b) => a.d - b.d).slice(0, 60);
    return (near.find((q) => this.world.clearLine(p, [this.nodes[q.i].x, this.nodes[q.i].z], y)) ?? near[0]).i;
  }

  /** Najkrótsza przyjemna trasa: deptaki liczą się taniej niż jezdnie. */
  route(from: P2, to: P2, y?: number, avoid?: Set<number>): Spot[] {
    const s = this.entry(from, y, avoid), g = this.nearest(to), dist = new Map([[s, 0]]), prev = new Map<number, number>(), open = new Set([s]), G = this.nodes[g];
    while (open.size) {
      let v = -1, bd = Infinity;
      for (const o of open) { const f = dist.get(o)! + Math.hypot(this.nodes[o].x - G.x, this.nodes[o].z - G.z) * 0.7; if (f < bd) { bd = f; v = o; } }
      if (v === g) break;
      open.delete(v);
      for (const i of this.nodes[v].edges) { const e = this.edges[i], w = e.a === v ? e.b : e.a; if (avoid?.has(w)) continue; const c = dist.get(v)! + e.len * (e.kind === 'ped' ? 0.7 : e.kind === 'road' ? 1.3 : 1) * (e.clear < 0.5 ? 5 : 1) * (e.rails ? 4 : 1); if (c < (dist.get(w) ?? Infinity)) { dist.set(w, c); prev.set(w, v); open.add(w); } }
    }
    const out: Spot[] = [];
    for (let v: number | undefined = g; v !== undefined; v = prev.get(v)) out.unshift({ x: this.nodes[v].x, y: this.nodes[v].y, z: this.nodes[v].z, n: v });
    return out[0].n === s ? out : [];
  }
}
