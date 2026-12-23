import { expect, test } from 'vitest';
import { city } from './helpers.ts';
import { Terrain } from '../src/world/terrain.ts';
import { createDecks } from '../src/world/decks.ts';
import { bridgeSpans, bridgeStatues } from '../src/landmarks/bridges.ts';
import { clockAngles, pragueTime, withoutSummerTime } from '../src/landmarks/orloj.ts';

const deck = createDecks(city, new Terrain(city.terrain)).find((d) => d.name === 'Karlův most')!;
test('most Karola ma 16 przęseł i 30 grup posągów stojących przy balustradzie', () => {
  expect(bridgeSpans(deck, city)).toHaveLength(16);
  const s = bridgeStatues(deck, city);
  expect(s).toHaveLength(30);
  for (const p of s) { expect(deck.contains(p.x, p.z)).toBe(true); expect(p.name.length).toBeGreaterThan(3); }
});
test('każde przęsło ma prześwit nad wodą', () => { for (const [a, b] of bridgeSpans(deck, city)) expect(b - a).toBeGreaterThan(5); });
test('Orloj pokazuje czas w Pradze, także latem', () => {
  expect(pragueTime(new Date('2026-01-10T11:30:00Z'))).toEqual({ h: 12, m: 30, s: 0 });
  expect(pragueTime(new Date('2026-07-10T11:30:00Z'))).toEqual({ h: 13, m: 30, s: 0 });
});
test('wskazówka Orloja obraca się raz na dobę, południe u góry', () => {
  expect(clockAngles({ h: 12, m: 0, s: 0 }).hand).toBeCloseTo(0);
  expect(clockAngles({ h: 18, m: 0, s: 0 }).hand).toBeCloseTo(-Math.PI / 2);
});
test('balustrada mostu Karola biegnie prosto, bez wchodzenia na izbice filarów', () => {
  for (const p of deck.ring) {
    const s = deck.along(...p), o = deck.at(s), off = (p[0] - o.p[0]) * -o.d[1] + (p[1] - o.p[1]) * o.d[0];
    if (s < 100 || s > 142) expect(Math.abs(off), `s=${s.toFixed(0)}`).toBeLessThan(10);
    if (s > 30 && s < 100) expect(Math.abs(off), `s=${s.toFixed(0)}`).toBeLessThan(7);
  }
  // Bez uskoków w poprzek pomostu, przez które było widać rzekę.
  deck.ring.forEach((p, i) => { const q = deck.ring[(i + 1) % deck.ring.length], s = deck.along(...p); if (s < 26 || s > 455 || (s > 95 && s < 145)) return; expect(Math.abs(deck.along(...q) - s), `s=${s.toFixed(0)}`).toBeGreaterThan(0.8); });
});
test('Orloj nie zna czasu letniego: o 13:00 złota ręka stoi na górnej XII', () => {
  expect(clockAngles(withoutSummerTime({ h: 13, m: 0, s: 0 })).hand).toBeCloseTo(0); expect(withoutSummerTime({ h: 0, m: 20, s: 5 })).toEqual({ h: 23, m: 20, s: 5 });
});
