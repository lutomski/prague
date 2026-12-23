import * as THREE from 'three';
import type { CityData } from '../data/types.ts';
import type { P2 } from '../data/geo.ts';
import type { Materials } from '../world/materials.ts';
import { merge, part } from '../world/parts.ts';
import { SURFACE } from '../world/wetness.ts';
import { Kit } from './details.ts';

/** Wschodnia strona Rynku według zdjęć: pałac Kinskich, dom Pod Kamiennym Dzwonem i szkoła Tyńska. */
interface Front { id: number; /** od lewej do prawej, patrząc z Rynku */ line: P2[]; w: number }
const front = (id: number, line: P2[]): Front => ({ id, line, w: line.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0) });
export const FRONTS = {
  kinsky: front(479284818, [[750.7, -144.8], [752.1, -138.8], [753.8, -130], [760.5, -107.4]]),
  bell: front(462411200, [[771.6, -112.6], [776.8, -101.8]]),
  school: front(30825032, [[778.7, -97.8], [784.5, -79.8]]),
};
/** Kolor ścian domów, których front jest wymodelowany; `stone` to goły kamień zamiast tynku. */
export const PLASTERED: ReadonlyMap<number, { wall: string; front: string; stone?: true }> = new Map([
  [FRONTS.kinsky.id, { wall: '#ddd0ba', front: '#e0d4bf' }], [FRONTS.bell.id, { wall: '#d9bba8', front: '#b9aa88', stone: true }], [FRONTS.school.id, { wall: '#cbb097', front: '#cbb097' }],
]);
const same = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.2;
export function isFront(id: number, a: P2, b: P2): boolean { return Object.values(FRONTS).some((f) => f.id === id && f.line.some((p, i) => i > 0 && ((same(f.line[i - 1], a) && same(p, b)) || (same(f.line[i - 1], b) && same(p, a))))); }
/** Punkt fasady i jej kierunek w odległości `u` od lewego końca. */
export function along(line: P2[], u: number): { x: number; z: number; nx: number; nz: number } {
  for (let i = 1; ; i++) { const a = line[i - 1], b = line[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (u > L && i + 1 < line.length) { u -= L; continue; } const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; return { x: a[0] + dx * u, z: a[1] + dz * u, nx: -dz, nz: dx }; }
}

const WHITE = '#dcd2c0', CREAM = '#cdc0a8', PINK = '#bf7d66', SALMON = '#cc977f', DARK = '#6f675b', GLASS = '#56687a', TILE = '#a8492e';
const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, r?: [number, number, number]) => part(new THREE.BoxGeometry(w, h, d), c, { p: [x, y + h / 2, z], r });
const ball = (r: number, c: string, x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1]) => part(new THREE.SphereGeometry(r, 8, 6), c, { p: [x, y, z], s });
const post = (r: number, h: number, c: string, x: number, y: number, z: number, n = 12) => part(new THREE.CylinderGeometry(r * 0.88, r, h, n), c, { p: [x, y + h / 2, z] });
/** Szyba, która wie, o której gaśnie w niej światło; udział zapalonych okien jest wspólny dla miasta. */
let nth = 0;
function pane(g: THREE.BufferGeometry): THREE.BufferGeometry { const own = (++nth * 0.6180339887) % 1, uv = g.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, own, (own * 7) % 1); return g; }
/** 0..1: czy okno z progiem `own` świeci, gdy w mieście pali się ułamek `share` okien. */
export const lit = (share: number, own: number): number => Math.max(0, Math.min(1, (share - own) / 0.03));
function panes(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, side: THREE.DoubleSide }); m.defines = { ...m.defines, USE_UV: '' };
  m.onBeforeCompile = (sh) => { sh.uniforms.uLit = SURFACE.uLit; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLit;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += clamp((uLit - vUv.x) / 0.03, 0.0, 1.0) * mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.62, 0.3), vUv.y) * (0.45 + 0.35 * vUv.y);'); };
  m.customProgramCacheKey = () => 'okna Rynku'; return m;
}
/** Prostokątne okno z ramą, szprosami i parapetem. */
export function sash(k: Kit, u: number, y: number, w: number, h: number, o: { frame?: string; pane?: string; cross?: number; out?: number } = {}) {
  const had = [k.stone.length, k.plain.length, k.glow.length], c = o.frame ?? WHITE, t = 0.15; k.stone.push(box(w + t * 2, t, 0.26, c, u, y + h, 0.02), box(w + t * 3.4, 0.13, 0.42, c, u, y - 0.13, 0.05)); for (const s of [-1, 1]) k.stone.push(box(t, h, 0.26, c, u + s * (w / 2 + t / 2), y, 0.02));
  k.glow.push(pane(box(w, h, 0.03, o.pane ?? GLASS, u, y, 0.03))); k.plain.push(box(0.06, h, 0.07, '#f4f0e6', u, y, 0.05)); const n = o.cross ?? 2; for (let i = 1; i <= n; i++) k.plain.push(box(w, i === n ? 0.08 : 0.045, 0.07, '#f4f0e6', u, y + (h * i) / (n + 1) + (i === n ? 0.1 : 0), 0.05));
  if (o.out) for (const [l, n0] of [[k.stone, had[0]], [k.plain, had[1]], [k.glow, had[2]]] as const) for (let i = n0; i < l.length; i++) l[i].translate(0, 0, o.out);
}
/** Rokokowy stiuk: muszla z girlandami i falującym naczółkiem. */
function rocaille(k: Kit, u: number, y: number, s: number, hood: boolean) {
  k.stone.push(ball(0.24 * s, PINK, u, y + 0.3 * s, 0.14, [1, 1.15, 0.6])); for (const q of [-1, 1]) { k.stone.push(ball(0.15 * s, SALMON, u + q * 0.3 * s, y + 0.2 * s, 0.13, [1.4, 0.9, 0.6]), ball(0.11 * s, PINK, u + q * 0.55 * s, y + 0.08 * s, 0.12, [1.4, 0.8, 0.6]), ball(0.08 * s, PINK, u + q * 0.7 * s, y - 0.12 * s, 0.12, [0.8, 1.6, 0.6])); }
  if (hood) { k.stone.push(part(new THREE.TorusGeometry(0.5 * s, 0.085, 5, 14, Math.PI * 0.76), CREAM, { p: [u, y + 0.28 * s, 0.17], r: [0, 0, Math.PI * 0.12] })); for (const q of [-1, 1]) k.stone.push(box(0.42 * s, 0.13, 0.3, CREAM, u + q * 0.66 * s, y + 0.42 * s, 0.12)); }
}

