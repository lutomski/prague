import { existsSync, readFileSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';
import { BEDS, HITS, STEPS, TRACKS, levels, variant } from '../src/audio/mix.ts';
import type { Hear } from '../src/audio/mix.ts';
const calm: Hear = { crowd: 0.5, river: 0, trees: 1, tram: 999, car: 999, busker: 999, moving: 0, bike: false, travelled: 0, rain: 0, snow: 0, night: 0 };
const picks = JSON.parse(readFileSync('scripts/sounds.json', 'utf8')) as Record<string, { kind: string; cuts?: Record<string, number[]> }>;
test('każdy dźwięk z listy ma plik, a całość nie obciąża wczytywania', () => {
  const names = [...Object.keys(BEDS), ...HITS, ...TRACKS, ...Object.keys(STEPS)]; let sum = 0;
  for (const n of names) { expect(existsSync(`public/audio/${n}.mp3`), n).toBe(true); sum += statSync(`public/audio/${n}.mp3`).size; }
  expect(names.sort()).toEqual(Object.keys(picks).sort()); expect(sum).toBeLessThan(9e6);
});
test('liczba kroków w silniku zgadza się z liczbą wyciętych nagrań', () => { for (const [n, k] of Object.entries(STEPS)) expect(k, n).toBe(Object.values(picks[n].cuts!).flat().length); });
test('ptaki śpiewają w dzień, świerszcze w nocy, a deszcz ucisza jedne i drugie', () => {
  const day = levels(calm), night = levels({ ...calm, night: 1 }), rain = levels({ ...calm, rain: 1 }), wet = levels({ ...calm, rain: 1, night: 1 });
  expect(day.birds).toBeGreaterThan(0.05); expect(day.crickets).toBe(0); expect(night.birds).toBe(0); expect(night.crickets).toBeGreaterThan(0.02); expect(rain.birds).toBeLessThan(day.birds * 0.2); expect(rain.rain).toBeGreaterThan(0.2); expect(wet.crickets).toBe(0);
});
test('rower słychać tylko podczas jazdy, a tramwaj tylko z bliska', () => {
  expect(levels({ ...calm, bike: true, moving: 5 }).bike).toBeGreaterThan(0.1); expect(levels({ ...calm, bike: true }).bike).toBe(0); expect(levels({ ...calm, moving: 5 }).bike).toBe(0); expect(levels({ ...calm, tram: 5 }).tram).toBeGreaterThan(0.3); expect(levels(calm).tram).toBe(0);
});
test('akordeon przycisza pianino, żeby nie grały na siebie', () => { const near = levels({ ...calm, busker: 5 }); expect(near.accordion).toBeGreaterThan(0.3); expect(near.piano).toBeLessThan(levels(calm).piano * 0.2); expect(levels(calm).accordion).toBe(0); });
test('dwa kolejne kroki nigdy nie są tym samym nagraniem', () => { let last = -1; const seen = new Set<number>(); for (let i = 0; i < 200; i++) { const v = variant(10, last, (i * 0.618) % 1); expect(v).not.toBe(last); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(10); last = v; seen.add(v); } expect(seen.size).toBe(10); });
test('pod ziemią słychać metro, a nie ulicę', () => {
  const under = levels({ ...calm, tram: 5, rain: 1, river: 1, metro: { hall: 1, belt: 1, train: 1 } }), street = levels(calm);
  for (const n of ['river', 'rain', 'tram', 'birds', 'air'] as const) expect(under[n], n).toBe(0);
  for (const n of ['metro-hall', 'escalator', 'metro-train'] as const) { expect(under[n], n).toBeGreaterThan(0.2); expect(street[n], n).toBe(0); }
});
