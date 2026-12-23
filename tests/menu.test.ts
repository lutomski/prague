import { expect, test } from 'vitest';
import { Clock } from '../src/world/daytime.ts';
import { MAP, clockText, onMap, periodAt, signLight } from '../src/ui/menuModel.ts';
import { PLACES } from '../src/ui/places.ts';
test('godzina ma czytelny zapis i nazwę pory', () => {
  expect(clockText(15.8)).toBe('15:48'); expect(clockText(23.9999)).toBe('0:00'); expect(clockText(6.4)).toBe('6:24');
  for (const [h, n] of [[6.4, 'świt'], [10, 'przedpołudnie'], [13, 'południe'], [15.8, 'popołudnie'], [19.65, 'zachód'], [20.8, 'wieczór'], [23.5, 'noc'], [2, 'noc']] as const) expect(periodAt(h), String(h)).toBe(n);
});
test('odblask na tabliczce idzie z lewej na prawą i gaśnie w chmurach', () => {
  expect(signLight(7, 0).x).toBeLessThan(signLight(13, 0).x); expect(signLight(13, 0).x).toBeLessThan(signLight(19, 0).x);
  expect(signLight(13, 1).strength).toBeLessThan(0.05); expect(signLight(13, 0).strength).toBeLessThanOrEqual(0.16); expect(signLight(1, 0).strength).toBeLessThan(signLight(13, 0).strength);
});
test('wszystkie miejsca mieszczą się na mapie w menu', () => { for (const p of PLACES) { const [u, v] = onMap(p.at); expect(u).toBeGreaterThan(0.02); expect(u).toBeLessThan(0.98); expect(v).toBeGreaterThan(0.04); expect(v).toBeLessThan(0.96); } expect(MAP.w / MAP.h).toBeGreaterThan(2); });
test('zegar cofa się krótszą drogą i daje się ustawić wprost', () => {
  const c = new Clock(15, false); c.to(14); let least = 15, most = 15; while (c.sweeping) { c.step(0.1); least = Math.min(least, c.hour); most = Math.max(most, c.hour); } expect(c.hour).toBe(14); expect(most).toBeLessThanOrEqual(15); expect(least).toBeGreaterThanOrEqual(14);
  c.to(20); c.set(3.25); c.step(1); expect(c.hour).toBe(3.25);
});
