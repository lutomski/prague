import * as THREE from 'three';
import { rng } from '../data/geo.ts';

/** Wszystkie tekstury powstają w pamięci: rysunek koloru i wysokości, z której liczona jest mapa normalnych. */
type Ctx = CanvasRenderingContext2D;
function canvas(w: number, h = w): Ctx {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c.getContext('2d', { willReadFrequently: true })!;
}

/** Okresowy szum wartości na torusie, 0..1. */
export function tileNoise(size: number, cells: number, seed: number, octaves = 4): Float32Array {
  const out = new Float32Array(size * size);
  let amp = 1, sum = 0;
  for (let o = 0; o < octaves; o++) {
    const n = cells << o, r = rng(seed + o * 977), g = Float32Array.from({ length: n * n }, r);
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * n, j = Math.floor(fy), v = fy - j, sv = v * v * (3 - 2 * v), j1 = (j + 1) % n;
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * n, i = Math.floor(fx), u = fx - i, su = u * u * (3 - 2 * u), i1 = (i + 1) % n;
        const a = g[j * n + i], b = g[j * n + i1], c = g[j1 * n + i], d = g[j1 * n + i1];
        out[y * size + x] += amp * (a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv);
      }
    }
    sum += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

function normalFromHeight(h: Float32Array, w: number, ht: number, strength: number, out: Uint8Array | Uint8ClampedArray, off = 0) {
  for (let y = 0; y < ht; y++) for (let x = 0; x < w; x++) {
    const l = h[y * w + ((x + w - 1) % w)], r = h[y * w + ((x + 1) % w)], u = h[((y + ht - 1) % ht) * w + x], d = h[((y + 1) % ht) * w + x];
    const nx = (l - r) * strength, ny = (u - d) * strength, L = Math.hypot(nx, ny, 1), i = off + (y * w + x) * 4;
    out[i] = (nx / L) * 127 + 128; out[i + 1] = (ny / L) * 127 + 128;
  }
}