function kinsky(k: Kit, y: number) {
  const { line, w } = FRONTS.kinsky, a = w / 13, H = 14.7, at = (u: number, draw: () => void) => k.at(along(line, u), y, draw), axis = (i: number) => (i + 0.5) * a;
  // Pasy biegną osobno po obu odcinkach lekko załamanej fasady.
  let from = 0; for (let i = 1; i < line.length; i++) {
    const L = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]), mid = from + L / 2; at(mid, () => {
      k.stone.push(box(L, 0.7, 0.3, '#a79d8c', 0, 0, 0.03), box(L + 0.1, 0.3, 0.5, CREAM, 0, 4.75, 0.05), box(L + 0.1, 0.24, 0.34, WHITE, 0, 9.35, 0.03), box(L + 0.2, 0.4, 0.5, WHITE, 0, H - 0.95, 0.1), box(L + 0.5, 0.28, 1.0, CREAM, 0, H - 0.5, 0.2), box(L + 0.7, 0.2, 1.4, WHITE, 0, H - 0.22, 0.25));
      for (let q = 1.15; q < 4.6; q += 0.52) k.stone.push(box(L, 0.4, 0.14, '#ece1cb', 0, q, 0.02)); for (let q = -L / 2 + 0.3; q < L / 2; q += 0.55) k.stone.push(box(0.2, 0.18, 0.3, CREAM, q, H - 0.68, 0.45));
    }); from += L;
  }
  for (let i = 0; i < 13; i++) at(axis(i), () => {
    const door = i === 3 || i === 9, near = Math.abs(i - 3) === 1 || Math.abs(i - 9) === 1; if (!door && !near) { sash(k, 0, 1.6, 1.2, 1.75, { cross: 1, out: 0.1 }); for (let q = -2; q <= 2; q++) k.plain.push(box(0.03, 1.75, 0.03, '#2c2a28', q * 0.24, 1.6, 0.24)); }
    sash(k, 0, 5.65, 1.25, 2.55); rocaille(k, 0, 8.42, 1, true); sash(k, 0, 10.35, 1.2, 2.05); for (const s of [-1, 1]) k.stone.push(ball(0.12, SALMON, s * 0.34, 10.02, 0.1, [2.2, 0.8, 0.6])); k.stone.push(ball(0.16, PINK, 0, 10.0, 0.12, [1.3, 0.9, 0.6]), ball(0.13, PINK, 0, 12.75, 0.12, [2.4, 0.8, 0.6]));
  });
  // Wielkie pilastry z różowymi kapitelami na brzegach ryzalitów i fasady.
  for (const e of [0.12, 2, 5, 8, 11, 12.88]) at(e * a, () => { k.stone.push(box(0.62, 8.3, 0.34, WHITE, 0, 5.05, 0.05), box(0.8, 0.3, 0.44, CREAM, 0, 5.05, 0.06), box(0.84, 0.16, 0.5, CREAM, 0, 13.32, 0.08)); for (const [x, q] of [[0, 12.9], [-0.22, 13.1], [0.22, 13.1], [-0.18, 12.66], [0.18, 12.66]]) k.stone.push(ball(0.15, PINK, x, q, 0.22, [1.1, 0.9, 0.5])); });
  for (const c of [3, 9]) at(axis(c), () => {
    // Portal: przejazd pod łukiem, po dwie pary kolumn, nad nimi balkon.
    const arch = new THREE.Shape(); arch.moveTo(-1.35, 0); arch.lineTo(1.35, 0); arch.lineTo(1.35, 2.75); arch.absarc(0, 2.75, 1.35, 0, Math.PI, false); arch.lineTo(-1.35, 0); k.plain.push(part(new THREE.ShapeGeometry(arch, 14), '#1f1914', { p: [0, 0, 0.21] })); k.stone.push(part(new THREE.TorusGeometry(1.47, 0.15, 6, 20, Math.PI), CREAM, { p: [0, 2.75, 0.24] }), ball(0.28, PINK, 0, 4.35, 0.32, [1, 1.2, 0.7])); for (const s of [-1, 1]) k.stone.push(box(0.3, 2.75, 0.3, CREAM, s * 1.47, 0, 0.2));
    for (const s of [-1, 1]) for (const x of [2.05, 2.75]) k.stone.push(box(0.62, 0.55, 0.62, DARK, s * x, 0, 0.85), post(0.23, 3.3, '#a3937a', s * x, 0.55, 0.85), box(0.58, 0.3, 0.58, DARK, s * x, 3.85, 0.85)); k.stone.push(box(6.6, 0.4, 1.0, DARK, 0, 4.15, 0.75));
    // Trójkątny fronton z płaskorzeźbą i figurami na bokach.
    const W = 3 * a + 0.5, P = 2.35, tri = new THREE.Shape(); tri.moveTo(-W / 2, 0); tri.lineTo(W / 2, 0); tri.lineTo(0, P); tri.closePath(); k.stone.push(part(new THREE.ExtrudeGeometry(tri, { depth: 2.4, bevelEnabled: false }), WHITE, { p: [0, H, -2.05] })); const sl = Math.atan2(P, W / 2), len = Math.hypot(P, W / 2) + 0.3;
    for (const s of [-1, 1]) { k.stone.push(box(len, 0.24, 1.0, CREAM, (s * W) / 4, H + P / 2 + 0.02, 0.35, [0, 0, -s * sl]), box(len, 0.1, 2.9, TILE, (s * W) / 4, H + P / 2 + 0.22, -0.7, [0, 0, -s * sl])); k.figure(s * W * 0.33, H + 0.95, 0.1, 1.55, DARK); } k.figure(0, H + P + 0.25, 0.1, 1.5, DARK);
    k.stone.push(ball(0.55, PINK, 0, H + 0.95, 0.4, [1, 1, 0.45]), ball(0.3, WHITE, 0, H + 1.0, 0.62, [1, 1.2, 0.5])); for (const s of [-1, 1]) for (let q = 1; q < 5; q++) k.stone.push(ball(0.34 - q * 0.045, q % 2 ? SALMON : PINK, s * q * 0.68, H + 0.68 - q * 0.07, 0.38, [1.5, 0.9, 0.45]));
  });
  // Długi balkon łączy oba portale; balustrada attyki z figurami stoi między frontonami.
  for (let i = 2; i < 11; i++) at(axis(i), () => { k.stone.push(box(a + 0.1, 0.26, 1.35, DARK, 0, 4.98, 0.7), box(0.34, 0.6, 0.9, DARK, -a / 2, 4.4, 0.55)); k.rail(a, 5.24, 1.28, 0.85, DARK, 0.5); });
  for (const e of [2, 11]) at(e * a, () => k.stone.push(box(0.2, 0.85, 1.25, DARK, 0, 5.24, 0.7)));
  for (let i = 5; i < 8; i++) at(axis(i), () => { k.stone.push(box(a, 0.3, 0.6, CREAM, 0, H, 0.1)); k.rail(a, H + 0.3, 0.1, 1.05, DARK, 0.5); k.figure(-a / 2 + 0.2, H + 1.4, 0.1, 1.6, DARK); if (i === 7) k.figure(a / 2 - 0.2, H + 1.4, 0.1, 1.6, DARK); });
  // Boczne lukarny z okrągłym oknem.
  for (const e of [1, 12]) at(e * a, () => { k.stone.push(box(2.1, 2.0, 2.2, WHITE, 0, H, -0.7), part(new THREE.CylinderGeometry(1.05, 1.05, 2.2, 18, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2), WHITE, { p: [0, H + 2.0, -0.7] }), part(new THREE.TorusGeometry(0.52, 0.1, 6, 20), PINK, { p: [0, H + 1.6, 0.42] })); k.plain.push(part(new THREE.CircleGeometry(0.5, 20), GLASS, { p: [0, H + 1.6, 0.42] }), box(0.05, 1, 0.05, WHITE, 0, H + 1.1, 0.43), box(1, 0.05, 0.05, WHITE, 0, H + 1.58, 0.43)); for (const s of [-1, 1]) k.stone.push(part(new THREE.TorusGeometry(0.42, 0.15, 6, 12, Math.PI), CREAM, { p: [s * 1.35, H + 0.25, 0.2], r: [0, 0, s > 0 ? -0.5 : 0.5] })); });
}

