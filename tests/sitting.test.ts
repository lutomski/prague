import { expect, test } from 'vitest';
import { Sitting } from '../src/player/sitting.ts';
import type { Seat } from '../src/life/people.ts';

const seats: Seat[] = [{ x: 1, y: 2, z: 0, yaw: 0.5, place: 'U Parlamentu' }, { x: 1.4, y: 2, z: 0, yaw: 0 }, { x: 9, y: 2, z: 0, yaw: 0 }, { x: 0.3, y: 9, z: 0, yaw: 0 }];
const body = () => ({ x: 0.2, y: 2, z: 0.1, yaw: 0, pitch: 0, heading: 0, speed: 1 });
test('proponuje najbliższe wolne krzesło na tym samym poziomie', () => {
  const s = new Sitting(); expect(s.near(body(), seats, () => false)).toBe(seats[0]); expect(s.near(body(), seats, (q) => q === seats[0])).toBe(seats[1]); expect(s.near({ ...body(), x: 5 }, seats, () => false)).toBe(null);
});
test('z dwóch krzeseł przy stoliku wybiera to z widokiem na ulicę', () => { const a: Seat = { x: 0.8, y: 2, z: 0, yaw: 0, view: -1 }, b: Seat = { x: 1.1, y: 2, z: 0, yaw: 0, view: 1 }; expect(new Sitting().near(body(), [a, b], () => false)).toBe(b); });
test('siada płynnie, patrzy przed siebie, a po wstaniu wraca dokładnie tam, skąd przyszedł', () => {
  const s = new Sitting(), p = body(); s.sit(p, seats[0]); s.update(1 / 60, p, 1.68); expect(s.eye).toBeGreaterThan(1.5); expect(p.x).toBeLessThan(0.5);
  for (let i = 0; i < 120; i++) s.update(1 / 60, p, 1.68); expect(p.x).toBeCloseTo(1); expect(s.eye).toBeCloseTo(1.2, 1); expect(Math.cos(p.yaw - 0.5 - Math.PI)).toBeCloseTo(1); expect(p.speed).toBe(0);
  p.yaw = 2; s.update(1 / 60, p, 1.68); expect(p.yaw).toBe(2);
  s.stand(); for (let i = 0; i < 120; i++) s.update(1 / 60, p, 1.68); expect(s.active).toBe(false); expect([p.x, p.y, p.z]).toEqual([0.2, 2, 0.1]); expect(p.yaw).toBe(2);
});
test('przeniesienie w inne miejsce kończy siedzenie bez cofania gracza', () => { const s = new Sitting(), p = body(); s.sit(p, seats[0]); s.update(0.1, p, 1.68); s.abandon(); p.x = 50; s.update(0.1, p, 1.68); expect(p.x).toBe(50); expect(s.seat).toBe(null); });
