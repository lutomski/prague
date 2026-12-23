import { expect, test } from 'vitest';
import { FLAG, Flag } from '../src/life/flag.ts';

const at = (f: Flag, i: number, j: number) => { const p = f.mesh.geometry.getAttribute('position'), k = j * (FLAG.nu + 1) + i; return [p.getX(k), p.getY(k), p.getZ(k)]; };
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const run = (speed: number, s = 6) => { const f = new Flag(null); for (let t = 0; t < s; t += 1 / 60) f.update(1 / 60, speed); return f; };

test('brzeg przy drzewcu stoi, a wolny koniec faluje', () => {
  const f = run(1), pole = at(f, 0, 3), xs: number[] = []; for (let k = 0; k < 120; k++) { f.update(1 / 60, 1); xs.push(at(f, FLAG.nu, 3)[0]); }
  expect(dist(at(f, 0, 3), pole)).toBeLessThan(1e-6); expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.12);
});
test('w rejsie ciągnie się za rufą, na postoju opada', () => {
  const go = run(1), stay = run(0), j = FLAG.nv, a = at(go, FLAG.nu, j), b = at(stay, FLAG.nu, j), p = at(go, 0, j);
  expect(p[2] - a[2]).toBeGreaterThan(FLAG.w * 0.75); expect(p[1] - b[1]).toBeGreaterThan(FLAG.w * 0.55); expect(p[1] - a[1]).toBeLessThan(FLAG.w * 0.45);
});
test('tkanina się nie rozciąga i nie skacze między klatkami', () => {
  const f = run(0, 1); let max = 0;
  for (let k = 0; k < 600; k++) {
    const old = at(f, FLAG.nu, 0); f.update(1 / 60, Math.min(1, k / 300)); max = Math.max(max, dist(at(f, FLAG.nu, 0), old));
    let L = 0; for (let i = 0; i < FLAG.nu; i++) L += dist(at(f, i, 2), at(f, i + 1, 2)); expect(L).toBeCloseTo(FLAG.w, 3);
  }
  expect(max).toBeLessThan(0.06);
});
