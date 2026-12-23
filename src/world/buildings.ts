import * as THREE from 'three';
import type { Building, CityData } from '../data/types.ts';
import { area, pointInRing, rng, unpack } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import type { Terrain } from './terrain.ts';
import { buildGable, facet, gableFor } from './gables.ts';
import { SCULPTED } from '../landmarks/details.ts';
import { BAROQUE, REPLACED, UNROOFED } from '../landmarks/churches.ts';
import { doorway } from './passages.ts';
import { PLASTERED, isFront } from '../landmarks/eastSide.ts';
import type { Materials } from './materials.ts';
import { MeshBuilder, Tiles } from './builder.ts';
import { buildRoof, earcut, offsetRing } from './roofs.ts';
import { L } from './textures.ts';

const PLASTER = ['#e9c987', '#f0d9a0', '#e3b36a', '#eab996', '#dc9673', '#e0c290', '#ccd0ae', '#ecdcc0', '#f2e8d2', '#e0a894', '#c3d0cb', '#e8b75c', '#d2805c', '#f0d2b0', '#bcc4a2', '#f4dfae', '#e7a9a0', '#dcc88a'].map((c) => new THREE.Color(c));
const TRIM = ['#efe8d9', '#e6ddca', '#f3eee2', '#ddd2bc'].map((c) => new THREE.Color(c));
const WHITE = new THREE.Color(1, 1, 1), GOLD = new THREE.Color('#e0b04a');
const SAND = new THREE.Color('#b9b2a6'), SOOT = new THREE.Color('#8d867c');

/** Kolumna Mariacka na Rynku: bryły bez podanego koloru, w rzeczywistości z piaskowca. */