function stoneBell(k: Kit, y: number) {
  const { line, w } = FRONTS.bell, S = '#a89a7c', L = '#b8aa89', D = '#8d8067';
  k.at(along(line, w / 2), y, () => {
    k.stone.push(box(w + 0.1, 0.8, 0.3, D, 0, 0, 0.02)); k.course(w, 6.5, L, 0.12, 0.28); k.course(w, 12.0, L, 0.12, 0.28); k.course(w, 17.4, L, 0.2, 0.5); k.stone.push(box(w + 0.3, 2.2, 0.35, L, 0, 17.9, 0.02), box(w + 0.6, 0.26, 0.6, D, 0, 20.05, 0.05));
    for (const f of [7.6, 13.0]) { for (const u of [-3.5, 0, 3.5]) { k.window(u, f, 1.45, 3.25, { c: L, bars: 1, frame: 0.24 }); k.glow.push(pane(k.plain.pop()!)); for (const s of [-1, 1]) k.pinnacle(u + s * 1.12, f + 1.7, 0.16, 2.2, 0.17, S); } for (const u of [-5.3, -1.75, 1.75, 5.3]) k.niche(u, f + 1.1, 1.25); }
    k.window(0, 0, 2.1, 4.9, { c: L, bars: 0, frame: 0.5, pane: '#2a2018' }); k.stone.push(box(2.1, 0.16, 0.2, D, 0, 2.7, 0.12)); for (const u of [-4, 4]) sash(k, u, 1.7, 1.0, 1.5, { frame: D, cross: 1 });
    // Kamienny dzwon na narożniku, od którego dom wziął nazwę.
    const B = (a: number, b: number) => new THREE.Vector2(a, b); k.stone.push(part(new THREE.LatheGeometry([B(0, 0.02), B(0.5, 0), B(0.46, 0.1), B(0.34, 0.3), B(0.28, 0.6), B(0.22, 0.78), B(0, 0.84)], 16), '#8f8266', { p: [w / 2, 5.0, 0.2] }), box(0.5, 0.3, 0.5, D, w / 2, 5.85, 0.12), box(0.24, 0.3, 0.24, D, w / 2, 5.6, 0.18));
  });
}

