import { expect, test } from 'vitest';
import { WEATHERS, approach, blend, outside, parseWeather } from '../src/world/weather.ts';
import type { Weather } from '../src/world/weather.ts';

test('nieznana albo brakująca zapisana pogoda daje słońce', () => {
  expect(parseWeather(null)).toBe('słonecznie'); expect(parseWeather('grad')).toBe('słonecznie'); expect(parseWeather('toString')).toBe('słonecznie'); expect(parseWeather('deszcz')).toBe('deszcz');
});
test('każda pogoda ma dokładnie jeden rodzaj opadu albo żaden, a słońce świeci tylko bez chmur', () => {
  for (const w of Object.keys(WEATHERS) as Weather[]) { const l = WEATHERS[w]; expect(l.rain * l.flakes).toBe(0); if (l.cover > 0.9) expect(l.sun).toBe(0); }
  expect(WEATHERS.deszcz.rain).toBe(1); expect(WEATHERS.deszcz.wet).toBe(1); expect(WEATHERS.śnieg.flakes).toBe(1); expect(WEATHERS.śnieg.snow).toBe(1); expect(WEATHERS.mgła.fog).toBeGreaterThan(WEATHERS.słonecznie.fog * 10);
});
test('przejście zaczyna się w starej pogodzie, kończy dokładnie w nowej i nie psuje wzorców', () => {
  const a = WEATHERS.słonecznie, b = WEATHERS.śnieg, before = JSON.stringify(WEATHERS);
  expect(blend(a, b, 0)).toEqual(a); expect(blend(a, b, 1)).toEqual(b);
  const m = blend(a, b, 0.5); expect(m.snow).toBeCloseTo(0.5); expect(m.haze[0]).toBeCloseTo((a.haze[0] + b.haze[0]) / 2); m.haze[0] = 9;
  expect(JSON.stringify(WEATHERS)).toBe(before);
});
test('zmiana pogody w połowie przejścia rusza od bieżącego stanu, bez skoku', () => {
  const t = approach(WEATHERS.słonecznie); t.to('deszcz'); for (let i = 0; i < 10; i++) t.step(0.1);
  const mid = t.now.wet; expect(mid).toBeGreaterThan(0); expect(mid).toBeLessThan(1);
  t.to('słonecznie'); t.step(0.001); expect(Math.abs(t.now.wet - mid)).toBeLessThan(0.02);
  for (let i = 0; i < 60; i++) t.step(0.1);
  expect(t.now).toEqual(WEATHERS.słonecznie); expect(t.step(0.1)).toBe(false);
});
test('w deszczu z ulicy znika część ludzi, zawsze ci sami, a pary nie są rozdzielane', () => {
  const n = (s: number) => Array.from({ length: 300 }, (_, i) => outside(i, s)).filter(Boolean).length;
  expect(n(1)).toBe(300); expect(n(0)).toBe(0); expect(n(0.5)).toBeGreaterThan(110); expect(n(0.5)).toBeLessThan(190);
  for (let i = 0; i < 300; i++) { if (outside(i, 0.3)) expect(outside(i, 0.6)).toBe(true); if (i % 3 === 1) expect(outside(i, 0.5)).toBe(outside(i - 1, 0.5)); }
});
