import * as THREE from 'three';
import type { CityData } from '../data/types.ts';
import { rng, unpack } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import type { Terrain } from '../world/terrain.ts';
import { merge, part } from '../world/parts.ts';
import { COLUMN } from './marianColumn.ts';

/** Ślady historii, które łatwo przeoczyć: krzyże i południk w bruku Rynku oraz Ściana Lennona. */

/** Wschodnia ściana ratusza: kierunek wzdłuż muru i od muru. */
const ALONG: P2 = [-0.42, -0.907], AWAY: P2 = [0.907, -0.42], MID: P2 = [698, -44], STEP = 1.1;
/** Od muru cztery rzędy po sześć krzyży, z przodu cztery w szerszych odstępach. */
export function crossSpots(): P2[] {
  const at = (u: number, v: number): P2 => [MID[0] + ALONG[0] * u + AWAY[0] * v, MID[1] + ALONG[1] * u + AWAY[1] * v], out: P2[] = [];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) out.push(at((i - 2.5) * STEP, (r - 2) * STEP));
  for (let i = 0; i < 4; i++) out.push(at((i - 1.5) * STEP * 1.6, 2 * STEP)); return out;
}
/** Linia od Kolumny Mariackiej na północ, 10 m. */
export const MERIDIAN = { x: COLUMN.x, z0: COLUMN.z - 3.4, z1: COLUMN.z - 13.4 };
export function lennonPath(city: CityData): { l: P2[]; h: number } { const w = city.walls.find((q) => q.n === 'Lennonova zeď')!; return { l: unpack(w.p), h: w.h }; }

