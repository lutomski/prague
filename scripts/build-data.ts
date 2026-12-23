// Zamienia surowe dane OSM i terenu z .cache/ na zwarty public/data/prague.json.
import { makeDrives } from './drives.ts';
import { slots } from './parking.ts';
import { makeBuses } from './buses.ts';
import { Terrain } from '../src/world/terrain.ts';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import pc from 'polygon-clipping';
import { area, assembleRings, cleanRing, groupPolygons, ORIGIN, pointInRing, project, unpack } from '../src/data/geo.ts';
import type { P2, Poly } from '../src/data/geo.ts';
import type { Area, Building, BuildingKind, CityData, PointItem, Road, RoofShape } from '../src/data/types.ts';

// Biblioteka CGAL w wasm zakłada przeglądarkę, stąd podstawione globale.
Object.assign(globalThis, { self: globalThis, window: globalThis });
const { SkeletonBuilder } = createRequire(import.meta.url)('straight-skeleton') as typeof import('straight-skeleton');
await SkeletonBuilder.init();

interface LL { lat: number; lon: number }
interface El { type: 'node' | 'way' | 'relation'; id: number; lat?: number; lon?: number; tags?: Record<string, string>; geometry?: LL[]; members?: { type: string; role: string; geometry?: (LL | null)[] }[] }
const read = (n: string): El[] => JSON.parse(readFileSync(new URL(`../.cache/${n}.json`, import.meta.url), 'utf8')).elements;
const core = read('core'), farRaw = read('far'), waterRaw = read('water');

