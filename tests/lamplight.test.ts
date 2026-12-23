import { expect, test } from 'vitest';
import { castLamps, REACH } from '../src/world/lamplight.ts';

const area = { x0: 0, z0: 0, w: 80, h: 60 }, wall = (x: number, z: number) => x > 30 && x < 36 && z > 5 && z < 55;
const f = castLamps([{ x: 24, y: 10, z: 30 }], area, wall), at = (x: number, z: number) => { const i = (z * area.w + x) * 4; return { dx: (f[i] / 255) * 2 - 1, dz: (f[i + 1] / 255) * 2 - 1, i: f[i + 2] }; };
test('latarnia świeci najmocniej pod sobą, słabnie z odległością i nie sięga poza zasięg', () => {
  expect(at(24, 30).i).toBeGreaterThan(at(18, 30).i); expect(at(18, 30).i).toBeGreaterThan(at(12, 30).i); expect(at(12, 30).i).toBeGreaterThan(0); expect(at(24 - REACH - 1, 30).i).toBe(0);
});
test('światło nie przechodzi przez kamienicę, ale oświetla jej ścianę', () => {
  expect(at(38, 30).i).toBe(0); expect(at(29, 30).i).toBeGreaterThan(0); expect(at(30, 30).i).toBeGreaterThan(0);
});
test('zapisany kierunek wskazuje latarnię', () => { expect(at(18, 30).dx).toBeGreaterThan(0.2); expect(Math.abs(at(18, 30).dz)).toBeLessThan(0.1); expect(at(24, 38).dz).toBeLessThan(-0.2); });