function school(k: Kit, y: number) {
  const { line, w } = FRONTS.school, P = '#cbb097', H = 9.2;
  k.at(along(line, w / 2), y, () => {
    // Podcienia w parterze: cztery szerokie łuki z ciemnym wnętrzem.
    k.stone.push(box(w, 0.6, 0.3, '#a99a86', 0, 0, 0.02)); for (const u of [-7, -2.35, 2.35, 7]) k.window(u, 0, 3.2, 3.9, { round: true, c: '#c9b79d', pane: '#241c17', bars: 0, frame: 0.3 }); k.stone.push(box(w + 0.1, 0.22, 0.4, WHITE, 0, 4.55, 0.03));
    for (const u of [-7.7, -5.4, -3.1, 3.1, 5.4, 7.7]) sash(k, u, 5.75, 1.1, 1.75, { cross: 1 }); k.stone.push(box(w + 0.1, 0.2, 0.36, WHITE, 0, H - 0.75, 0.03), box(w + 0.2, 0.22, 0.56, WHITE, 0, H - 0.1, 0.05));
    // Fresk Marii w kamiennej ramie między oknami.
    const f = new THREE.Shape(); f.moveTo(-0.95, 0); f.lineTo(0.95, 0); f.lineTo(0.95, 2.1); f.quadraticCurveTo(0.9, 2.75, 0, 2.95); f.quadraticCurveTo(-0.9, 2.75, -0.95, 2.1); f.closePath(); const flat = (g: THREE.BufferGeometry, c: string, x: number, q: number, z: number, s: [number, number, number] = [1, 1, 1]) => k.plain.push(part(g, c, { p: [x, 5.1 + q, z], s }));
    k.stone.push(part(new THREE.ShapeGeometry(f, 12), '#8f7a5e', { p: [0, 4.97, 0.09], s: [1.17, 1.1, 1] }), box(2.5, 0.16, 0.45, '#8f7a5e', 0, 4.85, 0.05)); flat(new THREE.ShapeGeometry(f, 12), '#b79a72', 0, 0, 0.12);
    const cloak = new THREE.Shape(); cloak.moveTo(-0.56, 0.35); cloak.lineTo(0.56, 0.35); cloak.quadraticCurveTo(0.42, 1.3, 0.2, 1.98); cloak.quadraticCurveTo(0, 2.3, -0.2, 1.98); cloak.quadraticCurveTo(-0.42, 1.3, -0.56, 0.35); cloak.closePath(); const dress = new THREE.Shape(); dress.moveTo(-0.24, 0.35); dress.lineTo(0.24, 0.35); dress.lineTo(0.13, 1.72); dress.lineTo(-0.13, 1.72); dress.closePath();
    flat(new THREE.CircleGeometry(0.68, 24), '#d2b26a', 0, 1.62, 0.13, [0.95, 1.15, 1]); flat(new THREE.ShapeGeometry(cloak, 10), '#3f567a', 0, 0, 0.14); flat(new THREE.ShapeGeometry(dress), '#93403a', 0, 0, 0.15); flat(new THREE.CircleGeometry(0.14, 16), '#e0bd9f', 0, 1.88, 0.16, [0.85, 1.12, 1]); flat(new THREE.RingGeometry(0.25, 0.29, 24), '#f0d58a', 0, 1.92, 0.155);
    flat(new THREE.CircleGeometry(0.17, 14), '#eadfc8', 0.16, 1.28, 0.16, [0.8, 1.25, 1]); flat(new THREE.CircleGeometry(0.085, 12), '#e0bd9f', 0.18, 1.55, 0.165); for (const s of [-1, 1]) { flat(new THREE.CircleGeometry(0.2, 12), '#d9cbb0', s * 0.6, 0.3, 0.145, [1.2, 0.7, 1]); flat(new THREE.CircleGeometry(0.09, 10), '#e0bd9f', s * 0.68, 2.05, 0.145); }
    // Dwa weneckie szczyty: pięć pól z półkolami, każde z kulą, coraz wyżej ku środkowi.
    for (const c of [-w / 4, w / 4]) {
      const b = w / 10, top = [1.7, 3.15, 4.5, 3.15, 1.7]; top.forEach((h, i) => { const u = c + (i - 2) * b; k.stone.push(box(b, h, 0.5, P, u, H, -0.15), part(new THREE.CylinderGeometry(b / 2, b / 2, 0.5, 20, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2), P, { p: [u, H + h, -0.15] }), part(new THREE.TorusGeometry(b / 2 - 0.04, 0.11, 6, 18, Math.PI), WHITE, { p: [u, H + h, 0.1] }), box(b, 0.15, 0.62, WHITE, u, H + h - 0.12, -0.15), ball(0.17, WHITE, u, H + h + b / 2 + 0.2, -0.1), box(0.12, 0.14, 0.12, WHITE, u, H + h + b / 2, -0.1)); });
      for (let i = 0; i <= 5; i++) { const h = Math.max(top[i - 1] ?? 0, top[i] ?? 0); k.stone.push(box(0.2, h, 0.14, WHITE, c + (i - 2.5) * b * (i % 5 ? 1 : 0.96), H, 0.15)); }
      for (const x of [-1.5, -0.5, 0.5, 1.5]) sash(k, c + x * b * 0.62 + (x > 0 ? 0.1 : -0.1), H + 0.75, 0.62, 0.78, { pane: '#5b3a28', cross: 0, out: 0.1 });
      const roof = new THREE.Shape(); roof.moveTo(-b * 2.3, 0); roof.lineTo(b * 2.3, 0); roof.lineTo(0, 4.7); roof.closePath(); k.stone.push(part(new THREE.ExtrudeGeometry(roof, { depth: 7, bevelEnabled: false }), TILE, { p: [c, H, -7.4] }));
    }
  });
}

export function createEastSide(city: CityData, bases: ArrayLike<number>, mat: Materials): THREE.Group {
  const o = new THREE.Group(), plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, side: THREE.DoubleSide }), glass = panes(), base = (id: number) => bases[city.buildings.findIndex((b) => b.id === id)];
  for (const [draw, f, m] of [[kinsky, FRONTS.kinsky, mat.trim], [stoneBell, FRONTS.bell, mat.stone], [school, FRONTS.school, mat.trim]] as const) { const k = new Kit(); draw(k, base(f.id)); for (const [l, q] of [[k.stone, m], [k.plain, plain], [k.glow, glass]] as const) { const e = new THREE.Mesh(merge(l), q); e.castShadow = q === m; e.receiveShadow = true; o.add(e); } }
  o.name = 'wschodnia strona Rynku'; return o;
}
