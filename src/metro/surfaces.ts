import * as THREE from 'three';
import { rng } from '../data/geo.ts';

/** Powierzchnie metra rysowane w kodzie: wytłoczki, kamień, lastryko i karby blach. */
function data(size: number, px: (x: number, y: number) => [number, number, number], color: boolean): THREE.DataTexture {
  const a = new Uint8Array(size * size * 4); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const [r, g, b] = px(x, y); a.set([r, g, b, 255], (y * size + x) * 4); }
  const t = new THREE.DataTexture(a, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 16; if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
const pack = (x: number, y: number): [number, number, number] => { const l = Math.hypot(x, y, 1); return [127.5 + (127.5 * x) / l, 127.5 + (127.5 * y) / l, 127.5 + 127.5 / l]; };
export function surfaces() {
  const S = 128, dish = (x: number, y: number) => { const u = ((x + 0.5) / S) * 2 - 1, v = ((y + 0.5) / S) * 2 - 1; return { u, v, r: Math.hypot(u, v) / 0.7, edge: Math.max(Math.abs(u), Math.abs(v)) }; };
  // Kopułka o stromym brzegu, wokół niej płaska blacha i szczelina między panelami.
  const dome = data(S, (x, y) => { const q = dish(x, y); if (q.r < 1) { const k = (0.95 * q.r ** 1.4) / Math.max(q.r, 1e-3); return pack((q.u / 0.7) * k, (q.v / 0.7) * k); } if (q.edge > 0.965) return pack(Math.abs(q.u) > Math.abs(q.v) ? Math.sign(q.u) * 0.8 : 0, Math.abs(q.v) >= Math.abs(q.u) ? Math.sign(q.v) * 0.8 : 0); return pack(0, 0); }, false);
  const domeTone = data(S, (x, y) => { const q = dish(x, y), v = q.edge > 0.975 ? 60 : q.r < 1 ? 236 - 74 * Math.max(0, q.r - 0.8) * 5 * (1 - q.r) - 30 * q.r ** 6 : q.r < 1.05 ? 176 : 226; return [v, v, v]; }, true);
  const N = 512, r = rng(5), tone = Array.from({ length: 16 }, () => 0.93 + r() * 0.13), grain = Array.from({ length: 4096 }, () => r()), noise = (x: number, y: number, s: number) => { const X = x / s, Y = y / s, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j, n = N / s, g = (p: number, q: number) => grain[((((p % n) + n) % n) * 57 + (((q % n) + n) % n) * 131) % 4096], h = (t: number) => t * t * (3 - 2 * t); return (g(i, j) * (1 - h(a)) + g(i + 1, j) * h(a)) * (1 - h(b)) + (g(i, j + 1) * (1 - h(a)) + g(i + 1, j + 1) * h(a)) * h(b); };
  const stone = data(N, (x, y) => { const cx = Math.floor(x / 128), cy = Math.floor(y / 128), ex = Math.min(x % 128, 127 - (x % 128)), ey = Math.min(y % 128, 127 - (y % 128)), vein = Math.abs(noise(x, y, 64) + 0.5 * noise(x, y, 16) - 0.75), v = Math.min(ex, ey) < 1 ? 92 : 214 * tone[cy * 4 + cx] * (0.88 + 0.16 * noise(x, y, 32)) - (vein < 0.03 ? 16 : 0); return [Math.min(255, v), Math.min(255, v * 0.995), Math.min(255, v * 0.98)]; }, true);
  const terrazzo = data(N, (x, y) => { const e = Math.min(x % 256, 255 - (x % 256), y % 256, 255 - (y % 256)), c = grain[(x * 31 + y * 977 + ((x * y) >> 3)) % 4096], v = e < 1 ? 120 : 196 + (c - 0.5) * 52 + noise(x, y, 64) * 18; return [v, v * 0.985, v * 0.955].map((q) => Math.min(255, q)) as [number, number, number]; }, true);
  const slats = data(64, (x) => { const d = (x % 32) / 32; return pack(d < 0.08 ? -0.9 : d > 0.92 ? 0.9 : (d - 0.5) * 0.35, 0); }, false);
  const slatTone = data(64, (x) => { const v = (x % 32 < 2 ? 0.45 : 0.84 + (x < 32 ? 0.12 : 0)) * 255; return [v, v, v]; }, true);
  const ribs = data(64, (x) => { const d = x / 64; return pack(d < 0.08 ? 0.9 : d > 0.92 ? -0.9 : 0, 0); }, false);
  return { dome, domeTone, stone, terrazzo, slats, slatTone, ribs };
}
/** Tablica z napisem na własnej fakturze. */
export function plate(w: number, h: number, px: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, glow = 0): { mesh: THREE.Mesh; redraw: () => void } {
  const c = document.createElement('canvas'), W = (c.width = Math.round(w * px)), H = (c.height = Math.round(h * px)), g = c.getContext('2d')!, t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; draw(g, W, H);
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow ? new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(glow, glow, glow) }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })), redraw: () => { draw(g, W, H); t.needsUpdate = true; } };
}