function dataTex(d: Uint8Array<ArrayBuffer>, size: number, srgb: boolean, aniso: number): THREE.DataTexture {
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Skan materiału: kolor oraz mapa danych (RG normalna, B szorstkość). */
export interface Surface { map: THREE.Texture; data: THREE.Texture }
export const SURFACES = ['fan', 'setts', 'mosaic', 'grass', 'tiles', 'slate', 'stone', 'ashlar', 'plaster', 'grime', 'bark'] as const;
export type SurfaceName = (typeof SURFACES)[number];

export interface TextureSet extends Record<SurfaceName, Surface> { noise: THREE.DataTexture; sky: THREE.Texture; leaves: THREE.Texture; facadeAlbedo: THREE.DataArrayTexture; facadeData: THREE.DataArrayTexture; facadeRects: THREE.Vector4[]; facadeArch: number[] }

export async function createTextures(aniso: number, progress: (f: number) => void): Promise<TextureSet> {
  const loader = new THREE.TextureLoader(), total = SURFACES.length * 2 + 2;
  let done = 0;
  const load = async (file: string, srgb: boolean) => {
    const t = await loader.loadAsync(`./tex/${file}`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    progress(++done / total);
    return t;
  };
  const [sky, leaves, ...list] = await Promise.all([load('sky.webp', true), load('leaves.webp', true), ...SURFACES.map(async (n): Promise<[SurfaceName, Surface]> => [n, { map: await load(`${n}.webp`, true), data: await load(`${n}_d.jpg`, false) }])]);
  const a = tileNoise(256, 4, 1, 5), b = tileNoise(256, 16, 2, 4), c2 = tileNoise(256, 32, 3, 3), nd = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < a.length; i++) { nd[i * 4] = a[i] * 255; nd[i * 4 + 1] = b[i] * 255; nd[i * 4 + 2] = c2[i] * 255; nd[i * 4 + 3] = 255; }
  return { ...(Object.fromEntries(list) as Record<SurfaceName, Surface>), sky, leaves, noise: dataTex(nd, 256, false, aniso), ...facades(aniso) };
}

// ---------- Fasady ----------
export const L = { triangle: 0, flat: 1, segment: 2, plain: 3, arched: 4, gothic: 5, stone: 6, shopArch: 7, portal: 8, shop: 9, grille: 10, blank: 11, slit: 12, louvre: 13 } as const;
export const LAYERS = 14;
const FS = 1024;

/** Rysuje w układzie 0..1, y w górę. c: kolor, h: wysokość, m: maska tynku (biały = barwiony kolorem budynku). */
class Pad {
  c = canvas(FS); h = canvas(FS); m = canvas(FS);
  constructor() { this.fill(0, 0, 1, 1, '#fff', 0.5, 1); }
  each(fn: (g: Ctx) => void, col: string, height: number, mask: number) {
    const g2 = Math.round(height * 255), m2 = Math.round(mask * 255);
    for (const [g, s] of [[this.c, col], [this.h, `rgb(${g2},${g2},${g2})`], [this.m, `rgb(${m2},${m2},${m2})`]] as [Ctx, string][]) { g.fillStyle = s; g.strokeStyle = s; fn(g); }
  }
  fill(x: number, y: number, w: number, h: number, col: string, height: number, mask = 0) { this.each((g) => g.fillRect(x * FS, (1 - y - h) * FS, w * FS, h * FS), col, height, mask); }
  poly(p: number[][], col: string, height: number, mask = 0) { this.each((g) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x * FS, (1 - y) * FS) : g.moveTo(x * FS, (1 - y) * FS))); g.closePath(); g.fill(); }, col, height, mask); }
  /** Prostokąt z łukiem: arch 1 półkole, 2 ostrołuk. */
  arch(x: number, y: number, w: number, h: number, arch: number, col: string, height: number, mask = 0) { this.poly(archPath(x, y, w, h, arch), col, height, mask); }
}
function archTop(fx: number, w: number, arch: number): number {
  // Obniżenie górnej krawędzi względem szczytu; fx w -1..1.
  if (arch === 1) return (w / 2) * 0.9 * (1 - Math.sqrt(Math.max(0, 1 - fx * fx)));
  if (arch === 2) return w * 0.55 * (1 - Math.sqrt(Math.max(0, 1 - ((Math.abs(fx) + 1) / 2) ** 2)) / 0.866);
  return 0;
}
function archPath(x: number, y: number, w: number, h: number, arch: number): number[][] {
  const p = [[x, y], [x + w, y]];
  const n = arch ? 24 : 1;
  for (let i = 0; i <= n; i++) { const f = 1 - (2 * i) / n; p.push([x + w / 2 + (f * w) / 2, y + h - archTop(f, w, arch)]); }
  return p;
}

const CREAM = '#e9e2d2', GLASS = '#1b2226', WOOD = '#ece8de', BROWN = '#4b3526', GREEN = '#2f4237';

function sash(p: Pad, x: number, y: number, w: number, h: number, arch: number, frame: string, cols = 2, bars = [0.68]) {
  p.arch(x, y, w, h, arch, frame, 0.42);
  const b = 0.022, inner = w - b * 2;
  for (let i = 0; i < cols; i++) {
    const cw = inner / cols, cx = x + b + i * cw + (i ? b * 0.4 : 0), ww = cw - b * 0.4;
    const ys = [0, ...bars, 1];
    for (let j = 0; j < ys.length - 1; j++) {
      const y0 = y + b + (h - b * 2) * ys[j] + (j ? b * 0.4 : 0), y1 = y + b + (h - b * 2) * ys[j + 1] - (j < ys.length - 2 ? b * 0.4 : 0);
      const last = j === ys.length - 2;
      if (last && arch) {
        const pts = [[cx, y0], [cx + ww, y0]];
        for (let k = 0; k <= 12; k++) { const X = cx + ww - (ww * k) / 12, f = ((X - x) / w) * 2 - 1; pts.push([X, Math.max(y0, y + h - b - archTop(f, w, arch))]); }
        p.poly(pts, GLASS, 0.3);
      } else p.fill(cx, y0, ww, y1 - y0, GLASS, 0.3);
    }
  }
}

