import { expect, test } from 'vitest';
import { fade, loudness } from '../src/audio/mix.ts';
test('głośność maleje z odległością i zanika poza zasięgiem', () => {
  expect(loudness(0, 50)).toBeCloseTo(1); expect(loudness(10, 50)).toBeGreaterThan(loudness(25, 50)); expect(loudness(50, 50)).toBe(0); expect(loudness(400, 50)).toBe(0);
});
test('wyciszenie w trakcie rozjaśniania startowego kasuje zaplanowaną rampę', () => {
  const calls: string[] = [], g = { value: 0.3, cancelScheduledValues: () => calls.push('cancel'), setValueAtTime: (v: number) => calls.push(`od ${v}`), setTargetAtTime: (v: number) => calls.push(`do ${v}`) };
  fade(g as unknown as AudioParam, 0, 1); expect(calls).toEqual(['cancel', 'od 0.3', 'do 0']);
});