/** OSM dopuszcza nazwy, których CSS nie zna. */
const NAMED: Record<string, string> = { sand: '#b9b2a6', copper: '#8fb8a4', cream: '#efe6c8', ochre: '#d9ac55' };
const css = (c: string) => new THREE.Color(NAMED[c] ?? (/^#|^(?:white|black|gr[ae]y|dark|light|dim|slate|red|green|blue|yellow|orange|brown|pink|beige|bisque|tan|wheat|fire|linen|ivory|khaki|gold|peach|sandy|salmon|old|antique|corn|burly|rosy|indian|maroon|silver|moccasin|navajo|pale|lemon|coral|tomato|chocolate|sienna|saddle|peru)/.test(c) ? c : '#dccfae'));

interface Tile { facade: MeshBuilder; tiles: MeshBuilder; slate: MeshBuilder; trim: MeshBuilder; stone: MeshBuilder; metal: MeshBuilder; orn: Map<number, { m: THREE.Matrix4; c: THREE.Color }[]> }
export interface BuiltCity { object: THREE.Group; bases: Float32Array; update(eye: THREE.Vector3, detail: number): void }

export function baseHeights(city: CityData, terrain: Terrain): Float32Array {
  const rings = city.buildings.map((b) => unpack(b.o));
  const base = new Float32Array(rings.length);
  const box = rings.map((r) => [Math.min(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[0])), Math.max(...r.map((p) => p[1]))]);
  rings.forEach((r, i) => { const h = r.map((p) => terrain.heightAt(p[0], p[1])), lo = Math.min(...h); base[i] = lo + (Math.max(...h) - lo) * 0.3; });
  // Części jednej budowli (wieże, przypory) muszą stać na wspólnym poziomie.
  const parent = rings.map((_, i) => i), find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const tall = city.buildings.map((b, i) => (b.b > 0 || b.e + b.r > 26 || b.k === 'church' || b.k === 'tower' ? i : -1)).filter((i) => i >= 0);
  for (const i of tall) for (const j of tall) if (j > i && box[i][0] < box[j][2] + 0.5 && box[j][0] < box[i][2] + 0.5 && box[i][1] < box[j][3] + 0.5 && box[j][1] < box[i][3] + 0.5) parent[find(i)] = find(j);
  const groups = new Map<number, number[]>();
  for (const i of tall) { const g = find(i); (groups.get(g) ?? groups.set(g, []).get(g)!).push(i); }
  for (const g of groups.values()) {
    let s = 0, w = 0;
    for (const i of g) { const a = area(rings[i]); s += base[i] * a; w += a; }
    for (const i of g) base[i] = s / w;
  }
  return base;
}

function roofColor(b: Building, r: () => number): { clay: boolean; c: THREE.Color } {
  if (b.rc) {
    const c = css(b.rc), copper = /copper|green/.test(b.rc) || (c.g > c.r * 1.15 && c.g > c.b);
    if (copper) return { clay: false, c: new THREE.Color('#8fb8a4') };
    if (c.r > c.g * 1.6) return { clay: true, c: new THREE.Color(0.95 + r() * 0.1, 0.9 + r() * 0.12, 0.88) };
    return { clay: false, c: /sand|bisque/.test(b.rc) ? SAND.clone() : new THREE.Color('#5d5f66') };
  }
  if (b.s === 'flat') return { clay: false, c: new THREE.Color('#8b8479') };
  if (b.s === 'onion' || b.s === 'dome') return { clay: false, c: new THREE.Color('#8fb8a4') };
  if (r() < 0.07) return { clay: false, c: new THREE.Color('#6d6a69') };
  const g = 0.78 + r() * 0.3;
  return { clay: true, c: new THREE.Color(g, g * (0.86 + r() * 0.2), g * (0.8 + r() * 0.25)) };
}

/** Profil gzymsu [wysunięcie, wysokość] ciągnięty po obrysie z narożnikami na ucios. */
function moulding(mb: MeshBuilder, ring: P2[], prof: [number, number][], y: number, col: THREE.Color, skip: Set<number>, inward = false) {
  const off = prof.map(([o]) => offsetRing(ring, inward ? -o : o));
  ring.forEach((_, i) => {
    if (skip.has(i)) return;
    const j = (i + 1) % ring.length;
    for (let k = 0; k < prof.length - 1; k++) {
      const a = off[k][i], b = off[k][j], c = off[k + 1][j], d = off[k + 1][i], y0 = y + prof[k][1], y1 = y + prof[k + 1][1];
      const q = [[b[0], y0, b[1]], [a[0], y0, a[1]], [d[0], y1, d[1]], [c[0], y1, c[1]]];
      if (inward) mb.quad(q[1], q[0], q[3], q[2], col); else mb.quad(q[0], q[1], q[2], q[3], col);
    }
  });
}
const CORNICE: [number, number][] = [[0, -0.7], [0.08, -0.66], [0.1, -0.42], [0.24, -0.3], [0.38, -0.2], [0.4, -0.04], [0, -0.02]];
const COURSE: [number, number][] = [[0, -0.16], [0.1, -0.13], [0.14, 0.02], [0, 0.06]];
const PLINTH: [number, number][] = [[0.09, -3], [0.09, 0.55], [0, 0.62]];

/** Nazwy kolorów z mapy są jaskrawe; prawdziwy tynk nigdy taki nie jest. */
function muted(c: THREE.Color): THREE.Color { const h = { h: 0, s: 0, l: 0 }; c.getHSL(h, THREE.SRGBColorSpace); if (h.h > 0.12 && h.h < 0.2 && h.s > 0.8) h.h = 0.115; return c.setHSL(h.h, Math.min(h.s, 0.55), Math.min(0.86, Math.max(0.42, h.l * (h.s > 0.8 ? 1.2 : 1))), THREE.SRGBColorSpace); }

/** Czy ściana jest z gotyckiego kamienia: wieże i kościoły bez koloru tynku na mapie, poza barokowymi. */
export const gothicWall = (b: Building): boolean => !PLASTERED.has(b.id) && !BAROQUE.has(b.id) && (SCULPTED.has(b.id) || ((b.k === 'church' || b.k === 'tower') && (!b.wc || /sand|grey|gray|brown|copper/.test(b.wc))));

export function createBuildings(city: CityData, terrain: Terrain, mat: Materials): BuiltCity {
  const group = new THREE.Group();
  const tiles = new Tiles<Tile>(140, () => ({ facade: new MeshBuilder(true), tiles: new MeshBuilder(), slate: new MeshBuilder(), trim: new MeshBuilder(), stone: new MeshBuilder(), metal: new MeshBuilder(), orn: new Map() }));
  const bases = baseHeights(city, terrain);
  const shops = new Tiles<P2[]>(20, () => []);
  for (const p of city.points) if (p.k === 'shop' || p.k === 'cafe') shops.at(p.x, p.z).push([p.x, p.z]);
  const nearShop = (x: number, z: number) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of shops.map.get(`${Math.floor(x / 20) + a},${Math.floor(z / 20) + b}`) ?? []) if (Math.hypot(p[0] - x, p[1] - z) < 9) return true; return false; };

  city.buildings.forEach((b, bi) => {
    if (REPLACED.has(b.id)) return;
    const ring = unpack(b.o), holes = (b.h ?? []).map(unpack), r = rng(b.id), base = bases[bi];
    const T = tiles.at(ring[0][0], ring[0][1]);
    const own = PLASTERED.get(b.id), party = new Set(b.p ?? []); if (own) ring.forEach((p, i) => { if (isFront(b.id, p, ring[(i + 1) % ring.length])) party.add(i); });
    const plainWall = SCULPTED.has(b.id), gothic = gothicWall(b), stucco = BAROQUE.get(b.id);
    const tint = gothic ? SAND.clone().lerp(SOOT, r() * 0.8) : stucco ? new THREE.Color(stucco) : b.wc ? muted(css(b.wc)).lerp(WHITE, 0.12) : PLASTER[Math.floor(r() * PLASTER.length)].clone();
    if (!gothic) tint.offsetHSL((r() - 0.5) * 0.015, 0, (r() - 0.5) * 0.04);
    if (b.wc === 'darkgray' || b.wc === 'darkgrey') tint.set('#5b5c60');
    const skin = tint.clone(); if (own) { tint.set(own.wall); skin.set(own.front); }
    const trimC = gothic ? tint.clone().multiplyScalar(1.05) : TRIM[Math.floor(r() * TRIM.length)];
    const wallMat = gothic ? T.stone : T.trim;
    const seed = r(), H = b.e - b.b, y0 = base + b.b, y1 = base + b.e;
    const grounded = b.b < 1;

    if (b.k !== 'roof') {
      const style = [L.triangle, L.flat, L.segment, L.plain, L.flat][Math.floor(r() * 5)], noble = r() < 0.35 ? L.arched : style;
      const loops: [P2[], boolean][] = [[ring, false], ...holes.map((h): [P2[], boolean] => [h, true])];
      const longest = ring.reduce((m, p, i) => { const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return l > m[1] && !party.has(i) ? [i, l] : m; }, [0, 0])[0];
      for (const [loop, isHole] of loops) loop.forEach((p, i) => {
        const q = loop[(i + 1) % loop.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (len < 0.05) return;
        // Ściana biegnie od lewej do prawej, patrząc z zewnątrz.
        const A = isHole ? p : q, B = isHole ? q : p, k = isHole ? -1 : 1;
        const n = [(k * (q[1] - p[1])) / len, 0, (-k * (q[0] - p[0])) / len];
        const gate = doorway(b.id, A, B, terrain); if (gate) party.add(i);
        const strip = (layer: number, ya: number, yb: number, bays: number, floors: number, u0 = 0, u1 = 1, v0 = 0) => {
          if (yb - ya < 0.02) return;
          const X = (u: number) => A[0] + (B[0] - A[0]) * u, Z = (u: number) => A[1] + (B[1] - A[1]) * u;
          const bw = (len * (u1 - u0)) / bays, fh = (yb - ya) / floors;
          const put = (a: number, c: number, lo: number, hi: number) => {
            if (c - a < 1e-3 || hi - lo < 0.02) return; const U = (u: number) => ((u - u0) / (u1 - u0)) * bays, V = (y: number) => v0 + ((y - ya) / (yb - ya)) * floors;
            T.facade.quad([X(a), lo, Z(a)], [X(c), lo, Z(c)], [X(c), hi, Z(c)], [X(a), hi, Z(a)], tint, [U(a), V(lo), U(c), V(lo), U(c), V(hi), U(a), V(hi)], [layer, seed + i * 0.13, bw, fh], n);
          };
          // Przejście przez budynek zostawia w ścianie otwór aż po nadproże.
          if (!gate || gate.top <= ya) put(u0, u1, ya, yb); else { const a = Math.min(u1, Math.max(u0, gate.u0)), c = Math.min(u1, Math.max(u0, gate.u1)); put(u0, a, ya, yb); put(c, u1, ya, yb); put(a, c, Math.min(yb, gate.top), yb); }
        };
        if (grounded) { const lo = Math.min(y0 - 4, terrain.heightAt(p[0], p[1]) - 1, terrain.heightAt(q[0], q[1]) - 1); strip(gothic ? L.stone : L.blank, lo, y0, Math.max(1, Math.round(len / 3)), Math.max(1, Math.round((y0 - lo) / 3.4))); }
        const isParty = !isHole && party.has(i);
        if (own && !isHole && isFront(b.id, p, q)) { const c = tint.clone(); tint.copy(skin); strip(own.stone ? L.stone : L.blank, y0, y1, Math.max(1, Math.round(len / 3)), Math.max(1, Math.round(H / 3.4))); tint.copy(c); return; }
        if (gothic) {
          const m = Math.max(1, Math.round(len / 3));
          if (b.k === 'tower' || H > 38 || len < 5) {
            const fl = Math.max(1, Math.round(H / 6));
            const top = H > 14 && len > 3.5 ? 1 : 0;
            if (fl - top > 0) strip(len > 3 ? L.slit : L.stone, y0, y1 - (top * H) / fl, len > 3 ? Math.max(1, Math.round(len / 5)) : m, fl - top);
            if (top) strip(L.louvre, y1 - H / fl, y1, Math.max(1, Math.round(len / 4.2)), 1);
          } else {
            const lower = Math.min(H * 0.25, 3);
            strip(L.stone, y0, y0 + lower, m, Math.max(1, Math.round(lower / 3)));
            const fl = Math.max(1, Math.round((H - lower) / 13));
            strip(H - lower > 5 && !isParty && !plainWall ? L.gothic : L.stone, y0 + lower, y1, Math.max(1, Math.round(len / 5)), H - lower > 5 ? fl : 1);
          }
          return;
        }
        if (isParty || len < 1.7 || H < 2.2) { strip(L.blank, y0, y1, Math.max(1, Math.round(len / 3)), Math.max(1, Math.round(H / 3.4))); return; }
        const bays = Math.max(1, Math.round(len / (2.7 + seed * 0.7)));
        if (b.k === 'church') { const fl = Math.max(1, Math.round(H / 9)); strip(L.arched, y0, y1, Math.max(1, Math.round(len / 4.5)), fl); return; }
        if (b.k === 'shed') { strip(L.blank, y0, y1, bays, 1); return; }
        const gh = !grounded ? 0 : H < 6 ? Math.min(H, 3.6) : 4 + seed * 0.5;
        if (gh) {
          const shop = !isHole && nearShop((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
          const kind = seed < 0.5 ? L.shopArch : L.shop, door = Math.floor(bays / 2);
          for (let j = 0; j < bays; j++) strip(!isHole && i === longest && j === door ? L.portal : shop ? kind : L.grille, y0, y0 + gh, 1, 1, j / bays, (j + 1) / bays);
        }
        const rest = H - gh;
        if (rest > 1.2) {
          const fl = Math.max(1, Math.round(rest / 3.35)), fh = rest / fl;
          const nb = !isHole && fl > 1 ? noble : style;
          strip(isHole ? L.plain : nb, y0 + gh, y0 + gh + fh, bays, 1);
          if (fl > 1) strip(isHole ? L.plain : style, y0 + gh + fh, y1, bays, fl - 1);
          // Prawdziwe parapety i naczółki, widoczne z bliska.
          if (!isHole && len > 2.4) for (let f = 0; f < fl; f++) {
            const layer = f === 0 ? nb : style, list = T.orn.get(layer) ?? T.orn.set(layer, []).get(layer)!;
            for (let j = 0; j < bays; j++) {
              const u = (j + 0.5) / bays, m = new THREE.Matrix4().makeBasis(new THREE.Vector3((B[0] - A[0]) / bays, 0, (B[1] - A[1]) / bays), new THREE.Vector3(0, fh, 0), new THREE.Vector3(n[0], 0, n[2]));
              m.setPosition(A[0] + (B[0] - A[0]) * u, y0 + gh + f * fh, A[1] + (B[1] - A[1]) * u);
              list.push({ m, c: trimC });
            }
          }
        }
      });
      if (H > 4.5 && b.k !== 'shed' && b.k !== 'tower' && grounded) {
        moulding(wallMat, ring, CORNICE, y1, trimC, party);
        for (const h of holes) moulding(T.trim, h, CORNICE.map(([o, y]): [number, number] => [o * 0.6, y]), y1, trimC, new Set(), true);
        if (!gothic) { if (H > 6.5) moulding(T.trim, ring, COURSE, y0 + 4 + seed * 0.5, trimC, party); moulding(T.trim, ring, PLINTH, y0, new THREE.Color('#8f8779'), party); }
      } else if (b.k === 'tower' || (gothic && H > 8)) moulding(wallMat, ring, [[0, -0.6], [0.25, -0.35], [0.28, 0], [0, 0.05]], y1, trimC, party);
    }

    // Lizeny na narożnikach fasad.
    if (!gothic && b.k !== 'roof' && b.k !== 'shed' && b.k !== 'church' && grounded && H > 7) ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length], w = Math.hypot(q[0] - p[0], q[1] - p[1]); if (w < 6 || party.has(i)) return;
      const d: P2 = [(q[0] - p[0]) / w, (q[1] - p[1]) / w], o: P2 = [d[1], -d[0]], P = (u: number, y: number, e: number) => [p[0] + d[0] * u + o[0] * e, y, p[1] + d[1] * u + o[1] * e], put = T.trim.v.bind(T.trim), lo = y0 + 0.9, hi = y1 - 0.25, e = 0.11, uv = (v: number[]): P2 => [v[0] * d[0] + v[2] * d[1], v[1]];
      for (const [a, c] of [[0, 0.55], [w - 0.55, w]]) { const Q = (x0: number[], x1: number[], x2: number[], x3: number[], n: number[]) => { facet(put, x0, x1, x2, n, trimC, uv); facet(put, x0, x2, x3, n, trimC, uv); }; Q(P(a, lo, e), P(c, lo, e), P(c, hi, e), P(a, hi, e), [o[0], 0, o[1]]); Q(P(a, lo, 0), P(a, lo, e), P(a, hi, e), P(a, hi, 0), [-d[0], 0, -d[1]]); Q(P(c, lo, 0), P(c, lo, e), P(c, hi, e), P(c, hi, 0), [d[0], 0, d[1]]); }
    });

    // Dach
    if (UNROOFED.has(b.id)) return;
    const roof = buildRoof(b), rc = roofColor(b, r), dark = (b.k === 'church' || b.k === 'tower' || b.b > 20) && /gray|grey/.test(b.rc ?? '') && b.r > 4 ? rc.c.set('#33353c') : null, rm = rc.clay ? T.tiles : T.slate;
    for (let i = 0; i < roof.pos.length; i += 3) rm.v([roof.pos[i], roof.pos[i + 1] + base, roof.pos[i + 2]], roof.nor.slice(i, i + 3), roof.uv[(i / 3) * 2], roof.uv[(i / 3) * 2 + 1], rc.c);
    // Szczyt widać z obu stron, więc trójkąty dostają też odwrócone kopie. Współrzędne skanu biegną wzdłuż ściany.
    for (let i = 0; i < roof.gpos.length; i += 9) for (const [order, k] of [[[0, 3, 6], 1], [[0, 6, 3], -1]] as const) for (const v of order) {
      const x = roof.gpos[i + v], y = roof.gpos[i + v + 1] + base, z = roof.gpos[i + v + 2], nx = roof.gnor[i], nz = roof.gnor[i + 2];
      wallMat.v([x, y, z], [nx * k, roof.gnor[i + 1] * k, nz * k], x * nz - z * nx, y, tint);
    }
    if (b.k === 'roof') return;
    if (!gothic && !own && b.k !== 'church' && b.k !== 'shed' && grounded && b.s === 'hip' && !holes.length) {
      const i = ring.reduce((m, p, j) => { const l = Math.hypot(ring[(j + 1) % ring.length][0] - p[0], ring[(j + 1) % ring.length][1] - p[1]); return !party.has(j) && l > m[1] ? [j, l] : m; }, [-1, 0]);
      const g = i[0] < 0 ? null : gableFor({ w: i[1], wall: H, roof: b.r, pick: (seed * 7.31) % 1 });
      if (g) { const p = ring[i[0]], q = ring[(i[0] + 1) % ring.length], d: P2 = [(q[0] - p[0]) / i[1], (q[1] - p[1]) / i[1]], inside = Math.min(area(ring) / i[1], i[1]) / 2; buildGable({ at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], dir: d, out: [d[1], -d[0]], y: y1, w: i[1] - 0.3, reach: Math.min(inside * 1.05, (g.ridge / b.r) * inside * 1.15), g, wall: T.trim.v.bind(T.trim), tiles: rm.v.bind(rm), tint, trim: trimC, roof: rc.c }); }
    }
    if ((b.s === 'pyramid' && (b.r > 6.5 || (dark && b.r > 4.5))) || b.s === 'onion' || (b.s === 'hip' && b.k === 'tower' && b.r > 9)) {
      const tips = b.s === 'hip' ? roof.ridge.filter((p) => p[1] > b.e + b.r - 0.4) : [[ring.reduce((s, p) => s + p[0], 0) / ring.length, b.e + b.r, ring.reduce((s, p) => s + p[1], 0) / ring.length]];
      for (const [x, y, z] of tips) {
        const s = Math.min(1.6, 0.5 + b.r * 0.045);
        T.metal.lathe(x, y + base - 0.3, z, [[0.05 * s, 0], [0.05 * s, 0.7 * s], [0.26 * s, 0.85 * s], [0.3 * s, 1.05 * s], [0.2 * s, 1.25 * s], [0.04 * s, 1.35 * s], [0.03 * s, 2.6 * s], [0, 2.65 * s]], 8, GOLD);
      }
    }
    if ((b.k === 'house' || b.k === 'civic') && b.s === 'hip' && b.r > 2.2) {
      const count = Math.min(roof.ridge.length, 1 + Math.floor(r() * 3));
      for (let c = 0; c < count; c++) {
        const [x, y, z] = roof.ridge[Math.floor(r() * roof.ridge.length)], a = r() * 0.6;
        const X = x + (r() - 0.5) * 1.6, Z = z + (r() - 0.5) * 1.6;
        if (!pointInRing(X, Z, ring) || holes.some((h) => pointInRing(X, Z, h))) continue;
        T.trim.box(X, y + base - 1.8, Z, 1.1, 2.7, 0.6, a, tint); T.trim.box(X, y + base + 0.9, Z, 1.3, 0.14, 0.78, a, trimC);
        for (const o of [-0.28, 0.28]) T.tiles.box(X + Math.cos(a) * o, y + base + 1.04, Z + Math.sin(a) * o, 0.3, 0.35, 0.3, a, WHITE, 0.5);
      }
      if (rc.clay || r() < 0.5) for (const pl of roof.planes) {
        const len = Math.hypot(pl.b[0] - pl.a[0], pl.b[1] - pl.a[1]), k = pl.rise;
        if (len < 7 || pl.depth < 3.6 || k < 0.45 || r() < 0.35) continue;
        const cnt = Math.floor((len - 3) / 4.6), dx = (pl.b[0] - pl.a[0]) / len, dz = (pl.b[1] - pl.a[1]) / len;
        for (let c = 0; c < cnt; c++) {
          const t = len / 2 + (c - (cnt - 1) / 2) * 4.6, inn = 1.7, w = 0.62, h = 1.25;
          const fx = pl.a[0] + dx * t - pl.n[0] * inn, fz = pl.a[1] + dz * t - pl.n[1] * inn, yb = b.e + base + (inn - 0.45) * k, back = (h + 0.55) / k;
          if (!pointInRing(fx - pl.n[0] * back, fz - pl.n[1] * back, ring) || holes.some((q) => pointInRing(fx - pl.n[0] * back, fz - pl.n[1] * back, q))) continue;
          // s: w prawo patrząc na lukarnę z ulicy
          const sx = pl.n[1], sz = -pl.n[0];
          const P = (a: number, d: number, y: number) => [fx + sx * a * w - pl.n[0] * d, yb + y, fz + sz * a * w - pl.n[1] * d];
          T.facade.quad(P(-1, 0, 0), P(1, 0, 0), P(1, 0, h), P(-1, 0, h), tint, [0.22, 0.1, 0.78, 0.1, 0.78, 0.82, 0.22, 0.82], [L.plain, seed + c, 2.2, 1.7], [pl.n[0], 0, pl.n[1]]);
          T.trim.tri(P(-1, 0, h), P(1, 0, h), P(0, 0, h + 0.5), trimC);
          T.trim.quad(P(1, 0, 0), P(1, h / k, h), P(1, h / k, h), P(1, 0, h), tint); T.trim.tri(P(-1, 0, 0), P(-1, 0, h), P(-1, h / k, h), tint);
          const e = 1.22;
          T.tiles.quad(P(e, -0.15, h - 0.06), P(e, back, h - 0.06), P(0, back, h + 0.55), P(0, -0.15, h + 0.55), rc.c, [0, 0, back, 0, back, 0.9, 0, 0.9]);
          T.tiles.quad(P(-e, back, h - 0.06), P(-e, -0.15, h - 0.06), P(0, -0.15, h + 0.55), P(0, back, h + 0.55), rc.c, [0, 0, back, 0, back, 0.9, 0, 0.9]);
        }
      }
    }
  });

  const near: { o: THREE.Object3D; x: number; z: number }[] = [];
  const orn = ornamentGeometry();
  for (const [key, t] of tiles.map) {
    const [x, z] = key.split(',').map((v) => (Number(v) + 0.5) * 140);
    for (const k of ['facade', 'tiles', 'slate', 'trim', 'stone', 'metal'] as const) if (!t[k].empty) group.add(t[k].mesh(mat[k]));
    for (const [layer, list] of t.orn) {
      const g = orn.get(layer);
      if (!g) continue;
      const m = new THREE.InstancedMesh(g, mat.trim, list.length);
      list.forEach((q, i) => { m.setMatrixAt(i, q.m); m.setColorAt(i, q.c); });
      m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere();
      near.push({ o: m, x, z }); group.add(m);
    }
  }
  group.add(farBuildings(city, terrain, mat));
  // Najpierw sama głębia: drogi shader fasad liczy się potem tylko dla ścian, które naprawdę widać.
  const depth = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }), solid: THREE.Mesh[] = [];
  group.traverse((o) => { if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && [mat.facade, mat.tiles, mat.slate, mat.stone].includes(o.material)) solid.push(o); });
  for (const o of solid) { const d = new THREE.Mesh(o.geometry, depth); d.renderOrder = -5; d.matrixAutoUpdate = false; group.add(d); }
  return { object: group, bases, update(eye, detail) { for (const n of near) { const d = Math.hypot(n.x - eye.x, n.z - eye.z); n.o.visible = d < detail; n.o.castShadow = d < 75; } } };
}

