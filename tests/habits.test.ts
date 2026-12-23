import { expect, test } from 'vitest';
import { Habit, ACTS } from '../src/life/habits.ts';
import { rng } from '../src/data/geo.ts';

const calm = { pair: false, wet: false, clear: true, sight: true, bag: false };
test('spacerowicz przystaje, robi coś i rusza dalej, bez nagłych zmian prędkości', () => {
  const seenActs = new Set<string>();
  for (let k = 0; k < 40; k++) {
    const h = new Habit(rng(k + 1)); let old = h.pace, stops = 0, was = 'go';
    for (let i = 0; i < 6000; i++) {
      h.update(0.05, { ...calm, bag: k % 2 === 0 }); expect(Math.abs(h.pace - old)).toBeLessThan(0.12); old = h.pace; seenActs.add(h.act);
      if (h.act !== 'go' && was === 'go') stops++; if (h.act !== 'go') expect(h.pace).toBeLessThan(0.1); was = h.act;
    }
    expect(stops).toBeGreaterThan(0);
  }
  for (const a of ACTS) if (a !== 'talk') expect(seenActs.has(a), a).toBe(true);
});
test('na torach, w deszczu i bez widoku na zabytek zachowuje się rozsądnie', () => {
  for (let k = 0; k < 20; k++) {
    const h = new Habit(rng(k + 1)); for (let i = 0; i < 4000; i++) { h.update(0.05, { ...calm, clear: false }); expect(h.act).toBe('go'); }
    const w = new Habit(rng(k + 1)); for (let i = 0; i < 4000; i++) { w.update(0.05, { ...calm, wet: true }); expect(w.act).toBe('go'); }
    const n = new Habit(rng(k + 1)); for (let i = 0; i < 4000; i++) { n.update(0.05, { ...calm, sight: false }); expect(n.act).not.toBe('photo'); }
  }
});
test('pary przystają głównie po to, żeby porozmawiać', () => {
  let talk = 0, all = 0; for (let k = 0; k < 30; k++) { const h = new Habit(rng(k + 1)); let was = 'go'; for (let i = 0; i < 6000; i++) { h.update(0.05, { ...calm, pair: true }); if (h.act !== 'go' && was === 'go') { all++; if (h.act === 'talk') talk++; } was = h.act; } }
  expect(talk / all).toBeGreaterThan(0.4);
});
test('kuca tylko ten, kto niesie torbę, i nie wyciąga wtedy telefonu', () => {
  for (let k = 0; k < 20; k++) for (const bag of [true, false]) { const h = new Habit(rng(k + 1)); for (let i = 0; i < 4000; i++) { h.update(0.05, { ...calm, bag }); expect(h.act).not.toBe(bag ? 'phone' : 'pick'); if (bag) expect(h.act).not.toBe('photo'); } }
});
