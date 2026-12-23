import * as THREE from 'three';
import type { CityData } from '../data/types.ts';
import { unpack } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import type { Materials } from '../world/materials.ts';
import { merge, part, tube } from '../world/parts.ts';
import { grain } from './bridgeSaints.ts';
import { Kit, faceTowards } from './details.ts';
import type { Face } from './details.ts';
import { mosaicTexture } from './mosaic.ts';

/** Kościoły według zdjęć: św. Salwator przy moście, wierzch św. Mikołaja na Małej Stranie i Złota Brama katedry. */
export const NICHOLAS = { dome: 420783554, lantern: 420783555, bell: 421068716 } as const, GATE = 279536188, PORCH = 1568419039, SALVATOR = 1269006776;
/** Kościoły, którym mapa daje kolor piaskowca, choć mają barokowy tynk. */
export const BAROQUE: ReadonlyMap<number, string> = new Map([[420533160, '#e0d3b6'], [420533161, '#e0d3b6'], [420533162, '#e0d3b6'], [SALVATOR, '#dccfb2']]);
/** Bryły z mapy zastąpione w całości i takie, które tracą tylko dach. */
export const REPLACED: ReadonlySet<number> = new Set([NICHOLAS.lantern, PORCH]), UNROOFED: ReadonlySet<number> = new Set([NICHOLAS.dome, NICHOLAS.bell]);

const CREAM = '#e2d6bb', LIGHT = '#efe6d0', SHADE = '#c3b697', DARK = '#6d665a', WHITE = '#e8e2d4', COPPER = '#8db7a3', DEEP = '#6f9c89', STONE = '#b8a888', PALE = '#cbbfa4', PANE = '#1b2026';
const ring = (city: CityData, id: number): P2[] => unpack(city.buildings.find((b) => b.id === id)!.o);
export const salvatorFront = (city: CityData): Face => faceTowards(ring(city, SALVATOR), -1, 0, 12);
export const southTransept = (city: CityData): Face => faceTowards(ring(city, GATE), 0, 1, 8);
const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, r?: [number, number, number]) => part(new THREE.BoxGeometry(w, h, d), c, { p: [x, y + h / 2, z], r });
const ball = (r: number, c: string, x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1]) => part(new THREE.SphereGeometry(r, 10, 7), c, { p: [x, y, z], s });
const turn = (prof: [number, number][], c: string, x: number, y: number, z: number, seg = 12, yaw = 0) => part(new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), seg).rotateY(yaw), c, { p: [x, y, z] });
const slab = (s: THREE.Shape, depth: number, c: string, x: number, y: number, z: number) => part(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 14 }), c, { p: [x, y, z] });
const vase = (k: Kit, u: number, y: number, d: number) => k.stone.push(turn([[0, 0], [0.32, 0], [0.32, 0.18], [0.13, 0.34], [0.34, 0.8], [0.38, 1.05], [0.2, 1.25], [0.26, 1.38], [0, 1.5]], DARK, u, y, d));