const pts = (g: (LL | null)[] = []): P2[] => g.filter((p) => p !== null).map((p) => project(p.lat, p.lon));
const flat = (r: P2[]) => r.flatMap(([x, z]) => [Math.round(x * 10), Math.round(z * 10)]);
const num = (s?: string) => { const v = parseFloat(s ?? ''); return Number.isFinite(v) ? v : undefined; };
const hash = (n: number) => { let h = n | 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const centroid = (r: P2[]): P2 => { let x = 0, z = 0; for (const p of r) { x += p[0]; z += p[1]; } return [x / r.length, z / r.length]; };
const corners = [project(50.083, 14.396), project(50.0935, 14.4245)];
const BOX = { x0: corners[0][0], x1: corners[1][0], z0: corners[1][1], z1: corners[0][1] };
const inBox = ([x, z]: P2, m = 0) => x > BOX.x0 - m && x < BOX.x1 + m && z > BOX.z0 - m && z < BOX.z1 + m;

function polys(e: El): Poly[] {
  if (e.type === 'way') return groupPolygons([pts(e.geometry)], []);
  const pick = (role: string) => assembleRings((e.members ?? []).filter((m) => m.type === 'way' && (m.role || 'outer') === role).map((m) => pts(m.geometry)));
  return groupPolygons(pick('outer'), pick('inner'));
}
type MP = [number, number][][][];
const toMP = (p: Poly): MP => [[p.outer, ...p.holes]];
const fromMP = (m: MP): Poly[] => m.flatMap((r) => groupPolygons([r[0]], r.slice(1)));

// ---------- Teren ----------
const tif = readFileSync(new URL('../.cache/dmr.tif', import.meta.url));
// Serwer poszerza zakres do proporcji obrazu, więc położenie i skalę bierzemy z pliku, a nie z zapytania.
const geo = { lon: 0, lat: 0, dx: 0, dy: 0 };
const TW = 944, TH = 600, dmr = new Float32Array(TW * TH);
{
  // Minimalny czytnik nieskompresowanego TIFF F32 (paski albo kafle).
  const ifd = tif.readUInt32LE(4), tags = new Map<number, number[]>();
  for (let i = 0; i < tif.readUInt16LE(ifd); i++) {
    const p = ifd + 2 + i * 12, type = tif.readUInt16LE(p + 2), n = tif.readUInt32LE(p + 4), size = type === 3 ? 2 : 4, tag = tif.readUInt16LE(p), ref = tif.readUInt32LE(p + 8);
    if (tag === 33550) { geo.dx = tif.readDoubleLE(ref); geo.dy = tif.readDoubleLE(ref + 8); }
    if (tag === 33922) { geo.lon = tif.readDoubleLE(ref + 24); geo.lat = tif.readDoubleLE(ref + 32); }
    if (type !== 3 && type !== 4) continue;
    const at = n * size <= 4 ? p + 8 : tif.readUInt32LE(p + 8);
    tags.set(tif.readUInt16LE(p), Array.from({ length: n }, (_, k) => (size === 2 ? tif.readUInt16LE(at + k * 2) : tif.readUInt32LE(at + k * 4))));
  }
  const tiled = tags.has(324), offs = tags.get(tiled ? 324 : 273)!, bw = tiled ? tags.get(322)![0] : TW, bh = tiled ? tags.get(323)![0] : tags.get(278)?.[0] ?? TH;
  const across = Math.ceil(TW / bw);
  offs.forEach((off, k) => {
    const bx = (k % across) * bw, by = Math.floor(k / across) * bh;
    for (let y = 0; y < bh && by + y < TH; y++) for (let x = 0; x < bw && bx + x < TW; x++) dmr[(by + y) * TW + bx + x] = tif.readFloatLE(off + (y * bw + x) * 4);
  });
}
if (!(geo.dx > 0 && geo.dy > 0)) throw new Error('Plik terenu nie ma georeferencji');
function rawHeight(x: number, z: number): number {
  const lat = ORIGIN.lat - z / 111230, lon = ORIGIN.lon + x / (111320 * Math.cos((ORIGIN.lat * Math.PI) / 180));
  const px = Math.min(TW - 1.01, Math.max(0, (lon - geo.lon) / geo.dx - 0.5)), py = Math.min(TH - 1.01, Math.max(0, (geo.lat - lat) / geo.dy - 0.5));
  const i = Math.floor(px), j = Math.floor(py), u = px - i, v = py - j, q = (a: number, b: number) => dmr[b * TW + a];
  const h = (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v;
  return h > 100 && h < 500 ? h : NaN;
}
const CELL = 8, X0 = -2300, Z0 = -1560, NX = 576, NZ = 372;
let H: Float64Array = new Float64Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = rawHeight(X0 + i * CELL, Z0 + j * CELL);
const missing = H.filter(Number.isNaN).length;
function filter(src: Float64Array, rad: number, fn: (vals: number[], w: number[]) => number): Float64Array {
  const out = new Float64Array(src.length);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const v: number[] = [], w: number[] = [];
    for (let b = -rad; b <= rad; b++) for (let a = -rad; a <= rad; a++) {
      const q = src[Math.min(NZ - 1, Math.max(0, j + b)) * NX + Math.min(NX - 1, Math.max(0, i + a))];
      if (!Number.isNaN(q)) { v.push(q); w.push(Math.exp(-(a * a + b * b) / (rad * rad * 0.6))); }
    }
    out[j * NX + i] = fn(v, w);
  }
  return out;
}
const gauss = (v: number[], w: number[]) => { let s = 0, t = 0; for (let k = 0; k < v.length; k++) { s += v[k] * w[k]; t += w[k]; } return s / t; };
H = filter(H, 1, gauss);

// ---------- Woda ----------
const box = (m: number): MP => [[[[X0 + m, Z0 + m], [X0 + (NX - 1) * CELL - m, Z0 + m], [X0 + (NX - 1) * CELL - m, Z0 + (NZ - 1) * CELL - m], [X0 + m, Z0 + (NZ - 1) * CELL - m], [X0 + m, Z0 + m]]]];
const water: Area[] = [], ponds: Area[] = [];
let river: MP = [];
for (const e of waterRaw) {
  const kind = e.tags?.water ?? '';
  const isRiver = /river|canal|lock|oxbow|stream/.test(kind) || /Vltava|Čertovka/.test(e.tags?.name ?? '');
  for (const p of polys(e)) {
    const a = Math.abs(area(p.outer));
    if (isRiver || a > 6000) river = river.length ? pc.union(river, toMP(p)) as MP : toMP(p);
    else if (inBox(centroid(p.outer))) ponds.push({ k: kind || 'pond', o: flat(p.outer), ...(p.holes.length && { h: p.holes.map(flat) }) });
  }
}
river = pc.intersection(river, box(1)) as MP;
const riverPolys = fromMP(river).filter((p) => area(p.outer) > 60);
for (const p of riverPolys) water.push({ k: 'river', o: flat(p.outer), ...(p.holes.length && { h: p.holes.map(flat) }) });
const riverH: number[] = [];
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const x = X0 + i * CELL, z = Z0 + j * CELL;
  if (inBox([x, z]) && riverPolys.some((p) => pointInRing(x, z, p.outer) && !p.holes.some((h) => pointInRing(x, z, h)))) riverH.push(H[j * NX + i]);
}
riverH.sort((a, b) => a - b);
const LEVEL = riverH[Math.floor(riverH.length * 0.5)];
const terrain = { x0: X0, z0: Z0, cell: CELL, nx: NX, nz: NZ, h: Array.from(H, (v) => Math.round((Math.max(v, LEVEL + 2.6) - LEVEL) * 10)) };
console.log('teren: braki', missing, 'lustro', LEVEL.toFixed(1));

