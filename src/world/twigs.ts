import * as THREE from 'three';
import { rng } from '../data/geo.ts';

/** Odcinek gałązki na karcie korony, we współrzędnych 0..1. */
export interface Twig { x0: number; y0: number; x1: number; y1: number; w: number; depth: number }
export function twigs(seed: number): Twig[] {
  const r = rng(seed), out: Twig[] = [];
  const grow = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    // Każdy odcinek lekko się wygina, a z końca wyrastają cieńsze.
    for (let i = 0; i < 2; i++) { const x1 = x + Math.cos(a) * len * 0.5, y1 = y + Math.sin(a) * len * 0.5; if (Math.min(x1, y1) < 0.02 || Math.max(x1, y1) > 0.98) return; out.push({ x0: x, y0: y, x1, y1, w, depth }); x = x1; y = y1; a += (r() - 0.5) * 0.45; if (depth < 4 && i === 0 && r() < 0.6) grow(x, y, a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.5), len * 0.6, Math.max(0.0018, w * 0.55), depth + 1); }
    if (depth < 4) for (const s of [-1, 1]) grow(x, y, a + s * (0.22 + r() * 0.35), len * (0.68 + r() * 0.14), Math.max(0.0018, w * 0.64), depth + 1);
  };
  for (let i = 0; i < 5; i++) grow(0.5, 0.5, (i / 5) * 6.283 + r() * 0.7, 0.17 + r() * 0.03, 0.011, 0);
  return out;
}
/** Nagie gałęzie ze szronem od góry; zastępują liście, gdy leży śnieg. */
export function twigTexture(): THREE.CanvasTexture {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!; g.lineCap = 'round';
  const l = twigs(7).sort((a, b) => a.depth - b.depth), line = (s: Twig, w: number, o: number) => { g.lineWidth = w; g.beginPath(); g.moveTo(s.x0 * S, s.y0 * S + o); g.lineTo(s.x1 * S, s.y1 * S + o); g.stroke(); };
  for (const s of l) { g.strokeStyle = s.depth < 2 ? '#4a4038' : '#6a5d52'; line(s, Math.max(4.6, s.w * S), 0); }
  for (const s of l) { g.strokeStyle = 'rgba(214, 220, 230, 0.8)'; line(s, Math.max(1.7, s.w * S * 0.4), -Math.max(1.3, s.w * S * 0.28)); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