/** Trzy arkady jak łuk triumfalny, balustrada ze świętymi i szczyt ze spływami. */
function salvator(k: Kit, W: number) {
  const pil = (u: number, y: number, h: number, w: number, d: number) => { k.stone.push(box(w, h, 0.34, LIGHT, u, y, d), box(w + 0.24, 0.42, 0.5, SHADE, u, y, d), box(w + 0.3, 0.2, 0.56, LIGHT, u, y + h - 0.2, d)); for (const [x, q] of [[-0.3, 0.42], [0, 0.5], [0.3, 0.42], [-0.16, 0.7], [0.16, 0.7]]) k.stone.push(ball(0.16, SHADE, u + x * w, y + h - q, d + 0.2, [1.1, 1, 0.6])); };
  k.stone.push(box(W + 0.1, 12, 0.3, CREAM, 0, 0, -0.14), box(W + 0.4, 0.8, 0.5, SHADE, 0, 0, 0));
  for (const [u, w, h] of [[0, 5, 7.9], [-6.8, 3.4, 6.3], [6.8, 3.4, 6.3]]) {
    k.window(u, 0, w, h, { round: true, c: LIGHT, pane: '#2b231c', bars: 0, frame: 0.42 }); k.stone.push(ball(0.42, SHADE, u, h + 0.18, 0.34, [0.8, 1.2, 0.6]));
    // W głębi arkady: drzwi i okno nad nimi.
    k.plain.push(box(w * 0.42, h * 0.42, 0.04, '#5a3b24', u, 0, 0.08), box(w * 0.5, 0.16, 0.08, '#8d7f68', u, h * 0.43, 0.08), box(w * 0.34, h * 0.2, 0.04, '#41525f', u, h * 0.52, 0.08), box(0.05, h * 0.42, 0.06, '#2f1e12', u, 0, 0.09));
  }
  for (const u of [-9.75, -4.55, -3.55, 3.55, 4.55, 9.75]) pil(u, 0.3, 9.1, 0.72, 0.18);
  k.course(W, 9.4, LIGHT, 0.24, 0.4); k.stone.push(box(W + 0.4, 1.3, 0.5, CREAM, 0, 9.8, 0)); for (let i = 0; i < 24; i++) k.stone.push(ball(0.2, SHADE, -W / 2 + (W * (i + 0.5)) / 24, 10.4 + (i % 2 ? 0.12 : -0.08), 0.24, [1.5, 0.8, 0.5])); k.course(W, 11.1, SHADE, 0.45, 0.7);
  // Balustrada z kamiennych tralek.
  k.stone.push(box(W + 0.2, 0.22, 0.5, SHADE, 0, 11.95, 0.1), box(W + 0.2, 0.2, 0.55, SHADE, 0, 13.05, 0.1)); for (let u = -W / 2 + 0.35; u < W / 2; u += 0.42) k.stone.push(turn([[0.1, 0], [0.07, 0.12], [0.14, 0.4], [0.06, 0.72], [0.1, 0.88]], LIGHT, u, 12.17, 0.1, 6));
  for (const u of [-9.9, -7.3, -4.55, -3.05, 3.05, 4.55, 7.3, 9.9]) { k.stone.push(box(0.7, 1.3, 0.62, LIGHT, u, 11.95, 0.1)); if (Math.abs(u) === 7.3) vase(k, u, 13.25, 0.1); else k.figure(u, 13.25, 0.1, 2.35, DARK, { staff: Math.abs(u) === 4.55 }); }
  // Górna kondygnacja cofnięta o głębokość przedsionka.
  const D = -2.45, s = new THREE.Shape(); s.moveTo(-W / 2, 12); s.lineTo(W / 2, 12); s.lineTo(W / 2, 17.3); s.lineTo(W / 2 - 1.5, 17.3); s.lineTo(W / 2 - 1.5, 16.2); s.quadraticCurveTo(6.2, 16.6, 5.7, 21.6); s.lineTo(5.7, 23.6); s.lineTo(-5.7, 23.6); s.lineTo(-5.7, 21.6); s.quadraticCurveTo(-6.2, 16.6, -W / 2 + 1.5, 16.2); s.lineTo(-W / 2 + 1.5, 17.3); s.lineTo(-W / 2, 17.3); s.closePath(); k.stone.push(slab(s, 0.9, LIGHT, 0, 0, D - 0.7));
  for (const q of [-1, 1]) {
    k.stone.push(box(1.9, 0.3, 1.3, SHADE, q * (W / 2 - 0.75), 17.3, D - 0.2)); k.figure(q * (W / 2 - 1), 17.6, D - 0.1, 2.1, DARK); vase(k, q * (W / 2 - 0.2), 17.6, D - 0.1);
    k.stone.push(part(new THREE.TorusGeometry(0.55, 0.2, 7, 18), SHADE, { p: [q * (W / 2 - 2.3), 16.3, D + 0.3] }), tube([[q * 5.75, 21.6, D + 0.2], [q * 6.1, 19.2, D + 0.2], [q * 6.9, 17.4, D + 0.2], [q * 9, 16.25, D + 0.2]], 0.14, SHADE, 6, true));
    for (const u of [3.5, 4.75]) pil(q * u, 13, 9.3, 0.8, D + 0.25);
    const o = new THREE.Shape(); o.absellipse(0, 0, 0.85, 1.1, 0, Math.PI * 2, false, 0); k.stone.push(slab(o, 0.12, SHADE, q * 7.4, 14.6, D + 0.2)); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.stone.push(ball(0.2, SHADE, q * 7.4 + Math.cos(a) * 1.05, 14.6 + Math.sin(a) * 1.3, D + 0.28, [1, 1, 0.5])); }
  }
  const n = [k.stone.length, k.plain.length]; k.window(0, 12.9, 1.7, 2.5, { round: false, c: SHADE, pane: '#33424e', bars: 1, frame: 0.3 }); k.window(0, 16.6, 1.5, 3.2, { round: true, c: LIGHT, pane: '#a59a80', bars: 0, frame: 0.3 });
  for (const g of [...k.stone.slice(n[0]), ...k.plain.slice(n[1])]) g.translate(0, 0, D + 0.25);
  k.figure(0, 16.8, D + 0.55, 2, DARK); k.stone.push(part(new THREE.TorusGeometry(1.25, 0.16, 6, 16, Math.PI), SHADE, { p: [0, 20.2, D + 0.4], s: [1, 0.55, 1] }));
  k.stone.push(box(12, 0.5, 1.3, LIGHT, 0, 22.6, D), box(12.6, 0.45, 1.7, SHADE, 0, 23.3, D));
  const t = new THREE.Shape(); t.moveTo(-6, 0); t.lineTo(6, 0); t.lineTo(0, 3.2); t.closePath(); k.stone.push(slab(t, 0.9, LIGHT, 0, 23.7, D - 0.6)); const a = Math.atan2(3.2, 6), L = Math.hypot(3.2, 6) + 0.5;
  for (const q of [-1, 1]) { k.stone.push(box(L, 0.36, 1.5, SHADE, q * 3.02, 25.2, D - 0.05, [0, 0, -q * a])); for (let i = 1; i < 5; i++) k.stone.push(ball(0.4 - i * 0.05, SHADE, q * i * 0.85, 24.75 - i * 0.12, D + 0.32, [1.4, 0.9, 0.4])); for (const u of [3.1, 4.6]) { const y = 27 - (u / 6) * 3.2; k.stone.push(box(0.6, 0.6, 0.7, SHADE, q * u, y - 0.1, D)); k.figure(q * u, y + 0.5, D, 1.95, DARK); } }
  k.stone.push(ball(0.62, SHADE, 0, 24.95, D + 0.3, [0.85, 1.1, 0.4]), box(0.8, 0.8, 0.9, SHADE, 0, 26.8, D)); k.figure(0, 27.6, D, 2.5, DARK, { staff: true });
}

