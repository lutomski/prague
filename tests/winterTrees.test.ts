import { expect, test } from 'vitest';
import { twigs } from '../src/world/twigs.ts';
test('zimowa gałąź rozrasta się od środka karty, cienieje ku końcom i mieści się w teksturze', () => {
  const l = twigs(7); expect(l.length).toBeGreaterThan(120); expect(l.length).toBeLessThan(900);
  for (const s of l) { for (const v of [s.x0, s.y0, s.x1, s.y1]) { expect(v).toBeGreaterThan(0.01); expect(v).toBeLessThan(0.99); } expect(s.w).toBeGreaterThan(0.0015); }
  const mean = (d: number) => { const q = l.filter((s) => s.depth === d); return q.reduce((a, s) => a + s.w, 0) / q.length; }; expect(mean(0)).toBeGreaterThan(mean(2)); expect(mean(2)).toBeGreaterThan(mean(4));
  // Gałązki sięgają we wszystkie strony, więc korona nie ma dziur.
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) expect(l.filter((s) => (s.x1 - 0.5) * sx > 0.12 && (s.y1 - 0.5) * sy > 0.12).length).toBeGreaterThan(8);
});
