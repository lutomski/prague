import * as THREE from 'three';
import pc from 'polygon-clipping';
import type { CityData } from '../data/types.ts';
import type { P2 } from '../data/geo.ts';
import type { Deck } from '../world/decks.ts';
import type { Materials } from '../world/materials.ts';
import { MeshBuilder } from '../world/builder.ts';
import { earcut } from '../world/roofs.ts';

const CHARLES = 119016167;
/** Podpory drugiego planu: liczba przęseł dużych mostów. */
const SPANS: Record<number, number> = { 166823562: 4, 904148543: 3 };
export interface Statue { x: number; z: number; name: string; s: number; side: number }

/** Grupy posągów z mapy, bez Bruncvíka i figur poza balustradą. */
export function bridgeStatues(deck: Deck, city: CityData): Statue[] {
  const out: Statue[] = [];
  const fit = (s: number, side: number, w: number): P2 => { const { p, d } = deck.at(s); for (; w > 3; w -= 0.1) { const q: P2 = [p[0] - d[1] * w * side, p[1] + d[0] * w * side]; if (deck.contains(q[0] , q[1])) return q; } return [p[0] - d[1] * 3 * side, p[1] + d[0] * 3 * side]; };
  for (const p of city.points) {
    if (p.k !== 'statue' || !p.n) continue;
    const s = deck.along(p.x, p.z), { p: c, d } = deck.at(s), off = (p.x - c[0]) * -d[1] + (p.z - c[1]) * d[0];
    if (Math.abs(off) > 9.5 || s < 5 || s > deck.length - 45 || /Bruncv|Vincenc|Bradáč/.test(p.n)) continue;
    // Mapa podaje punkt z dokładnością do metra: dosuwamy figurę do wykusza.
    const q = fit(s, Math.sign(off), Math.min(Math.abs(off), 6));
    out.push({ x: q[0], z: q[1], name: p.n, s, side: Math.sign(off) });
  }
  // Święty Wincenty stoi w miejscu Bruncvíka, który sam stoi poniżej, przy filarze.
  const v = city.points.find((p) => p.k === 'statue' && /Vincenc/.test(p.n ?? ''));
  if (v) { const s = deck.along(v.x, v.z), q = fit(s, 1, 5.6); out.push({ x: q[0], z: q[1], name: v.n!, s, side: 1 }); }
  return out;
}

const PIER = 3.4;
/** Prześwity [początek, koniec] wzdłuż osi; filary stoją pod parami posągów. */
export function bridgeSpans(deck: Deck, city: CityData): [number, number][] {
  let piers: number[];
  if (deck.id === CHARLES) {
    const s = bridgeStatues(deck, city).map((q) => q.s).sort((a, b) => a - b); piers = [];
    for (let i = 0; i < s.length; i += 2) piers.push((s[i] + (s[i + 1] ?? s[i])) / 2);
  } else { const n = SPANS[deck.id] ?? 1; piers = Array.from({ length: n - 1 }, (_, i) => ((i + 1) / n) * deck.length); }
  const edge = [0, ...piers, deck.length], h = deck.length > 60 ? PIER : 0;
  return edge.slice(1).map((b, i): [number, number] => [edge[i] + (i ? h : 1), b - (i < piers.length ? h : 1)]);
}