const DOME: [number, number][] = [[12.1, 49.9], [11.9, 50.6], [11.55, 52.3], [10.7, 54.6], [9.2, 56.9], [7, 58.9], [5, 60], [3.9, 60.5]];
/** Kopuła z żebrami i latarnią, w układzie środka bębna. */
export function greatDome(k: Kit) {
  const c = k.glow; c.push(turn(DOME, COPPER, 0, 0, 0, 48)); for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * Math.PI * 2; c.push(tube(DOME.map(([r, y]) => [Math.sin(a) * (r + 0.05), y, Math.cos(a) * (r + 0.05)]), 0.17, DEEP, 5, true)); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), at = (r: number, y: number, g: THREE.BufferGeometry, col: string) => part(g.rotateY(a), col, { p: [x * r, y, z * r] }); c.push(at(11.1, 53.6, new THREE.SphereGeometry(0.95, 12, 8).scale(1, 1.15, 0.75), DEEP)); k.plain.push(at(11.82, 53.55, new THREE.CircleGeometry(0.55, 16).scale(1, 1.2, 1), PANE)); }
  k.stone.push(turn([[4.1, 60.2], [4.1, 60.9], [3.5, 61.1], [2.85, 61.3], [2.85, 66.4], [3.5, 66.8], [3.7, 67.2], [0, 67.2]], WHITE, 0, 0, 0, 24));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, b = a + Math.PI / 8; const w = new THREE.Shape(); w.moveTo(-0.55, 0); w.lineTo(0.55, 0); w.lineTo(0.55, 3); w.absarc(0, 3, 0.55, 0, Math.PI, false); w.closePath(); k.plain.push(part(new THREE.ShapeGeometry(w, 8).rotateY(a), PANE, { p: [Math.sin(a) * 2.9, 62, Math.cos(a) * 2.9] })); k.stone.push(turn([[0.26, 0], [0.2, 0.25], [0.17, 4.7], [0.28, 5.1]], LIGHT, Math.sin(b) * 3.1, 61.2, Math.cos(b) * 3.1, 8)); }
  c.push(turn([[3.85, 67.2], [3.6, 67.9], [2.7, 69], [1.6, 69.8], [1.05, 70.6], [1.35, 71.4], [1.3, 72.1], [0.7, 73], [0.25, 74.2], [0.1, 76]], COPPER, 0, 0, 0, 24)); crown(k, 76);
}
const crown = (k: Kit, y: number) => k.gold.push(ball(0.36, '#ffffff', 0, y + 0.2, 0), box(0.1, 2.4, 0.1, '#ffffff', 0, y + 0.4, 0), box(1.1, 0.1, 0.1, '#ffffff', 0, y + 1.9, 0));
/** Łamany hełm dzwonnicy z ażurową latarnią, w układzie środka wieży. */
export function bellHelmet(k: Kit) {
  const q = Math.SQRT2, four = (p: [number, number][], c: string) => turn(p.map(([r, y]) => [r * q, y]), c, 0, 0, 0, 4, Math.PI / 4), flat = (g: THREE.BufferGeometry) => { g.computeVertexNormals(); return g; };
  k.glow.push(flat(four([[5.7, 54], [5.6, 54.5], [5, 55.4], [3.9, 56.5], [3.2, 58], [2.95, 59.6], [3.2, 59.9]], COPPER)), flat(four([[2.9, 65], [2.7, 65.6], [2, 66.7], [1.2, 67.7], [0.85, 68.6], [0.8, 69]], COPPER)), turn([[0.8, 69], [1.2, 69.7], [1.25, 70.4], [0.7, 71.4], [0.3, 72.8], [0.1, 75.6]], COPPER, 0, 0, 0, 16));
  k.stone.push(flat(four([[2.75, 59.9], [2.75, 60.4], [2.1, 60.5], [2.1, 64.4], [2.8, 64.7], [2.95, 65], [0, 65.02]], WHITE)));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2, w = new THREE.Shape(); w.moveTo(-0.7, 0); w.lineTo(0.7, 0); w.lineTo(0.7, 2.2); w.absarc(0, 2.2, 0.7, 0, Math.PI, false); w.closePath(); k.plain.push(part(new THREE.ShapeGeometry(w, 8).rotateY(a), PANE, { p: [Math.sin(a) * 2.13, 61, Math.cos(a) * 2.13] }));
    const b = a + Math.PI / 4, X = Math.sin(b) * 5.6 * 1.18, Z = Math.cos(b) * 5.6 * 1.18; k.glow.push(turn([[0.75, 54.3], [0.6, 55], [0.3, 55.6], [0.42, 56.2], [0.3, 56.9], [0.05, 58.2]], DEEP, X, 0, Z, 10)); k.gold.push(ball(0.13, '#ffffff', X, 58.3, Z)); }
  crown(k, 75.6);
}

