import { expect, test } from 'vitest';
import { APOSTLES, Hour, nextShow, playsWhenFlowing, strikesAt } from '../src/landmarks/orlojHour.ts';
const run = (hour: number) => { const h = new Hour(), seen: { t: number; kind: string }[] = []; h.start(hour); let t = 0; const frames: ReturnType<Hour['pose']>[] = []; for (; t < 200 && h.active; t += 0.05) { for (const kind of h.step(0.05)) seen.push({ t, kind }); frames.push(h.pose()); } return { h, seen, frames, t }; };
test('Orloj bije od 1 do 24 według czasu zimowego', () => { expect(strikesAt(15)).toBe(14); expect(strikesAt(9)).toBe(8); expect(strikesAt(23)).toBe(22); expect(strikesAt(13)).toBe(12); expect(strikesAt(1)).toBe(24); });
test('czeka się na najbliższą pełną godzinę między 9 a 23, a nocą do 9', () => {
  expect(nextShow(15.8)).toBe(16); expect(nextShow(16)).toBe(17); expect(nextShow(6.4)).toBe(9); expect(nextShow(8.99)).toBe(9); expect(nextShow(22.5)).toBe(23); expect(nextShow(23.5)).toBe(9); expect(nextShow(0)).toBe(9);
});
test('gdy doba płynie, przedstawienie jest co trzecią godzinę, a nocą cisza', () => { expect(Array.from({ length: 24 }, (_, h) => h).filter(playsWhenFlowing)).toEqual([9, 12, 15, 18, 21]); });
test('najpierw dzwoni Śmierć, idą apostołowie, pieje kogut, na końcu bije godzina', () => {
  const { seen, t } = run(16), at = (k: string) => seen.filter((e) => e.kind === k).map((e) => e.t);
  expect(at('śmierć').length).toBeGreaterThan(8); expect(at('kogut')).toHaveLength(1); expect(at('godzina')).toHaveLength(15);
  expect(at('śmierć')[0]).toBeLessThan(1); expect(at('kogut')[0]).toBeGreaterThan(Math.max(...at('śmierć'))); expect(at('godzina')[0]).toBeGreaterThan(at('kogut')[0] + 1); expect(at('kogut')[0]).toBeLessThan(45); expect(t).toBeLessThan(95);
});
test('każdy z dwunastu apostołów pokazuje się raz, tylko w otwartym oknie, i nikt nie wyskakuje nagle', () => {
  const { frames } = run(12), seen = new Set<number>(); let last = Array(APOSTLES).fill(0) as number[];
  for (const f of frames) { f.apostles.forEach((k, i) => { if (k > 0.02) expect(f.doors).toBeGreaterThan(0.95); if (k > 0.98) seen.add(i); expect(Math.abs(k - last[i])).toBeLessThan(0.15); }); expect(f.apostles.filter((k, i) => i % 2 === 0 && k > 0.3).length).toBeLessThan(2); last = f.apostles; }
  expect(seen.size).toBe(12);
});
test('po wszystkim i po przerwaniu zegar wraca do spoczynku', () => { const { h } = run(9), rest = new Hour().pose(); expect(h.active).toBe(false); expect(h.pose()).toEqual(rest); h.start(10); h.step(10); h.stop(); expect(h.pose()).toEqual(rest); expect(h.step(1)).toEqual([]); });