export function createBridges(city: CityData, decks: Deck[], mat: Materials): THREE.Group {
  const g = new THREE.Group();
  for (const d of decks) {
    const stone = new MeshBuilder(), top = new MeshBuilder(), old = d.id === CHARLES, big = d.length > 60;
    const c = new THREE.Color(old ? '#a09d97' : '#c4bcae'), cap = new THREE.Color(old ? '#b0ada6' : '#d0c9bc'), floor = new THREE.Color(old ? '#c9c2b8' : '#b5b1ab');
    const spans = bridgeSpans(d, city);
    let area = 0; d.ring.forEach((p, i) => { const q = d.ring[(i + 1) % d.ring.length]; area += p[0] * q[1] - q[0] * p[1]; });
    const half = Math.min(old ? 4.9 : 99, Math.abs(area) / 2 / d.length / 2);
    // Mapa poszerza pomost co kilka metrów: łuk sięga wtedy do prawdziwej krawędzi, a nie kończy się ścianą.
    const reach = (s: number, side: number) => { const o = d.at(s); let w = 2; while (w < 7.4 && d.contains(o.p[0] - o.d[1] * (w + 0.05) * side, o.p[1] + o.d[0] * (w + 0.05) * side)) w += 0.05; return big ? w : half; };
    const under = (s: number) => {
      const sp = spans.find(([a, b]) => s > a && s < b);
      if (!sp) return -3;
      const t = (2 * (s - sp[0])) / (sp[1] - sp[0]) - 1, crown = Math.min(d.height((sp[0] + sp[1]) / 2), d.height(sp[0]), d.height(sp[1])) - (big ? 1.15 : 0.3), spring = Math.min(big ? 0.4 : 0, crown - 0.5);
      return spring + (crown - spring) * Math.sqrt(Math.max(0, 1 - t * t));
    };
    // Nawierzchnia: obrys pocięty na paski, żeby szedł za łukiem pomostu.
    const step = big ? 5 : 2, W = 30;
    for (let s = 0; s < d.length; s += step) {
      const a = d.at(s), b = d.at(Math.min(d.length, s + step)), e0 = s === 0 ? -6 : 0, e1 = s + step >= d.length ? 6 : 0;
      const P = (o: typeof a, w: number, e: number): P2 => [o.p[0] - o.d[1] * w + o.d[0] * e, o.p[1] + o.d[0] * w + o.d[1] * e];
      const strip: P2[] = [P(a, -W, e0), P(b, -W, e1), P(b, W, e1), P(a, W, e0)];
      for (const poly of pc.intersection([d.ring], [strip])) {
        const r = poly[0].slice(0, -1) as P2[];
        for (const t of earcut(r)) { const [p, q, o] = t.map((k) => r[k]), up = (q[1] - p[1]) * (o[0] - p[0]) - (q[0] - p[0]) * (o[1] - p[1]); for (const v of up > 0 ? [p, q, o] : [p, o, q]) top.v([v[0], d.heightAt(v[0], v[1]), v[1]], [0, 1, 0], v[0], v[1], floor); }
      }
    }
    // Ściany boczne z łukami i balustrada.
    d.ring.forEach((p, i) => {
      const q = d.ring[(i + 1) % d.ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (L < 0.02) return;
      const nx = (q[1] - p[1]) / L, nz = -(q[0] - p[0]) / L, n = Math.max(1, Math.ceil(L / (big ? 0.6 : 1)));
      const mid = d.along((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), t = d.at(mid).d, cross = Math.abs(nx * t[0] + nz * t[1]) > 0.6, end = cross && (mid < 6 || mid > d.length - 6);
      for (let k = 0; k < n; k++) {
        const f = (u: number): P2 => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u], a = f(k / n), b = f((k + 1) / n), sa = d.along(...a), sb = d.along(...b), ya = d.height(sa), yb = d.height(sb);
        const out = (v: P2) => { const o = d.at(d.along(...v)); return Math.abs((v[0] - o.p[0]) * -o.d[1] + (v[1] - o.p[1]) * o.d[0]); };
        const bay = old && Math.max(out(a), out(b)) > 7.4, ua = bay ? -3 : Math.min(under(sa), ya - 0.3), ub = bay ? -3 : Math.min(under(sb), yb - 0.3), u0 = (k / n) * L, u1 = ((k + 1) / n) * L;
        stone.quad([b[0], ub, b[1]], [a[0], ua, a[1]], [a[0], ya, a[1]], [b[0], yb, b[1]], c, [u1, ub, u0, ua, u0, ya, u1, yb], undefined, [nx, 0, nz]);
        if (end || mid < 1 || mid > d.length - 1) continue;
        const h = big ? 1.05 : 0.95, w = 0.38, I = (v: P2): P2 => [v[0] - nx * w, v[1] - nz * w], ai = I(a), bi = I(b);
        stone.quad([b[0], yb, b[1]], [a[0], ya, a[1]], [a[0], ya + h, a[1]], [b[0], yb + h, b[1]], c, [u1, yb, u0, ya, u0, ya + h, u1, yb + h], undefined, [nx, 0, nz]);
        stone.quad([ai[0], ya, ai[1]], [bi[0], yb, bi[1]], [bi[0], yb + h, bi[1]], [ai[0], ya + h, ai[1]], c, [u0, ya, u1, yb, u1, yb + h, u0, ya + h], undefined, [-nx, 0, -nz]);
        const O = (v: P2, k2: number, y: number) => [v[0] + nx * k2, y, v[1] + nz * k2], e = 0.05, uv = [u1, 0, u0, 0, u0, 0.5, u1, 0.5];
        stone.quad(O(b, e, yb + h), O(a, e, ya + h), O(a, e, ya + h + 0.14), O(b, e, yb + h + 0.14), cap, uv); stone.quad(O(a, -w - e, ya + h), O(b, -w - e, yb + h), O(b, -w - e, yb + h + 0.14), O(a, -w - e, ya + h + 0.14), cap, uv);
        stone.quad(O(b, e, yb + h + 0.14), O(a, e, ya + h + 0.14), O(a, -w - e, ya + h + 0.14), O(b, -w - e, yb + h + 0.14), cap, uv);
      }
    });
    // Podniebienia łuków i trójkątne izbice.
    for (const [a, b] of spans) for (let k = 0, n = big ? 22 : 10; k < n; k++) {
      const s0 = a + ((b - a) * k) / n + (k ? 0 : 0.001), s1 = a + ((b - a) * (k + 1)) / n - (k === n - 1 ? 0.001 : 0), p = d.at(s0), q = d.at(s1), y0 = under(s0), y1 = under(s1), wl = Math.min(reach(s0, -1), reach(s1, -1)) + 0.06, wr = Math.min(reach(s0, 1), reach(s1, 1)) + 0.06, P = (o: typeof p, w: number, y: number) => [o.p[0] - o.d[1] * w, y, o.p[1] + o.d[0] * w];
      stone.quad(P(p, wr, y0), P(q, wr, y1), P(q, -wl, y1), P(p, -wl, y0), c, [0, s0, 0, s1, half * 2, s1, half * 2, s0]);
      stone.quad(P(p, -wl, y0), P(q, -wl, y1), P(q, wr, y1), P(p, wr, y0), c, [0, s0, 0, s1, half * 2, s1, half * 2, s0]);
    }
    if (big) for (let i = 1; i < spans.length; i++) for (const s of [spans[i - 1][1], spans[i][0]]) {
      const o = d.at(s), y = d.height(s) - 0.4, f = s === spans[i][0] ? 1 : -1, P = (w: number, yy: number) => [o.p[0] - o.d[1] * w, yy, o.p[1] + o.d[0] * w];
      stone.quad(P(-half * f, -3), P(half * f, -3), P(half * f, y), P(-half * f, y), c, [0, 0, half * 2, 0, half * 2, y + 3, 0, y + 3]); stone.quad(P(half * f, -3), P(-half * f, -3), P(-half * f, y), P(half * f, y), c, [0, 0, half * 2, 0, half * 2, y + 3, 0, y + 3]);
    }
    if (big) for (let i = 1; i < spans.length; i++) for (const side of [-1, 1]) {
      const o = d.at((spans[i - 1][1] + spans[i][0]) / 2), P = (u: number, w: number, y: number) => [o.p[0] + o.d[0] * u - o.d[1] * w * side, y, o.p[1] + o.d[1] * u + o.d[0] * w * side], w0 = half - 0.2, tip = half + (old ? 6.5 : 4), h = 3.1;
      for (const k of [-1, 1]) for (const f of [0, 1]) { const q = [P(k * PIER, w0, -3), P(0, tip, -3), P(0, tip, h), P(k * PIER, w0, h)]; if (f) q.reverse(); stone.quad(q[0], q[1], q[2], q[3], c, [0, 0, 7, 0, 7, 6, 0, 6]); }
      for (const k of [-1, 1]) for (const f of [0, 1]) { const q = [P(k * PIER, w0, h), P(0, tip, h), P(0, w0, h + 1.8)]; if (f) q.reverse(); stone.tri(q[0], q[1], q[2], cap); }
    }
    g.add(stone.mesh(mat.stone), top.mesh(mat.cobble));
  }
  return g;
}
