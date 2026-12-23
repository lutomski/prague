import { expect, test } from 'vitest';
import { city } from './helpers.ts';
import { LANDMARKS, faceTowards, facesOf } from '../src/landmarks/details.ts';
import { pointInRing, unpack } from '../src/data/geo.ts';
test('zabytki z listy istnieją na mapie, a ich ściany patrzą na zewnątrz', () => {
  for (const [name, id] of Object.entries(LANDMARKS)) {
    const b = city.buildings.find((q) => q.id === id); expect(b, name).toBeDefined(); const ring = unpack(b!.o), f = facesOf(ring); expect(f.length, name).toBeGreaterThan(2);
    for (const q of f) { expect(pointInRing(q.x + q.nx * 0.3, q.z + q.nz * 0.3, ring), name).toBe(false); expect(pointInRing(q.x - q.nx * 0.3, q.z - q.nz * 0.3, ring), name).toBe(true); }
  }
});
test('reprezentacyjne ściany patrzą tam, gdzie w Pradze', () => {
  const ring = (id: number) => unpack(city.buildings.find((q) => q.id === id)!.o);
  const east = faceTowards(ring(LANDMARKS.bridgeOld), 1, 0); expect(east.nx).toBeGreaterThan(0.9); expect(east.w).toBeGreaterThan(9);
  const south = faceTowards(ring(LANDMARKS.vitSouth), 0, 1, 8); expect(south.nz).toBeGreaterThan(0.8); expect(south.w).toBeGreaterThan(8.5);
  expect(facesOf(ring(LANDMARKS.msTower), 6).length).toBe(4);
});
