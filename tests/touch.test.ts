import { expect, test } from 'vitest';
import { Touch } from '../src/player/touch.ts';
const W = 800, H = 400;
test('lewy kciuk chodzi: kierunek z wychylenia, bieg dopiero na krańcu', () => {
  const t = new Touch(); expect(t.intent()).toBe(null); t.down(1, 120, 300, W, H); expect(t.intent()).toEqual({ forward: 0, side: 0, fast: false });
  t.move(1, 120, 270); let i = t.intent()!; expect(i.forward).toBeGreaterThan(0.3); expect(i.forward).toBeLessThan(0.9); expect(Math.abs(i.side)).toBeLessThan(0.01); expect(i.fast).toBe(false);
  t.move(1, 120, 160); i = t.intent()!; expect(i.forward).toBeCloseTo(1); expect(i.fast).toBe(true); t.move(1, 180, 300); i = t.intent()!; expect(i.side).toBeCloseTo(1); expect(Math.abs(i.forward)).toBeLessThan(0.01); t.move(1, 120, 360); expect(t.intent()!.forward).toBeCloseTo(-1); t.up(1); expect(t.intent()).toBe(null);
});
test('prawy kciuk się rozgląda i nie przeszkadza chodzeniu drugim', () => {
  const t = new Touch(); t.down(1, 100, 300, W, H); t.down(2, 600, 200, W, H); t.move(1, 100, 240); expect(t.move(2, 630, 190)).toEqual([30, -10]); expect(t.move(2, 640, 190)).toEqual([10, 0]); expect(t.intent()!.forward).toBeCloseTo(1); expect(t.move(1, 100, 230)).toBe(null); t.up(1); expect(t.intent()).toBe(null); expect(t.move(2, 650, 190)).toEqual([10, 0]);
});
test('drżenie kciuka przy środku nie rusza postaci, a trzeci palec niczego nie psuje', () => {
  const t = new Touch(); t.down(1, 100, 300, W, H); t.move(1, 104, 297); expect(t.intent()).toEqual({ forward: 0, side: 0, fast: false }); t.down(2, 700, 100, W, H); t.down(3, 650, 100, W, H); t.up(3); expect(t.move(2, 710, 100)).toEqual([10, 0]); t.clear(); expect(t.intent()).toBe(null); expect(t.move(2, 720, 100)).toBe(null);
});
