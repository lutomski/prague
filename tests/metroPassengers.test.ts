import { expect, test } from 'vitest';
import type { Person } from '../src/life/crowd.ts';
import { MetroWorld, PERIOD, TRACK } from '../src/metro/line.ts';
import { passengers } from '../src/metro/passengers.ts';

const clips = { walk: [0, 36, 1.1], stroll: [36, 42, 0.8], idle: [78, 32], look: [110, 32], sit: [142, 16], phone: [242, 32, 0, 6] }, people = Array.from({ length: 39 }, (_, i) => ({ name: `Male_Adult_${i}`, clips })) as unknown as Person[];
test('podróżni nie przeskakują, nie stoją na torach i mają zajęcie na każdym peronie', () => {
  const world = new MetroWorld(), last = new Map<string, { x: number; y: number; z: number; rel: number; t: number }>(), first = new Map<string, number>(); let busy = 0, seats = 0;
  for (let t = 1000; t < 1000 + PERIOD * 2; t += 0.1) {
    const l = passengers(t, people, null); let waiting = 0;
    for (const p of l) {
      const before = last.get(p.key), rel = p.x - (p.train ?? 0);
      if (p.clip === 'sit') seats++;
      if (before && t - before.t < 0.15) { const d = Math.min(Math.hypot(p.x - before.x, p.z - before.z), Math.hypot(rel - before.rel, p.z - before.z)); expect(d).toBeLessThan(0.45); expect(Math.abs(p.y - before.y)).toBeLessThan(0.35); }
      else if (!before && t > 1000.05 && p.clip !== 'sit' && p.train === null) { first.set(p.key, p.y); expect(p.y).toBeGreaterThan(27); }
      const street = p.y > 27 && world.blocked(p.x, 0, 0.05); if (street) { last.set(p.key, { x: p.x, y: p.y, z: p.z, rel, t }); continue; }
      if (p.train === null) { expect(world.blocked(p.x, p.z, 0.05), `${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBe(false); if (p.clip !== 'walk' && Math.abs(p.z) > 5) waiting++; } else expect(Math.abs(Math.abs(p.z) - TRACK)).toBeLessThan(3.2);
      last.set(p.key, { x: p.x, y: p.y, z: p.z, rel, t });
    }
    busy += waiting;
  }
  expect(first.size).toBeGreaterThan(8); expect(busy / (PERIOD * 20)).toBeGreaterThan(4); expect(seats).toBeGreaterThan(0);
});