/** Złota Brama: trzy ostre łuki i mozaika Sądu Ostatecznego; `W` to szerokość ganku. */
function goldenGate(k: Kit, W: number): THREE.BufferGeometry {
  const B = 3.96, arch = [-B, 0, B], pier = [-1.5 * B, -0.5 * B, 0.5 * B, 1.5 * B];
  k.stone.push(box(W, 19.5, 2, STONE, 0, -4, -1), box(W + 0.2, 1, 0.5, STONE, 0, -0.8, 0));
  for (const u of arch) {
    k.window(u, 0, 2.95, 7.4, { c: PALE, pane: '#241c15', bars: 0, frame: 0.3 }); k.plain.push(box(2, 3.4, 0.05, '#7c5227', u, 0, 0.09), box(0.07, 3.4, 0.07, '#4a2f16', u, 0, 0.1)); k.stone.push(part(new THREE.CylinderGeometry(0.12, 0.15, 5, 8), PALE, { p: [u, 2.5, 0.2] }), box(0.36, 0.3, 0.3, PALE, u, 5, 0.18)); for (const q of [-1, 1]) k.stone.push(tube([[u, 5.2, 0.2], [u + q * 0.6, 6, 0.18], [u + q * 1.15, 6.1, 0.16]], 0.05, PALE, 5, true));
    for (let i = -4; i <= 4; i++) k.plain.push(box(0.035, 1.7, 0.035, '#23282c', u + i * 0.33, 0, 0.5)); for (const y of [0.5, 1.1, 1.65]) k.plain.push(box(2.9, 0.035, 0.035, '#23282c', u, y, 0.5));
  }
  for (const u of pier) { k.stone.push(box(0.7, 6.6, 1.1, STONE, u, -0.6, 0.45), box(0.86, 0.3, 1.3, PALE, u, 6, 0.45), box(0.42, 5.4, 0.45, STONE, u, 6.3, 0.22)); k.pinnacle(u, 8.6, 0.4, 5.6, 0.3, PALE); }
  for (const u of [-B, B]) k.window(u, 11.9, 0.95, 2.2, { c: PALE, pane: '#20262b', bars: 1, frame: 0.2 });
  k.course(W, 15.4, PALE, 0.4, 0.6); k.rail(W, 16, 0.6, 1.35, PALE);
  // Mozaika z wycięciami na łuki, przyklejona tuż przed licem.
  const s = new THREE.Shape(), w = W / 2 - 0.1; s.moveTo(-w, 5); for (const u of arch) { s.lineTo(u - 1.47, 5); for (let i = 0; i <= 16; i++) { const t = (i / 16) * 2 - 1, y = 7.4 - 2.95 * 0.86 + Math.sqrt(Math.max(0, 2.95 ** 2 - (1.475 + 1.475 * Math.abs(t)) ** 2)); s.lineTo(u + t * 1.475, y); } s.lineTo(u + 1.47, 5); } s.lineTo(w, 5); s.lineTo(w, 15.2); s.lineTo(-w, 15.2); s.closePath();
  const g = new THREE.ShapeGeometry(s), p = g.getAttribute('position'), uv = g.getAttribute('uv'); for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w) / (2 * w), (p.getY(i) - 5) / 10.2); return g.translate(0, 0, 0.03);
}
/** Ściana transeptu nad bramą: wielkie okno, pinakle i górna galeria. */
function transept(k: Kit, W: number) {
  k.stone.push(box(W, 40, 0.5, STONE, 0, 0, -0.25)); k.window(0, 18.6, 7.6, 17.6, { c: PALE, pane: '#33475a', bars: 5, frame: 0.6 }); for (const y of [22.6, 26.6]) k.stone.push(box(7.6, 0.14, 0.2, PALE, 0, y, 0.12));
  for (let i = 0; i < 6; i++) for (const y of [22.75, 26.75]) k.plain.push(part(new THREE.CircleGeometry(0.42, 14), ['#7a2f3a', '#2f5a8a', '#b08a3a'][(i + y) % 3 | 0], { p: [-3.17 + i * 1.267, y + 1.6, 0.07] }));
  for (const q of [-1, 1]) for (const y of [17.5, 24.5, 31.5]) k.pinnacle(q * (W / 2 - 0.5), y, 0.5, 8, 0.6); k.course(W, 37.4, PALE, 0.35, 0.6); k.rail(W, 38, 0.45, 1.5, PALE);
}