// ---------- Budynki ----------
const COLORS: Record<string, string> = {};
const okColor = (c?: string) => (c && (/^#[0-9a-f]{3,6}$/i.test(c) || /^[a-z]+$/i.test(c)) ? (COLORS[c] ??= c.toLowerCase()) : undefined);
interface Src { e: El; p: Poly; part: boolean; mp: MP }
const srcs: Src[] = [];
for (const e of core) {
  const t = e.tags;
  if (!t || !(t.building || t['building:part'])) continue;
  if (t.building === 'no' || t['building:part'] === 'no' || t.location === 'underground' || t.building === 'bridge' && !t.min_height || (num(t.layer) ?? 0) < 0 || t.building === 'construction' || t.building === 'ruins') continue;
  for (const p of polys(e)) if (inBox(centroid(p.outer))) srcs.push({ e, p, part: !!t['building:part'], mp: toMP(p) });
}
// Przejazdy pod wieżami mostowymi: pełna bryła zaczyna się nad bramą.
const ground = new Terrain(terrain);
/** Szkoła Tyńska ma piętro nad podcieniami; resztę wysokości robią szczyty z `eastSide.ts`. */
const EAVES_FIX: Record<number, number> = { 30825032: 9.2 };
const MIN_FIX: Record<number, number> = { 93479848: 9, 460016965: 7 };
// Podcień Orloja z daszkiem: w jego miejscu stoi osobny model zegara.
// Tak samo kolumna Mariacka, rozpisana w mapie na dziesięć klocków.
// Ryzality i kolumny pałacu Kinskich rysuje `eastSide.ts`.
const SKIP = new Set([481986568, 482235438, 479284815, 479284816, 479284830, 479284832, 479284834, 479284836, ...Array.from({ length: 10 }, (_, i) => 815041616 + i)]);
const parts = srcs.filter((s) => s.part && !SKIP.has(s.e.id));
const bb = (r: P2[]) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of r) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } return [a, b, c, d]; };
const bbox = new Map(srcs.map((s) => [s, bb(s.p.outer)]));
const overlap = (a: number[], b: number[]) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