/** Parapet i naczółek w układzie przęsła: x -0.5..0.5, y 0..1 piętra, z w metrach. */
function ornamentGeometry(): Map<number, THREE.BufferGeometry> {
  const out = new Map<number, THREE.BufferGeometry>(), W = WHITE;
  const bar = (m: MeshBuilder, w: number, y: number, h: number, d: number) => {
    const x = w / 2;
    m.quad([-x, y, d], [x, y, d], [x, y + h, d], [-x, y + h, d], W); m.quad([-x, y + h, d], [x, y + h, d], [x, y + h, 0], [-x, y + h, 0], W);
    m.quad([-x, y, 0], [x, y, 0], [x, y, d], [-x, y, d], W); m.quad([x, y, d], [x, y, 0], [x, y + h, 0], [x, y + h, d], W); m.quad([-x, y, 0], [-x, y, d], [-x, y + h, d], [-x, y + h, 0], W);
  };
  const make = (layer: number, fn: (m: MeshBuilder) => void) => { const m = new MeshBuilder(); fn(m); out.set(layer, m.build()); };
  make(L.triangle, (m) => {
    bar(m, 0.6, 0.09, 0.05, 0.16); bar(m, 0.6, 0.8, 0.035, 0.18);
    const a = [-0.32, 0.835], b = [0.32, 0.835], c = [0, 0.955], t = 0.022, d = 0.2;
    for (const [p, q] of [[a, c], [c, b]]) { m.quad([p[0], p[1], d], [q[0], q[1], d], [q[0], q[1] + t, d], [p[0], p[1] + t, d], W); m.quad([p[0], p[1] + t, d], [q[0], q[1] + t, d], [q[0], q[1] + t, 0], [p[0], p[1] + t, 0], W); m.quad([p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], d], [p[0], p[1], d], W); }
  });
  make(L.flat, (m) => { bar(m, 0.58, 0.09, 0.045, 0.15); bar(m, 0.52, 0.82, 0.03, 0.1); bar(m, 0.62, 0.86, 0.045, 0.24); });
  make(L.segment, (m) => {
    bar(m, 0.6, 0.08, 0.05, 0.16);
    for (let i = 0; i < 8; i++) { const f = (k: number) => { const a = Math.PI * (0.12 + (0.76 * k) / 8); return [-Math.cos(a) * 0.31, 0.66 + Math.sin(a) * 0.245]; }, p = f(i), q = f(i + 1), t = 0.03, d = 0.14; m.quad([p[0], p[1], d], [q[0], q[1], d], [q[0], q[1] + t, d], [p[0], p[1] + t, d], W); m.quad([p[0], p[1] + t, d], [q[0], q[1] + t, d], [q[0], q[1] + t, 0], [p[0], p[1] + t, 0], W); m.quad([p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], d], [p[0], p[1], d], W); }
  });
  make(L.plain, (m) => bar(m, 0.5, 0.1, 0.035, 0.13));
  make(L.arched, (m) => { bar(m, 0.62, 0.06, 0.05, 0.2); bar(m, 1, 0.94, 0.05, 0.16); });
  return out;
}