function facades(aniso: number) {
  const rects: THREE.Vector4[] = [], arches: number[] = [];
  const alb = new Uint8Array(FS * FS * 4 * LAYERS), dat = new Uint8Array(FS * FS * 4 * LAYERS);
  const pn = tileNoise(FS, 24, 91, 4), sn = tileNoise(FS, 10, 93, 4);
  const ashlar = (p: Pad, rows: number, y0: number, y1: number, col: string, mask: number, gap = 0.014) => {
    const rh = (y1 - y0) / rows;
    p.fill(0, y0, 1, y1 - y0, '#b9b1a2', 0.4, mask);
    const r = rng(rows * 7);
    for (let j = 0; j < rows; j++) for (let i = -1; i < 2; i++) { const o = (j % 2) * 0.25; const g = 0.93 + r() * 0.07; p.fill(i * 0.5 + o + gap / 2, y0 + j * rh + gap / 2, 0.5 - gap, rh - gap, shade(col, g), 0.55, mask); }
  };
  const draw: ((p: Pad) => [number, number, number, number, number])[] = [
    // Barokowe okno z trójkątnym naczółkiem
    (p) => { p.fill(0.24, 0.14, 0.52, 0.66, CREAM, 0.62); p.fill(0.2, 0.09, 0.6, 0.055, CREAM, 0.75); p.fill(0.2, 0.8, 0.6, 0.04, CREAM, 0.72); p.poly([[0.18, 0.84], [0.82, 0.84], [0.5, 0.955]], CREAM, 0.78); p.poly([[0.27, 0.855], [0.73, 0.855], [0.5, 0.93]], '#d8cfbc', 0.6); sash(p, 0.3, 0.16, 0.4, 0.61, 0, WOOD); return [0.3, 0.16, 0.7, 0.77, 0]; },
    // Prosty gzyms nadokienny
    (p) => { p.fill(0.25, 0.14, 0.5, 0.67, CREAM, 0.6); p.fill(0.21, 0.09, 0.58, 0.05, CREAM, 0.74); p.fill(0.2, 0.86, 0.6, 0.05, CREAM, 0.8); p.fill(0.24, 0.82, 0.52, 0.04, '#dcd4c3', 0.68); p.fill(0.36, 0.0, 0.28, 0.07, '#fff', 0.56, 0.9); sash(p, 0.3, 0.16, 0.4, 0.62, 0, WOOD); return [0.3, 0.16, 0.7, 0.78, 0]; },
    // Odcinkowy łuk z uszakami
    (p) => { p.arch(0.23, 0.13, 0.54, 0.76, 1, CREAM, 0.62); p.fill(0.23, 0.13, 0.54, 0.5, CREAM, 0.62); p.fill(0.2, 0.08, 0.6, 0.05, CREAM, 0.74); p.poly([[0.46, 0.8], [0.54, 0.8], [0.56, 0.92], [0.44, 0.92]], '#f3ecdd', 0.82); sash(p, 0.3, 0.16, 0.4, 0.66, 1, WOOD, 2, [0.6]); return [0.3, 0.16, 0.7, 0.82, 1]; },
    // Gładka opaska
    (p) => { p.fill(0.27, 0.14, 0.46, 0.66, '#f1ecdf', 0.55); p.fill(0.25, 0.1, 0.5, 0.04, '#e3dccb', 0.66); sash(p, 0.31, 0.16, 0.38, 0.6, 0, '#e6e0d2', 2, [0.66]); return [0.31, 0.16, 0.69, 0.76, 0]; },
    // Piano nobile, okno zamknięte półkoliście, pilastry
    (p) => { p.fill(0, 0, 0.09, 1, CREAM, 0.64); p.fill(0.91, 0, 0.09, 1, CREAM, 0.64); p.fill(0, 0.93, 1, 0.07, CREAM, 0.72); p.arch(0.22, 0.1, 0.56, 0.8, 1, CREAM, 0.6); p.fill(0.19, 0.06, 0.62, 0.05, CREAM, 0.74); sash(p, 0.29, 0.12, 0.42, 0.72, 1, WOOD, 2, [0.62]); return [0.29, 0.12, 0.71, 0.84, 1]; },
    // Gotyckie okno z maswerkiem
    (p) => { p.fill(0, 0, 1, 1, '#ffffff', 0.55, 1); p.arch(0.17, 0.08, 0.66, 0.87, 2, '#ded3bd', 0.62, 0.7); p.arch(0.21, 0.1, 0.58, 0.82, 2, '#cfc3ab', 0.46, 0.7); p.arch(0.25, 0.12, 0.5, 0.77, 2, '#cabfa8', 0.4, 0.7);
      for (let i = 0; i < 3; i++) p.arch(0.27 + i * 0.158, 0.14, 0.142, 0.5, 2, '#20262c', 0.2);
      for (const [x, y, r] of [[0.39, 0.71, 0.055], [0.61, 0.71, 0.055], [0.5, 0.79, 0.05]]) p.poly(Array.from({ length: 16 }, (_, i) => [x + Math.cos(i * 0.3927) * r, y + Math.sin(i * 0.3927) * r]), '#262b33', 0.2);
      return [0.25, 0.12, 0.75, 0.89, 2]; },
    (p) => { p.fill(0, 0, 1, 1, '#ffffff', 0.55, 1); return [0, 0, 0, 0, 0]; },
    // Sklep w arkadzie z drewnianą witryną
    (p) => { ashlar(p, 8, 0, 1, '#f6f2ea', 0.75, 0.012); p.fill(0, 0.95, 1, 0.05, CREAM, 0.76); p.arch(0.14, 0, 0.72, 0.86, 1, '#e4dbc8', 0.66); p.arch(0.2, 0, 0.6, 0.79, 1, BROWN, 0.42); p.fill(0.23, 0.17, 0.34, 0.4, '#2b3134', 0.3); p.fill(0.61, 0.05, 0.16, 0.52, '#2b3134', 0.3); p.poly([[0.23, 0.61], [0.77, 0.61], [0.74, 0.68], [0.64, 0.745], [0.5, 0.765], [0.36, 0.745], [0.26, 0.68]], '#2b3134', 0.3); p.fill(0.23, 0.03, 0.34, 0.11, '#5d432f', 0.46); return [0.2, 0, 0.8, 0.79, 1]; },
    // Portal wejściowy
    (p) => { ashlar(p, 8, 0, 1, '#f6f2ea', 0.75, 0.012); p.fill(0, 0.95, 1, 0.05, CREAM, 0.76); p.fill(0.12, 0, 0.12, 0.72, '#d9cfba', 0.76); p.fill(0.76, 0, 0.12, 0.72, '#d9cfba', 0.76); p.arch(0.16, 0, 0.68, 0.88, 1, '#d9cfba', 0.7); p.poly([[0.45, 0.76], [0.55, 0.76], [0.57, 0.92], [0.43, 0.92]], '#e6dcc6', 0.86); p.arch(0.25, 0, 0.5, 0.78, 1, '#3a2a1d', 0.4);
      for (const x of [0.275, 0.515]) for (const [y, h] of [[0.03, 0.16], [0.22, 0.27]]) { p.fill(x, y, 0.21, h, '#5a4029', 0.46); p.fill(x + 0.03, y + 0.03, 0.15, h - 0.06, '#6b4d32', 0.52); }
      p.poly([[0.28, 0.54], [0.72, 0.54], [0.69, 0.67], [0.6, 0.73], [0.5, 0.75], [0.4, 0.73], [0.31, 0.67]], GLASS, 0.3); return [0.25, 0, 0.75, 0.78, 1]; },
    // Witryna z szyldem
    (p) => { p.fill(0, 0.95, 1, 0.05, CREAM, 0.76); p.fill(0, 0, 1, 0.12, '#a79c88', 0.62); p.fill(0.08, 0, 0.84, 0.86, GREEN, 0.6); p.fill(0.1, 0.7, 0.8, 0.13, '#24332b', 0.64); p.fill(0.12, 0.02, 0.76, 0.64, '#1f2c25', 0.45); p.fill(0.15, 0.14, 0.42, 0.49, '#2b3134', 0.3); p.fill(0.62, 0.05, 0.23, 0.58, '#2b3134', 0.3); return [0.12, 0.02, 0.88, 0.66, 0]; },
    // Okno parteru z kratą
    (p) => { ashlar(p, 8, 0, 1, '#f6f2ea', 0.75, 0.012); p.fill(0, 0.95, 1, 0.05, CREAM, 0.76); p.fill(0, 0, 1, 0.12, '#a79c88', 0.66); p.fill(0.27, 0.27, 0.46, 0.5, '#e4dbc8', 0.64); sash(p, 0.32, 0.31, 0.36, 0.42, 0, BROWN, 2, [0.6]); for (let i = 0; i < 6; i++) p.fill(0.345 + i * 0.06, 0.31, 0.008, 0.42, '#15140f', 0.5); for (const y of [0.42, 0.6]) p.fill(0.32, y, 0.36, 0.008, '#15140f', 0.5); return [0.32, 0.31, 0.68, 0.73, 0]; },
    () => [0, 0, 0, 0, 0],
    (p) => { p.fill(0, 0, 1, 1, '#ffffff', 0.55, 1); p.arch(0.36, 0.22, 0.28, 0.5, 2, '#d3c8b2', 0.62, 0.7); p.arch(0.41, 0.26, 0.18, 0.42, 2, '#14171a', 0.2); return [0.41, 0.26, 0.59, 0.68, 2]; },
    // Żaluzje dzwonnicy
    (p) => { p.fill(0, 0, 1, 1, '#ffffff', 0.55, 1); p.arch(0.2, 0.1, 0.6, 0.8, 2, '#d9ceb8', 0.66, 0.7); p.arch(0.27, 0.12, 0.46, 0.72, 2, '#2a2520', 0.25); for (let i = 0; i < 11; i++) p.fill(0.28, 0.14 + i * 0.05, 0.44, 0.022, '#5d5144', 0.42); return [0.27, 0.12, 0.73, 0.84, 2]; },
  ];
  draw.forEach((fn, l) => {
    const p = new Pad(), [x0, y0, x1, y1, arch] = fn(p);
    rects.push(new THREE.Vector4(x0, y0, x1, y1)); arches.push(arch);
    const c = p.c.getImageData(0, 0, FS, FS).data, h = p.h.getImageData(0, 0, FS, FS).data, m = p.m.getImageData(0, 0, FS, FS).data;
    const H = new Float32Array(FS * FS), flip = (i: number) => (FS - 1 - Math.floor(i / FS)) * FS + (i % FS);
    for (let i = 0; i < FS * FS; i++) { const s = flip(i) * 4; H[i] = h[s] / 255 + (h[s] > 90 ? (pn[i] - 0.5) * 0.045 : 0); }
    const o = l * FS * FS * 4;
    normalFromHeight(H, FS, FS, 5, dat, o);
    for (let i = 0; i < FS * FS; i++) {
      const s = flip(i) * 4, q = o + i * 4, g = 0.93 + sn[i] * 0.14, glass = h[s] < 90 && c[s] < 60;
      for (let k = 0; k < 3; k++) alb[q + k] = Math.min(255, c[s + k] * (glass ? 1 : g));
      alb[q + 3] = m[s];
      dat[q + 2] = glass ? 14 : 215 + pn[i] * 30;
      dat[q + 3] = glass ? 0 : Math.min(255, H[i] * 255);
    }
  });
  const arr = (d: Uint8Array<ArrayBuffer>, srgb: boolean) => {
    const t = new THREE.DataArrayTexture(d, FS, FS, LAYERS);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true;
    return t;
  };
  return { facadeAlbedo: arr(alb, true), facadeData: arr(dat, false), facadeRects: rects, facadeArch: arches };
}
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${((n >> 16) * k) | 0},${(((n >> 8) & 255) * k) | 0},${((n & 255) * k) | 0})`;
}

/** Kępa liści ułożona ze sfotografowanych liści. */
export function leafTexture(src: THREE.Texture): THREE.CanvasTexture {
  const S = 1024, g = canvas(S), r = rng(5), img = src.image as HTMLImageElement, k = img.width / 400;
  const cut = [[5, 5, 52, 160], [65, 8, 70, 150], [145, 12, 50, 135], [205, 20, 55, 130], [280, 8, 47, 160], [5, 250, 70, 145], [85, 230, 60, 165], [168, 240, 58, 155]];
  for (let i = 0; i < 460; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 405, [x, y, w, h] = cut[Math.floor(r() * cut.length)], s = 0.42 + r() * 0.26, depth = i / 460;
    g.save(); g.translate(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d); g.rotate(a + 1.57 + (r() - 0.5) * 1.7);
    g.filter = `hue-rotate(${14 + r() * 22}deg) brightness(${0.62 + depth * 0.75}) saturate(${0.8 + r() * 0.3})`;
    g.drawImage(img, x * k, y * k, w * k, h * k, (-w * s) / 2, (-h * s) / 2, w * s, h * s); g.restore();
  }
  const t = new THREE.CanvasTexture(g.canvas);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
