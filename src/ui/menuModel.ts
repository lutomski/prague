import type { P2 } from '../data/geo.ts';

/** Godzina jak na dworcu: 6:24, 15:48. */
export function clockText(h: number): string { const m = Math.round((((h % 24) + 24) % 24) * 60) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; }
export function periodAt(h: number): string {
  const t: [number, string][] = [[5, 'noc'], [8, 'świt'], [11.5, 'przedpołudnie'], [14, 'południe'], [18.7, 'popołudnie'], [20.2, 'zachód'], [22.5, 'wieczór'], [24, 'noc']];
  return t.find(([to]) => h < to)![1];
}
/** Odblask słońca na emalii: położenie 0..1 i siła. Nocą zostaje słaba, nieruchoma plama od latarni. */
export function signLight(h: number, cover: number): { x: number; strength: number } {
  if (h < 5.6 || h > 20.2) return { x: 0.5, strength: 0.05 * (1 - cover * 0.6) };
  return { x: 0.06 + (0.88 * (h - 5.6)) / 14.6, strength: 0.16 * (1 - cover) };
}
/** Wycinek miasta na mapie w menu, w metrach. */
export const MAP = { x: -900, z: -540, w: 1800, h: 730 };
export const onMap = (p: P2): [number, number] => [(p[0] - MAP.x) / MAP.w, (p[1] - MAP.z) / MAP.h];