const buildings: Building[] = [];
let skFail = 0;
// Szkielety liczone są długo, więc wyniki zostają w .cache między uruchomieniami.
const SK_FILE = new URL('../.cache/skeletons.json', import.meta.url);
const skOld: Record<string, Building['sk'] | null> = existsSync(SK_FILE) ? JSON.parse(readFileSync(SK_FILE, 'utf8')) : {}, skNew: typeof skOld = {};
function skeleton(p: Poly): Building['sk'] {
  const key = JSON.stringify([flat(p.outer), ...p.holes.map(flat)]);
  if (key in skOld) { skNew[key] = skOld[key]; if (!skOld[key]) skFail++; return skOld[key] ?? undefined; }
  skNew[key] = null;
  const close = (r: P2[]) => [...r, r[0]].map(([x, z]) => [x, z] as [number, number]);
  try {
    const r = SkeletonBuilder.buildFromPolygon([close(p.outer), ...p.holes.map((h) => close([...h].reverse()))]);
    if (!r) { skFail++; return undefined; }
    const sk = { v: r.vertices.flatMap(([x, z, t]) => [Math.round(x * 10), Math.round(z * 10), Math.round(t * 10)]), f: r.polygons };
    return (skNew[key] = sk);
  } catch { skFail++; return undefined; }
}
/** Część bez własnego koloru i przeznaczenia dziedziczy je po budynku, w którym leży. */
function inherited(s: Src): Record<string, string> {
  const t = s.e.tags!;
  if (!s.part) return t;
  const [cx, cz] = centroid(s.p.outer);
  const host = srcs.filter((q) => !q.part && pointInRing(cx, cz, q.p.outer)).sort((a, b) => area(b.p.outer) - area(a.p.outer))[0]?.e.tags;
  if (!host) return t;
  const out = { ...t };
  for (const k of ['building:colour', 'building:architecture', 'amenity']) if (!out[k] && host[k]) out[k] = host[k];
  if (/church|cathedral|chapel/.test(host.building)) out.amenity = 'place_of_worship';
  return out;
}
function add(s: Src, p: Poly, leftover: boolean, carries = false) {
  const t = inherited(s), id = s.e.id, rnd = hash(id);
  const a = area(p.outer) - p.holes.reduce((q, h) => q + Math.abs(area(h)), 0);
  const type = t.building ?? '';
  const isRoof = t['building:part'] === 'roof' || type === 'roof';
  const churchy = /church|cathedral|chapel|religious|synagogue|monastery/.test(type) || t.amenity === 'place_of_worship' || /gothic/.test(t['building:architecture'] ?? '');
  const small = /shed|garage|kiosk|hut|service|greenhouse|toilets/.test(type) || a < 24;
  let shape: RoofShape = ({ flat: 'flat', pyramidal: 'pyramid', dome: 'dome', onion: 'onion', skillion: 'skillion', round: 'dome', cone: 'pyramid' } as Record<string, RoofShape>)[t['roof:shape'] ?? ''] ?? 'hip';
  if (shape === 'skillion' && t['roof:direction'] === undefined) shape = 'hip'; // nie wiadomo, w którą stronę opada
  if (!t['roof:shape'] && s.part && t.height && !t['roof:height']) shape = 'flat';
  const levels = num(t['building:levels']) ?? (small ? 1 : a < 70 ? 2 : 3 + Math.floor(rnd * 2));
  const [, , bx1, bz1] = bb(p.outer), [bx0, bz0] = bb(p.outer);
  const depth = Math.min(bx1 - bx0, bz1 - bz0);
  let roof = num(t['roof:height']) ?? (shape === 'flat' ? 0 : num(t['roof:levels']) !== undefined ? Math.max(1.5, num(t['roof:levels'])! * 3) : -1);
  const sk = shape === 'hip' ? skeleton(p) : undefined;
  if (shape === 'hip' && (carries || !sk)) shape = 'flat'; // pod nadbudową szczyt jest płaski
  if (roof < 0) {
    const maxT = sk ? Math.max(...sk.v.filter((_, i) => i % 3 === 2)) / 10 : depth / 2;
    roof = Math.min(maxT * (small ? 0.5 : 0.95), small ? 2 : 7.5);
  }
  if (shape === 'flat') roof = 0;
  const total = num(t.height);
  const min = MIN_FIX[id] ?? num(t.min_height) ?? (num(t['building:min_level']) ?? 0) * 3.3;
  let eaves = total !== undefined ? total - roof : levels * 3.45 + 0.8 + (rnd - 0.5) * 0.8;
  if (leftover && sk) roof = Math.min(roof, 3.5);
  eaves = EAVES_FIX[id] ?? eaves; if (EAVES_FIX[id]) roof = Math.min(roof, 4.7);
  if (eaves < min + 0.2) eaves = min + 0.2;
  const kind: BuildingKind = isRoof ? 'roof' : churchy ? 'church' : t.man_made === 'tower' || ((s.part || carries) && (total ?? 0) > 30) ? 'tower' : small ? 'shed' : /civic|public|government|university|school|museum|palace|castle/.test(type) ? 'civic' : 'house';
  // Piętra liczy się od ulicy po wyższej stronie: dom na skarpie nie może zapaść się pod nią okapem.
  if (kind === 'house' && min === 0 && eaves > 3) { const g = p.outer.map(([x, z]) => ground.heightAt(x, z)); eaves = Math.max(eaves, Math.max(...g) - Math.min(...g) + 3); }
  const b: Building = { id, o: flat(p.outer), b: +min.toFixed(1), e: +eaves.toFixed(1), r: +roof.toFixed(1), s: shape, k: kind };
  if (p.holes.length) b.h = p.holes.map(flat);
  const wc = okColor(t['building:colour']), rc = okColor(t['roof:colour']) ?? (t['roof:material'] === 'copper' ? '#7fa896' : undefined);
  if (wc) b.wc = wc; if (rc) b.rc = rc;
  if (t.name && !leftover) b.n = t.name;
  if (shape === 'skillion') b.d = num(t['roof:direction']) ?? 0;
  if (sk) b.sk = sk;
  // Cały budynek wyszedł jako dach: cokół pomnika spłaszczamy, niski domek dzielimy na ściany i dach.
  if (b.b < 1 && b.e < 1 && b.r > 1) {
    const total = b.e + b.r;
    if (total < 4 && b.k !== 'church') { b.e = 0.35; b.r = 0; b.s = 'flat'; b.k = 'shed'; delete b.sk; } else { b.e = total * 0.6; b.r = total * 0.4; }
  }
  buildings.push(b);
}
for (const s of srcs) {
  if (SKIP.has(s.e.id)) continue;
  if (s.part) { add(s, s.p, false); continue; }
  // Część zaczynająca się tam, gdzie obrys się kończy, stoi na nim i niczego z niego nie zabiera.
  const top = num(s.e.tags?.height), mine = parts.filter((q) => overlap(bbox.get(s)!, bbox.get(q)!) && !(top !== undefined && (num(q.e.tags?.min_height) ?? 0) >= Math.max(2, top - 1)));
  const carries = top !== undefined && top > 12 && parts.some((q) => Math.abs((num(q.e.tags?.min_height) ?? -9) - top) <= 1 && overlap(bbox.get(s)!, bbox.get(q)!) && pointInRing(...centroid(q.p.outer), s.p.outer));
  if (!mine.length) { add(s, s.p, false, carries); continue; }
  let rest: MP;
  try { rest = pc.difference(s.mp, ...mine.map((q) => q.mp)) as MP; } catch { rest = s.mp; }
  const left = fromMP(rest).filter((p) => { const [a, b, c, d] = bb(p.outer); return area(p.outer) > 12 && Math.min(c - a, d - b) > 1.5; });
  const total = area(s.p.outer);
  if (left.length === 1 && area(left[0].outer) > total * 0.97) add(s, s.p, false, carries);
  else for (const p of left) if (area(p.outer) > 30 || area(p.outer) > total * 0.05) add(s, p, true);
}
writeFileSync(SK_FILE, JSON.stringify(skNew));
// Bęben kopuły lub nadbudowa bez opisanej podstawy: przedłużamy ją w dół do dachu niższej części.
for (const b of buildings) {
  const r = unpack(b.o);
  if (b.b < 4 || b.k === 'roof' || area(r) < 60) continue;
  const c = centroid(r), under = buildings.filter((q) => q !== b && q.b < b.b && q.e > 6 && pointInRing(c[0], c[1], unpack(q.o)));
  // Liczy się okap, nie kalenica: dach pod spodem opada na boki i odsłoniłby szczelinę.
  const low = Math.min(...under.map((q) => q.e));
  if (under.length && low < b.b + 0.5) b.b = +(low - 0.5).toFixed(1);
}
// Ściany wspólne: punkt tuż za ścianą leży w innym budynku.
const G = 30, grid = new Map<string, number[]>();
const rings = buildings.map((b) => { const r: P2[] = []; for (let i = 0; i < b.o.length; i += 2) r.push([b.o[i] / 10, b.o[i + 1] / 10]); return r; });
rings.forEach((r, i) => { const [a, b, c, d] = bb(r); for (let x = Math.floor(a / G); x <= Math.floor(c / G); x++) for (let z = Math.floor(b / G); z <= Math.floor(d / G); z++) { const k = `${x},${z}`; (grid.get(k) ?? grid.set(k, []).get(k)!).push(i); } });
buildings.forEach((b, i) => {
  if (b.b > 3) return;
  const r = rings[i], p: number[] = [];
  r.forEach(([ax, az], k) => {
    const [cx, cz] = r[(k + 1) % r.length], L = Math.hypot(cx - ax, cz - az) || 1;
    const hits = [0.25, 0.5, 0.75].filter((f) => {
      const x = ax + (cx - ax) * f + ((cz - az) / L) * 0.6, z = az + (cz - az) * f - ((cx - ax) / L) * 0.6;
      return (grid.get(`${Math.floor(x / G)},${Math.floor(z / G)}`) ?? []).some((j) => j !== i && buildings[j].b < 3 && buildings[j].e > 4 && pointInRing(x, z, rings[j]));
    });
    if (hits.length >= 2) p.push(k);
  });
  if (p.length) b.p = p;
});

