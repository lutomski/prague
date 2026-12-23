import { expect, test } from 'vitest';
import * as THREE from 'three';
import { buildCar, buildWheel, coarse } from '../src/life/carModels.ts';
import { FLEET } from '../src/life/carTypes.ts';
const count = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
test('uproszczone auto ma ten sam obrys i ułamek trójkątów', () => {
  for (const t of FLEET) { const m = buildCar(t); for (const [cell, share, off] of [[0.1, 0.5, 0.08], [0.2, 0.2, 0.14]] as const) {
    const a = coarse(m.paint, cell); m.paint.computeBoundingBox(); a.computeBoundingBox(); expect(count(a) / count(m.paint), t.shape).toBeLessThan(share); expect(count(a)).toBeGreaterThan(80);
    // Bez szpar: w jednej komórce siatki leży jeden punkt.
    const p = a.getAttribute('position'), near = new Set<string>(); for (let i = 0; i < p.count; i++) near.add([0, 1, 2].map((c) => p.getComponent(i, c).toFixed(5)).join()); const cells = new Set<string>(), q = m.paint.getAttribute('position'); for (let i = 0; i < q.count; i++) cells.add([0, 1, 2].map((c) => Math.round(q.getComponent(i, c) / cell)).join()); expect(near.size).toBeLessThanOrEqual(cells.size);
    for (const k of ['x', 'y', 'z'] as const) { expect(Math.abs(a.boundingBox!.max[k] - m.paint.boundingBox!.max[k])).toBeLessThan(off); expect(Math.abs(a.boundingBox!.min[k] - m.paint.boundingBox!.min[k])).toBeLessThan(off); }
    expect(Object.keys(a.attributes).sort()).toEqual(Object.keys(m.paint.attributes).filter((k) => k !== 'uv').sort()); } }
  expect(count(coarse(buildWheel(), 0.28))).toBeLessThan(700);
});
test('kierowca jest osobną częścią, więc stojące auto może być puste', () => { for (const t of FLEET) expect(count(buildCar(t).driver)).toBeGreaterThan(100); });
