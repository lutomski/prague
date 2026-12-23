import { expect, test } from 'vitest';
import { GABLES, gableOutline, gableFor } from '../src/world/gables.ts';
test('szczyty są symetryczne, stoją na gzymsie i mieszczą się w szerokości domu', () => {
  for (const kind of GABLES) {
    const o = gableOutline(kind, 10, 5), xs = o.map((p) => p[0]), ys = o.map((p) => p[1]);
    expect(Math.min(...ys), kind).toBe(0); expect(Math.max(...ys), kind).toBeCloseTo(5, 5); expect(Math.max(...xs), kind).toBeLessThanOrEqual(5); expect(Math.min(...xs), kind).toBeCloseTo(-Math.max(...xs), 5);
    for (const [x, y] of o) expect(o.some((q) => Math.abs(q[0] + x) < 1e-6 && Math.abs(q[1] - y) < 1e-6), `${kind} ${x},${y}`).toBe(true);
  }
});
test('szczyt dostaje dom o właściwej szerokości i ze spadzistym dachem', () => {
  expect(gableFor({ w: 10, wall: 14, roof: 5, pick: 0.1 })).not.toBeNull(); expect(gableFor({ w: 40, wall: 14, roof: 5, pick: 0.1 })).toBeNull(); expect(gableFor({ w: 10, wall: 14, roof: 0.4, pick: 0.1 })).toBeNull(); expect(gableFor({ w: 10, wall: 14, roof: 5, pick: 0.95 })).toBeNull();
  const g = gableFor({ w: 10, wall: 14, roof: 5, pick: 0.1 })!; expect(g.ridge).toBeLessThan(5); expect(g.ridge).toBeLessThan(g.h);
});
