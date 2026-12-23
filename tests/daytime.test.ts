import { expect, test } from 'vitest';
import { Clock, TIMES, blaze, dayAt, streetLife, windows } from '../src/world/daytime.ts';
import { WEATHERS } from '../src/world/weather.ts';

const LIGHT = 1e-6;
test('słońce wschodzi na wschodzie, w południe stoi na południu, zachodzi na zachodzie', () => {
  const rise = dayAt(6.3).sun, noon = dayAt(13).sun, set = dayAt(19.7).sun;
  expect(rise[0]).toBeGreaterThan(0.8); expect(set[0]).toBeLessThan(-0.8); expect(noon[2]).toBeGreaterThan(0.5); expect(Math.abs(noon[0])).toBeLessThan(0.02);
  expect(noon[1]).toBeGreaterThan(rise[1]); expect(dayAt(1).sun[1]).toBeLessThan(-0.3);
  for (const s of [rise, noon, set]) expect(Math.hypot(...s)).toBeCloseTo(1);
});
test('światło nigdy nie świeci spod ziemi, a słońce i księżyc zmieniają się, gdy oba są zgaszone', () => {
  let was = dayAt(0);
  for (let h = 0.02; h <= 24; h += 0.02) {
    const d = dayAt(h); if (d.power > LIGHT) expect(d.light[1]).toBeGreaterThan(0);
    const jump = Math.hypot(...d.light.map((v, i) => v - was.light[i])); if (jump > 0.1) expect(Math.max(d.power, was.power)).toBeLessThan(LIGHT);
    for (const k of ['power', 'ambient', 'lamps', 'stars', 'dusk', 'gain'] as const) expect(Math.abs(d[k] - was[k])).toBeLessThan(0.06);
    was = d;
  }
});
test('latarnie palą się w nocy i gasną w dzień; w nocy jest ciemniej, ale nie czarno', () => {
  expect(dayAt(13).lamps).toBe(0); expect(dayAt(15.8).stars).toBe(0); expect(dayAt(23.5).lamps).toBe(1); expect(dayAt(23.5).ambient).toBeLessThan(0.1); expect(dayAt(23.5).ambient).toBeGreaterThan(0);
});
test('popołudnie wygląda jak dotąd, a chmury zasłaniają też księżyc', () => {
  const a = WEATHERS.słonecznie, b = blaze(a, dayAt(TIMES.popołudnie)); expect(b.sun).toBeCloseTo(a.sun, 0); expect(b.exposure).toBeCloseTo(a.exposure, 1); expect(b.haze[2]).toBeCloseTo(a.haze[2], 1);
  expect(blaze(WEATHERS.deszcz, dayAt(23.5)).sun).toBe(0); expect(blaze(a, dayAt(23.5)).sun).toBeGreaterThan(0); expect(a.sun).toBe(7.5);
});
test('nad ranem ulice są prawie puste, w środku dnia pełne, a kawiarnie w nocy zamknięte', () => {
  expect(streetLife(14).walkers).toBe(1); expect(streetLife(3.5).walkers).toBeLessThan(0.1); expect(streetLife(3.5).walkers).toBeGreaterThan(0); expect(streetLife(23).walkers).toBeLessThan(streetLife(20).walkers);
  expect(streetLife(3).seats).toBe(0); expect(streetLife(19).seats).toBe(1); expect(streetLife(2).trams).toBeLessThan(0.4); expect(streetLife(2).trams).toBeGreaterThan(0); expect(streetLife(12).trams).toBe(1);
  for (const k of ['walkers', 'seats', 'trams'] as const) expect(streetLife(0)[k]).toBeCloseTo(streetLife(24)[k]);
});
test('okna świecą wieczorem, a w środku nocy tylko nieliczne', () => {
  expect(windows(13)).toBe(0); expect(windows(21)).toBeGreaterThan(0.35); expect(windows(3)).toBeLessThan(0.1); expect(windows(3)).toBeGreaterThan(0);
});
test('zegar płynie przez północ, a wybrana pora przychodzi płynnie i dokładnie', () => {
  const c = new Clock(23.99, true); c.step(60); expect(c.hour).toBeGreaterThan(0); expect(c.hour).toBeLessThan(2);
  c.flowing = false; const h = c.hour; c.step(10); expect(c.hour).toBe(h);
  c.to(0.5); let big = 0; for (let i = 0; i < 400; i++) { const w = c.hour; c.step(1 / 60); big = Math.max(big, (c.hour - w + 24) % 24); } expect(c.hour).toBe(0.5); expect(big).toBeLessThan(0.3);
  c.flowing = true; c.to(13); c.step(0.5); expect(c.sweeping).toBe(true); for (let i = 0; i < 600; i++) c.step(1 / 60); expect(c.hour).toBeGreaterThan(13); expect(c.hour).toBeLessThan(13.3);
});
