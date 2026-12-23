import { expect, test } from 'vitest';
import { city } from './helpers.ts';
import { unpack } from '../src/data/geo.ts';
import { FRONTS, PLASTERED, along, isFront } from '../src/landmarks/eastSide.ts';
const ring = (id: number) => unpack(city.buildings.find((b) => b.id === id)!.o);
test('fasady wschodniej strony Rynku leżą na ścianach z mapy i patrzą na Rynek', () => {
  for (const f of Object.values(FRONTS)) for (const p of f.line) expect(Math.min(...ring(f.id).map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]))), String(f.id)).toBeLessThan(0.12);
  for (const f of Object.values(FRONTS)) for (const t of [0.02, 0.5, 0.98]) { const q = along(f.line, f.w * t); expect(q.nx).toBeLessThan(-0.85); expect(Math.hypot(q.nx, q.nz)).toBeCloseTo(1); }
  expect(FRONTS.kinsky.w).toBeGreaterThan(37); expect(FRONTS.bell.w).toBeCloseTo(12, 0); expect(FRONTS.school.w).toBeCloseTo(18.9, 0);
});
test('fronty nie dostają losowych okien, a pozostałe ściany tak', () => {
  for (const f of Object.values(FRONTS)) { expect(PLASTERED.has(f.id)).toBe(true); for (let i = 1; i < f.line.length; i++) { const a = f.line[i - 1], b = f.line[i]; expect(isFront(f.id, a, b) && isFront(f.id, b, a)).toBe(true); } }
  const b = ring(FRONTS.bell.id); expect(b.filter((p, i) => isFront(FRONTS.bell.id, p, b[(i + 1) % b.length]))).toHaveLength(1);
});
test('szkoła Tyńska ma niski mur, bo resztę wysokości robią szczyty', () => { const s = city.buildings.find((b) => b.id === FRONTS.school.id)!; expect(s.e).toBeLessThan(10); });
test('bryły z mapy nie zasłaniają wymodelowanego pałacu', () => {
  const f = FRONTS.kinsky; for (const b of city.buildings) if (b.id !== f.id) for (let u = 3; u < f.w - 3; u += 0.5) { const q = along(f.line, u), x = q.x + q.nx * 0.6, z = q.z + q.nz * 0.6, o = unpack(b.o); expect(o.reduce((c, p, i) => { const r = o[(i + o.length - 1) % o.length]; return (p[1] > z) !== (r[1] > z) && x < ((r[0] - p[0]) * (z - p[1])) / (r[1] - p[1]) + p[0] ? !c : c; }, false), `${b.id}`).toBe(false); }
});
test('każdy odcinek muru pod wymodelowaną fasadą jest rozpoznany jako front', () => {
  for (const f of Object.values(FRONTS)) { const o = ring(f.id); o.forEach((p, i) => { const q = o[(i + 1) % o.length], x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2; if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 1) return; let d = 9; for (let u = 0.6; u < f.w - 0.6; u += 0.2) { const a = along(f.line, u); d = Math.min(d, Math.hypot(a.x - x, a.z - z)); } if (d < 0.5) expect(isFront(f.id, p, q), `${f.id}: ${p} ${q}`).toBe(true); }); }
});