/** Własne malunki: warstwa plam, na nich znaki i litery, na wierzchu drobne napisy. */
function paint(W: number, H: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, R = rng(1980), pick = <T>(a: readonly T[]) => a[Math.floor(R() * a.length)], between = (a: number, b: number) => a + R() * (b - a);
  const C = ['#d94f3d', '#f2b632', '#2f7fb8', '#4c9a5b', '#e58ab0', '#f4efe4', '#7a4fa0', '#ef7f32', '#38b3b0', '#1d1d22'], INK = ['#1d1d22', '#f8f5ec', '#b51f2e', '#1c4f9c'], HAND = '"Marker Felt", "Chalkboard SE", "Segoe Print", "Comic Sans MS", cursive';
  g.lineCap = g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const spray = (f: () => void, blur = 5) => { g.save(); g.shadowBlur = blur; g.shadowColor = String(g.fillStyle); f(); g.restore(); };
  const blob = (x: number, y: number, r: number) => { g.beginPath(); const n = 9, q = Array.from({ length: n }, (_, i): P2 => { const a = (i / n) * Math.PI * 2, d = r * between(0.7, 1.2); return [x + Math.cos(a) * d * 1.35, y + Math.sin(a) * d]; }); for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % n]; if (!i) g.moveTo((q[n - 1][0] + a[0]) / 2, (q[n - 1][1] + a[1]) / 2); g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } g.fill(); };
  g.fillStyle = '#c9bfae'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < W / 26; i++) { g.fillStyle = pick(C); g.globalAlpha = between(0.75, 1); spray(() => blob(R() * W, R() * H, between(H * 0.12, H * 0.34)), 14); } g.globalAlpha = 1;
  // Zacieki farby.
  for (let i = 0; i < W / 40; i++) { const x = R() * W, y = R() * H * 0.7, l = between(20, H * 0.35); g.strokeStyle = pick(C); g.lineWidth = between(2, 5); g.globalAlpha = 0.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + between(-2, 2), y + l); g.stroke(); } g.globalAlpha = 1;
  const heart = (s: number) => { g.beginPath(); g.moveTo(0, s * 0.9); g.bezierCurveTo(-s * 1.5, -s * 0.1, -s * 0.75, -s * 1.1, 0, -s * 0.35); g.bezierCurveTo(s * 0.75, -s * 1.1, s * 1.5, -s * 0.1, 0, s * 0.9); g.fill(); g.stroke(); };
  const peace = (s: number) => { g.lineWidth = s * 0.17; g.beginPath(); g.arc(0, 0, s, 0, 7); g.moveTo(0, -s); g.lineTo(0, s); g.moveTo(0, 0); g.lineTo(-s * 0.7, s * 0.7); g.moveTo(0, 0); g.lineTo(s * 0.7, s * 0.7); g.stroke(); };
  const glasses = (s: number) => { g.lineWidth = s * 0.14; for (const d of [-1, 1]) { g.beginPath(); g.arc(d * s * 0.72, 0, s * 0.52, 0, 7); g.fill(); g.stroke(); } g.beginPath(); g.arc(0, -s * 0.02, s * 0.22, Math.PI * 1.1, Math.PI * 1.9); g.moveTo(-s * 1.24, -s * 0.1); g.lineTo(-s * 1.7, -s * 0.35); g.moveTo(s * 1.24, -s * 0.1); g.lineTo(s * 1.7, -s * 0.35); g.stroke(); };
  const flower = (s: number) => { for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(Math.cos((i / 7) * 6.283) * s * 0.62, Math.sin((i / 7) * 6.283) * s * 0.62, s * 0.42, s * 0.26, (i / 7) * 6.283, 0, 7); g.fill(); g.stroke(); } g.fillStyle = '#f2b632'; g.beginPath(); g.arc(0, 0, s * 0.3, 0, 7); g.fill(); g.stroke(); };
  const sun = (s: number) => { g.beginPath(); g.arc(0, 0, s * 0.55, 0, 7); g.fill(); g.stroke(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; g.beginPath(); g.moveTo(Math.cos(a) * s * 0.72, Math.sin(a) * s * 0.72); g.lineTo(Math.cos(a) * s, Math.sin(a) * s); g.stroke(); } };
  const bird = (s: number) => { g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(-s * 0.2, s * 0.7, s * 0.7, 0); g.lineTo(s * 1.1, -s * 0.12); g.lineTo(s * 0.75, -s * 0.28); g.quadraticCurveTo(s * 0.3, -s * 0.45, s * 0.05, -s * 0.05); g.quadraticCurveTo(-s * 0.35, -s * 0.95, -s * 0.75, -s * 0.8); g.quadraticCurveTo(-s * 0.35, -s * 0.2, -s, 0); g.fill(); g.stroke(); };
  const word = (t: string, s: number) => { g.font = `900 ${s}px ${HAND}`; g.lineWidth = s * 0.2; g.strokeText(t, 0, 0); g.fillText(t, 0, 0); };
  const place = (x: number, y: number, f: () => void) => { g.save(); g.translate(x, y); g.rotate(between(-0.16, 0.16)); g.fillStyle = pick(C.slice(0, 9)); g.strokeStyle = pick(['#1d1d22', '#1d1d22', '#f8f5ec']); g.lineWidth = 6; f(); g.restore(); };
  // Duże znaki co kilka metrów, żeby ścianę dało się rozpoznać z daleka.
  const BIG = ['MÍR', 'LÁSKA', 'PRAHA', 'MÍR', 'SVOBODA', 'LÁSKA']; let b = 0; for (let x = W * 0.045; x < W; x += W / 13) { const i = b++; place(x, between(H * 0.35, H * 0.62), () => { if (i % 2) spray(() => word(BIG[(i >> 1) % BIG.length], H * 0.27), 3); else [heart, peace, glasses, flower, sun, bird, heart][(i >> 1) % 7](H * [0.24, 0.23, 0.19, 0.24, 0.27, 0.26, 0.2][(i >> 1) % 7]); }); }
  for (let i = 0; i < W / 32; i++) place(R() * W, between(H * 0.06, H * 0.94), () => { g.lineWidth = 3; pick([heart, heart, peace, flower, sun, bird, glasses])(between(H * 0.035, H * 0.08)); });
  // Drobne napisy odwiedzających, gęściej na wysokości ręki.
  const SMALL = ['mír', 'láska', 'ahoj', 'Praha', 'děkuji', 'byli jsme tu', 'A + M', 'J ♥ K', 'peace', 'love', 'hope', 'pokój', 'miłość', 'wolność', 'paz', 'amor', 'paix', 'Frieden', 'liberté', 'be kind', 'T + O', '2019', '1989', 'svoboda', 'naděje', 'béke', 'pace', 'sníme'];
  for (let i = 0; i < W / 5; i++) { g.save(); g.translate(R() * W, H * (0.5 + (R() + R() - 1) * 0.42)); g.rotate(between(-0.3, 0.3)); g.fillStyle = pick(INK); g.font = `${Math.round(between(11, 26))}px ${HAND}`; g.fillText(pick(SMALL), 0, 0); g.restore(); }
  return c;
}
const texture = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export function createTraces(city: CityData, terrain: Terrain): THREE.Group {
  const o = new THREE.Group(), flat = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, setts: THREE.BufferGeometry[] = [], brass: THREE.BufferGeometry[] = [], R = rng(27);
  const tile = (to: THREE.BufferGeometry[], x: number, z: number, w: number, d: number, a: number, c: string, up = 0.02) => to.push(part(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), c, { p: [x, terrain.heightAt(x, z) + up, z], r: [0, a, 0] }));
  // Krzyże równej długości z białych kostek; przy nich pojedyncze czerwonawe.
  const yaw = Math.atan2(-ALONG[1], ALONG[0]), dir = (x: number, z: number): P2 => [Math.cos(yaw) * x + Math.sin(yaw) * z, -Math.sin(yaw) * x + Math.cos(yaw) * z];
  for (const [x, z] of crossSpots()) for (let i = -3; i < 3; i++) for (let j = -3; j < 3; j++) { const arm = Math.abs(i + 0.5) < 1 || Math.abs(j + 0.5) < 1; if (!arm && !((i === -2 || i === 1) && (j === -2 || j === 1))) continue; const [u, v] = dir((i + 0.5) * 0.105, (j + 0.5) * 0.105); tile(setts, x + u, z + v, 0.093, 0.093, yaw + (R() - 0.5) * 0.12, arm ? ['#ece8dc', '#dfdacb', '#f3f0e6'][Math.floor(R() * 3)] : '#7d4a40'); }
  const M = MERIDIAN, n = 20; for (let i = 0; i < n; i++) { const z = M.z0 + ((M.z1 - M.z0) * (i + 0.5)) / n; tile(setts, M.x, z, 0.62, 0.485, 0, i % 2 ? '#8f8d88' : '#98958f', 0.015); tile(brass, M.x, z, 0.07, 0.505, 0, '#b08d4a', 0.024); }
  const a = new THREE.Mesh(merge(setts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, ...flat })), b = new THREE.Mesh(merge(brass), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.35, ...flat, polygonOffsetFactor: -3 })); a.receiveShadow = b.receiveShadow = true;
  // Tablica południka po czesku i po łacinie; czyta się ją, patrząc wzdłuż linii na kolumnę.
  const c = document.createElement('canvas'); c.width = 1024; c.height = 400; const g = c.getContext('2d')!; g.fillStyle = '#8a6c38'; g.fillRect(0, 0, 1024, 400); g.strokeStyle = g.fillStyle = '#e8cf92'; g.lineWidth = 8; g.strokeRect(16, 16, 992, 368); g.fillRect(508, 16, 8, 368); g.textAlign = 'center'; g.font = '600 44px Georgia, serif';
  ['POLEDNÍK, PODLE', 'NĚHOŽ BYL', 'V MINULOSTI', 'ŘÍZEN', 'PRAŽSKÝ ČAS'].forEach((t, i) => g.fillText(t, 262, 88 + i * 64, 450)); ['MERIDIANUS', 'QUO OLIM', 'TEMPUS', 'PRAGENSE', 'DIRIGEBATUR'].forEach((t, i) => g.fillText(t, 764, 88 + i * 64, 450));
  const pz = M.z1 - 0.32, sign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.55).rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshStandardMaterial({ map: texture(c), metalness: 0.5, roughness: 0.4, ...flat })); sign.position.set(M.x, terrain.heightAt(M.x, pz) + 0.025, pz); sign.receiveShadow = true;
  // Malunek leży tuż przed licem muru, od strony placu.
  const { l, h } = lennonPath(city), pos: number[] = [], uv: number[] = [], idx: number[] = [], pts: { p: P2; s: number }[] = []; let s = 0;
  for (let i = 0; i + 1 < l.length; i++) { const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]), k = Math.ceil(L / 2); for (let j = i ? 1 : 0; j <= k; j++) pts.push({ p: [l[i][0] + ((l[i + 1][0] - l[i][0]) * j) / k, l[i][1] + ((l[i + 1][1] - l[i][1]) * j) / k], s: s + (L * j) / k }); s += L; }
  pts.forEach((q, i) => { const e = pts[Math.max(0, i - 1)].p, f = pts[Math.min(pts.length - 1, i + 1)].p, L = Math.hypot(f[0] - e[0], f[1] - e[1]); let nx = -(f[1] - e[1]) / L, nz = (f[0] - e[0]) / L; if (nz < 0) { nx = -nx; nz = -nz; } const x = q.p[0] + nx * 0.26, z = q.p[1] + nz * 0.26, y = terrain.heightAt(...q.p); pos.push(x, y - 0.15, z, x, y + h - 0.12, z); uv.push(1 - q.s / s, 0, 1 - q.s / s, 1); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); });
  const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); w.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); w.setIndex(idx); w.computeVertexNormals();
  const wall = new THREE.Mesh(w, new THREE.MeshStandardMaterial({ map: texture(paint(4096, 384)), roughness: 0.82, side: THREE.DoubleSide })); wall.receiveShadow = true; o.add(a, b, sign, wall); return o;
}