function farBuildings(city: CityData, terrain: Terrain, mat: Materials): THREE.Group {
  const g = new THREE.Group();
  const tiles = new Tiles(600, () => ({ f: new MeshBuilder(true), r: new MeshBuilder() }));
  city.far.forEach((b, i) => {
    const ring = unpack(b.o), r = rng(i + 7), T = tiles.at(ring[0][0], ring[0][1]), y = terrain.baseUnder(ring), tint = PLASTER[Math.floor(r() * PLASTER.length)];
    const c: P2 = [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
    const fl = Math.max(1, Math.round(b.e / 3.4)), seed = r(), inside = pointInRing(c[0], c[1], ring) && ring.length < 9, k = 0.72 + r() * 0.3, col = new THREE.Color(k, k * 0.95, k * 0.92);
    const size = Math.sqrt(area(ring)), rise = Math.min(5.5, size * 0.28);
    ring.forEach((p, j) => {
      const q = ring[(j + 1) % ring.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, bays = Math.max(1, Math.round(len / 3.2)), n = [(q[1] - p[1]) / len, 0, -(q[0] - p[0]) / len];
      T.f.quad([q[0], y - 2, q[1]], [p[0], y - 2, p[1]], [p[0], y + b.e, p[1]], [q[0], y + b.e, q[1]], tint, [0, 0, bays, 0, bays, fl, 0, fl], [L.plain, seed, len / bays, 3.4], n);
      if (inside) {
        const s = 0.25, a = [c[0] + (p[0] - c[0]) * s, y + b.e + rise, c[1] + (p[1] - c[1]) * s], d = [c[0] + (q[0] - c[0]) * s, y + b.e + rise, c[1] + (q[1] - c[1]) * s];
        T.r.quad([q[0], y + b.e, q[1]], [p[0], y + b.e, p[1]], a, d, col, [0, 0, len, 0, len, rise, 0, rise]);
      }
    });
    const top = inside ? ring.map((p): P2 => [c[0] + (p[0] - c[0]) * 0.25, c[1] + (p[1] - c[1]) * 0.25]) : ring, ty = y + b.e + (inside ? rise : 0);
    for (const t of earcut(top)) { const v = t.map((m) => top[m]), up = (v[1][1] - v[0][1]) * (v[2][0] - v[0][0]) - (v[1][0] - v[0][0]) * (v[2][1] - v[0][1]); for (const p of up > 0 ? v : [v[0], v[2], v[1]]) T.r.v([p[0], ty, p[1]], [0, 1, 0], p[0], p[1], col); }
  });
  for (const t of tiles.map.values()) { g.add(t.f.mesh(mat.facade, false)); if (!t.r.empty) g.add(t.r.mesh(mat.tiles, false)); }
  return g;
}
