import { expect, test } from 'vitest';
import { Terrain } from '../src/world/terrain.ts';
import { city } from './helpers.ts';

const t = new Terrain(city.terrain);
test('wysokości znanych miejsc zgadzają się z rzeczywistością (m nad Wełtawą)', () => {
  expect(t.heightAt(745, -60)).toBeGreaterThan(3);
  expect(t.heightAt(745, -60)).toBeLessThan(9);
  expect(t.heightAt(-740, -455)).toBeGreaterThan(60);
  expect(t.heightAt(-740, -455)).toBeLessThan(75);
});
test('teren jest ciągły na granicach komórek', () => {
  for (let i = 0; i < 400; i++) {
    const x = city.terrain.x0 + (100 + i) * city.terrain.cell, z = -300 + i;
    expect(Math.abs(t.heightAt(x - 1e-4, z) - t.heightAt(x + 1e-4, z))).toBeLessThan(0.01);
  }
});
test('poza siatką zwraca skończoną wysokość', () => {
  expect(Number.isFinite(t.heightAt(1e5, -1e5))).toBe(true);
});
test('rzeźba terenu leży we właściwym miejscu', () => {
  const t = new Terrain(city.terrain), h = (x: number, z: number) => t.heightAt(x, z);
  // Trzeci dziedziniec zamku jest niemal płaski, a Jelení příkop to wąwóz na północ od katedry.
  expect(Math.abs(h(-736, -400) - h(-790, -430))).toBeLessThan(6);
  expect(h(-750, -456) - Math.min(...Array.from({ length: 20 }, (_, i) => h(-800, -520 - i * 12)))).toBeGreaterThan(15);
  // Szczyt Petřína: około 318 m n.p.m., czyli ponad 125 m nad Wełtawą.
  expect(h(-1136, 366)).toBeGreaterThan(120);
});