// ---------- Dalekie tło ----------
const far: CityData['far'] = [];
const greens: Area[] = [];
const addGreen = (k: string, e: El) => { for (const p of polys(e)) if (area(p.outer) > 25) greens.push({ k, o: flat(p.outer), ...(p.holes.length && { h: p.holes.map(flat) }) }); };
for (const e of farRaw) {
  const t = e.tags ?? {};
  if (t.building) {
    for (const p of polys(e)) {
      const c = centroid(p.outer), a = area(p.outer);
      if (inBox(c) || a < 45 || Math.hypot(c[0] + 1136, c[1] - 366) < 20) continue; // wieża na Petřínie ma własny model
      const simple = cleanRing(p.outer, 0.8);
      if (simple) far.push({ o: simple.flatMap(([x, z]) => [Math.round(x) * 10, Math.round(z) * 10]), e: Math.round((num(t.height) ?? (num(t['building:levels']) ?? 3 + Math.floor(hash(e.id) * 3)) * 3.4) * 10) / 10 });
    }
  } else if (e.type === 'relation' || !inBox(centroid(pts(e.geometry)))) addGreen(t.landuse === 'forest' || t.natural === 'wood' ? 'wood' : 'park', e);
}

// ---------- Drogi, zieleń, punkty ----------
const roads: Road[] = [], plazas: Area[] = [], trams: number[][] = [], walls: CityData['walls'] = [], points: PointItem[] = [], bridges: CityData['bridges'] = [];
const VEH: Record<string, number> = { secondary: 9, tertiary: 7.5, residential: 5.5, unclassified: 5.5, living_street: 5, service: 3.4, busway: 6, secondary_link: 5, tertiary_link: 5 };
const seenPoint = new Set<string>();
for (const e of core) {
  const t = e.tags ?? {};
  if (e.type === 'node') {
    const [x, z] = project(e.lat!, e.lon!);
    if (!inBox([x, z])) continue;
    const k = t.natural === 'tree' ? 'tree' : t.highway === 'street_lamp' ? 'lamp' : t.amenity === 'fountain' ? 'fountain' : t.amenity === 'bench' ? 'bench' : t.amenity === 'bicycle_parking' || t.amenity === 'bicycle_rental' ? 'bike' : /cafe|restaurant|pub|bar/.test(t.amenity ?? '') ? 'cafe' : t.tourism === 'artwork' || /memorial|monument|statue/.test(t.historic ?? '') ? (/statue|sculpture|column|bust/.test((t.artwork_type ?? '') + (t.memorial ?? '')) || t.tourism === 'artwork' ? 'statue' : '') : t.shop ? 'shop' : t.leisure === 'outdoor_seating' ? 'seating' : '';
    const key = `${k}${Math.round(x)}${Math.round(z)}`;
    if (!k || seenPoint.has(key)) continue;
    seenPoint.add(key);
    points.push({ k, x: +x.toFixed(1), z: +z.toFixed(1), ...(t.name && { n: t.name }), ...(num(t.direction) !== undefined && { d: num(t.direction) }), ...(k === 'cafe' && { t: t.amenity, ...(t.outdoor_seating && !/^(no|roof)$/.test(t.outdoor_seating) && { o: 1 as const }) }) });
    continue;
  }
  if (t.railway === 'tram') { if (t.tunnel !== 'yes') trams.push(flat(pts(e.geometry))); continue; }
  if (t.man_made === 'bridge') { const r = cleanRing(pts(e.geometry)); if (r) bridges.push({ id: e.id, n: t.name ?? '', o: flat(r) }); continue; }
  if (t.barrier && e.geometry) { if (/wall/.test(t.barrier) && (t.barrier !== 'wall' || (num(t.height) ?? 2) > 0.5)) walls.push({ p: flat(pts(e.geometry)), h: t.name === 'Lennonova zeď' ? 3 : Math.min(12, num(t.height) ?? (t.barrier === 'city_wall' ? 6 : 2.2)), ...(t.name && { n: t.name }) }); continue; }
  if (t.leisure === 'outdoor_seating') { const [x, z] = centroid(pts(e.geometry)); points.push({ k: 'seating', x: +x.toFixed(1), z: +z.toFixed(1) }); continue; }
  if (t.amenity === 'fountain') { const [x, z] = centroid(pts(e.geometry)); points.push({ k: 'fountain', x: +x.toFixed(1), z: +z.toFixed(1), ...(t.name && { n: t.name }) }); continue; }
  const green = /park|garden|playground/.test(t.leisure ?? '') ? 'park' : /grass|meadow|flowerbed|vineyard|orchard/.test(t.landuse ?? '') || /scrub|grassland/.test(t.natural ?? '') ? 'grass' : t.landuse === 'forest' || t.natural === 'wood' ? 'wood' : '';
  if (green && !t.building) { addGreen(green, e); continue; }
  if (t.natural === 'tree_row' && e.geometry) {
    const l = pts(e.geometry);
    for (let i = 1; i < l.length; i++) { const L = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); for (let d = 0; d < L; d += 8) points.push({ k: 'tree', x: +(l[i - 1][0] + ((l[i][0] - l[i - 1][0]) * d) / L).toFixed(1), z: +(l[i - 1][1] + ((l[i][1] - l[i - 1][1]) * d) / L).toFixed(1) }); }
    continue;
  }
  if (t['area:highway'] || (t.highway && (t.area === 'yes' || e.type === 'relation'))) {
    if ((num(t.layer) ?? 0) >= 0 && !t.indoor) for (const p of polys(e)) plazas.push({ k: /footway|pedestrian|path/.test(t.highway ?? t['area:highway']) ? 'ped' : 'road', o: flat(p.outer), ...(p.holes.length && { h: p.holes.map(flat) }) });
    continue;
  }
  if (!t.highway || /corridor|elevator|platform|construction|proposed/.test(t.highway) || t.indoor || (num(t.layer) ?? 0) < 0 && t.tunnel !== 'building_passage' || (t.tunnel && t.tunnel !== 'building_passage')) continue;
  const veh = VEH[t.highway];
  const k: Road['k'] = t.highway === 'steps' ? 'steps' : veh ? 'road' : t.highway === 'pedestrian' ? 'ped' : 'foot';
  const p = pts(e.geometry);
  if (p.length < 2) continue;
  roads.push({ k, w: num(t.width) ?? veh ?? (k === 'ped' ? 6 : 2.2), p: flat(p), ...(t.name && { n: t.name }), ...(t.bridge && t.bridge !== 'no' && { br: 1 as const }), ...(t.tunnel && { tn: 1 as const }), ...(k === 'foot' && /^(crossing|traffic_island)$/.test(t.footway ?? '') && { cr: (/^(zebra|yes)$/.test(t['crossing:markings'] ?? '') || t.crossing === 'zebra' ? 2 : 1) as 1 | 2 }) });
}