export function createChurches(city: CityData, bases: ArrayLike<number>, mat: Materials): THREE.Group {
  const o = new THREE.Group(), plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide }), gold = new THREE.MeshStandardMaterial({ color: '#e2b04a', metalness: 0.9, roughness: 0.28 }), copper = grain(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.1, side: THREE.DoubleSide })), base = (id: number) => bases[city.buildings.findIndex((b) => b.id === id)];
  const middle = (id: number) => { const r = ring(city, id), xs = r.map((p) => p[0]), zs = r.map((p) => p[1]); return { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 }; };
  const put = (f: { x: number; z: number; nx: number; nz: number }, y: number, stone: THREE.Material, draw: (k: Kit) => void) => { const k = new Kit(); k.at(f, y, () => draw(k)); for (const [l, m] of [[k.stone, stone], [k.plain, plain], [k.gold, gold], [k.glow, copper]] as const) if (l.length) { const q = new THREE.Mesh(merge(l), m); q.castShadow = m !== plain; q.receiveShadow = true; o.add(q); } };
  const s = salvatorFront(city), g = southTransept(city), t = faceTowards(ring(city, NICHOLAS.bell), 0, 1, 6); put(s, base(SALVATOR), mat.trim, (k) => salvator(k, s.w));
  put({ ...middle(NICHOLAS.dome), nx: 0, nz: 1 }, base(NICHOLAS.dome), mat.trim, greatDome); put({ ...middle(NICHOLAS.bell), nx: t.nx, nz: t.nz }, base(NICHOLAS.bell), mat.trim, bellHelmet);
  put(g, base(GATE), mat.stone, (k) => transept(k, g.w));
  // Ganek na mapie stoi 0,7 m przed ścianą transeptu i lekko na zachód od jej osi.
  const h = { ...g, x: g.x + g.nx * 0.7 - g.nz * 0.4, z: g.z + g.nz * 0.7 + g.nx * 0.4 }; let panel!: THREE.BufferGeometry; put(h, base(GATE), mat.stone, (k) => { panel = goldenGate(k, 12.5); }); const m = new THREE.Mesh(panel, new THREE.MeshStandardMaterial({ map: mosaicTexture(), roughness: 0.42, metalness: 0.15 })); m.position.set(h.x, base(GATE), h.z); m.rotation.y = Math.atan2(g.nx, g.nz); m.receiveShadow = true; o.add(m);
  o.name = 'kościoły'; return o;
}