// Balustrady mostów są w OSM murami na poziomie wody; mosty budujemy osobno.
const decks = bridges.map((b) => unpack(b.o));
const onDeck = (w: CityData['walls'][number]) => { const p = unpack(w.p); return p.some((q, i) => i > 0 && decks.some((d) => pointInRing((q[0] + p[i - 1][0]) / 2, (q[1] + p[i - 1][1]) / 2, d))); };
// Linie tramwajowe: tory w kolejności przejazdu, przycięte do okolicy spaceru, i przystanki na swoim miejscu.
interface Rel { type: string; id: number; tags?: Record<string, string>; members?: { type: string; ref: number; role: string }[]; geometry?: { lat: number; lon: number }[]; lat?: number; lon?: number }
const transit = (JSON.parse(readFileSync(new URL('../.cache/transit.json', import.meta.url), 'utf8')) as { elements: Rel[] }).elements;
const ways = new Map(transit.filter((e) => e.type === 'way').map((e) => [e.id, e.geometry!.map((g) => project(g.lat, g.lon))])), nodes = new Map(transit.filter((e) => e.type === 'node').map((e) => [e.id, e]));
const near = ([x, z]: P2) => x > -1400 && x < 1300 && z > -1090 && z < 760, lines: CityData['lines'] = [];
for (const r of transit) {
  if (r.type !== 'relation' || r.tags?.route !== 'tram') continue;
  const parts: P2[][] = []; let cur: P2[] = [];
  const gap = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]), list = r.members!.filter((m) => m.type === 'way' && m.role === '').map((m) => ways.get(m.ref) ?? null);
  list.forEach((w, i) => {
    if (!w) { if (cur.length) parts.push(cur); cur = []; return; }
    let p = w; const next = list[i + 1];
    if (cur.length) { const e = cur[cur.length - 1]; if (gap(e, w[w.length - 1]) < gap(e, w[0])) p = [...w].reverse(); if (gap(e, p[0]) > 3) { parts.push(cur); cur = []; } }
    else if (next && Math.min(gap(w[0], next[0]), gap(w[0], next[next.length - 1])) < Math.min(gap(w[w.length - 1], next[0]), gap(w[w.length - 1], next[next.length - 1]))) p = [...w].reverse();
    cur.push(...(cur.length ? p.slice(1) : p));
  });
  if (cur.length) parts.push(cur);
  for (const full of parts) {
    let run: P2[] = []; const runs: P2[][] = []; for (const p of full) { if (near(p)) run.push(p); else { if (run.length > 1) runs.push(run); run = []; } } if (run.length > 1) runs.push(run);
    for (const l of runs) {
      const acc = [0]; for (let i = 1; i < l.length; i++) acc.push(acc[i - 1] + gap(l[i], l[i - 1])); if (acc[acc.length - 1] < 400) continue;
      const stops: { n: string; s: number }[] = [];
      for (const m of r.members!) {
        const nd = m.type === 'node' && /stop/.test(m.role) ? nodes.get(m.ref) : null; if (!nd?.tags?.name) continue;
        const q = project(nd.lat!, nd.lon!); let best = 6, s = -1; for (let i = 0; i + 1 < l.length; i++) { const L = acc[i + 1] - acc[i] || 1, t = Math.max(0, Math.min(1, ((q[0] - l[i][0]) * (l[i + 1][0] - l[i][0]) + (q[1] - l[i][1]) * (l[i + 1][1] - l[i][1])) / L ** 2)), d = Math.hypot(q[0] - l[i][0] - (l[i + 1][0] - l[i][0]) * t, q[1] - l[i][1] - (l[i + 1][1] - l[i][1]) * t); if (d < best) { best = d; s = acc[i] + L * t; } }
        if (s > 45 && s < acc[acc.length - 1] - 20) stops.push({ n: nd.tags.name, s: +s.toFixed(1) });
      }
      if (stops.length) lines.push({ ref: r.tags.ref, to: r.tags.to ?? '', p: flat(l), stops: stops.sort((a, b) => a.s - b.s) });
    }
  }
}
const metro = transit.filter((e) => e.type === 'node' && e.tags?.railway === 'subway_entrance').map((e) => project(e.lat!, e.lon!)).filter((p) => inBox(p)).map((p) => p.map((v) => +v.toFixed(1)) as P2);
const seed = ((s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; })(4711), rim = (p: P2) => !inBox(p, -45);
const drives = makeDrives(core as Parameters<typeof makeDrives>[0], (a, b) => project(a, b) as P2, rim, seed, 26);
const lots = read('parking').filter((e) => e.geometry && /^(street_side|surface|lane)$/.test(e.tags?.parking ?? (e.tags?.amenity === 'parking_space' ? 'surface' : ''))).map((e) => ({ ring: cleanRing(pts(e.geometry)), orientation: e.tags!.orientation })).filter((l): l is { ring: P2[]; orientation: string } => !!l.ring && l.ring.length > 3 && inBox(centroid(l.ring)));
const parking = slots(lots, seed).flatMap(([x, z, a]) => [Math.round(x * 10), Math.round(z * 10), Math.round(a * 100)]);
const buses = makeBuses(transit as Parameters<typeof makeBuses>[0], (a, b) => project(a, b) as P2, near, buildings.filter((b) => b.b <= 2.6 && b.k !== 'roof' && b.e >= 0.6).map((b) => unpack(b.o)));
for (const b of buses) console.log(b.ref, b.to, `${b.p.length} m`, b.stops.map((s) => `${s.n} ${s.s}`).join(', '));
const city: CityData = { lines, metro, drives, buses, parking, buildings, far, roads, plazas, water, ponds, greens, walls: walls.filter((w) => !onDeck(w)), trams, points, bridges, terrain };
const json = JSON.stringify(city);
writeFileSync(new URL('../public/data/prague.json', import.meta.url), json);
const kinds: Record<string, number> = {};
for (const p of points) kinds[p.k] = (kinds[p.k] ?? 0) + 1;
console.log((json.length / 1e6).toFixed(2), 'MB', { budynki: buildings.length, dalekie: far.length, drogi: roads.length, zieleń: greens.length, woda: water.length, mosty: bridges.length, mury: walls.length, tory: trams.length, bezSzkieletu: skFail }, kinds);
