import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import type { Person } from '../src/life/crowd.ts';
import { unpackPoses } from '../src/life/crowd.ts';
import { BAG, HAND, bagAt, blend, measure } from '../src/life/wear.ts';

const info = JSON.parse(readFileSync('public/people/people.json', 'utf8')) as { people: Person[] }, z = gunzipSync(readFileSync('public/people/people.pack')), bin = z.buffer.slice(z.byteOffset, z.byteOffset + z.byteLength) as ArrayBuffer;
test('czapka okrywa czubek głowy, a nie zasłania oczu; szalik owija szyję pod brodą', () => {
  for (const p of info.people) {
    const m = measure(p, bin), l = p.lods[0], pos = new Int16Array(bin, l.pos, l.n * 4); let top = 0; for (let i = 0; i < l.n; i++) top = Math.max(top, pos[i * 4 + 1] / 8000);
    const k = top / 1.8, brim = m.hat.y; expect(top - brim, p.name).toBeGreaterThan(0.08 * k); expect(top - brim, p.name).toBeLessThan(0.14 * k); expect(m.hat.y + m.hat.h, p.name).toBeGreaterThan(top);
    expect(m.hat.rx).toBeGreaterThan(0.08 * k); expect(m.hat.rx).toBeLessThan(0.17); expect(m.scarf.y).toBeLessThan(top - 0.2 * k); expect(m.scarf.y).toBeGreaterThan(top - 0.36 * k);
  }
});
test('torba wisi w dłoni, przy kucnięciu stoi na ziemi i nigdzie nie przeskakuje', () => {
  for (const p of info.people) {
    const poses = unpackPoses(new Uint8Array(bin, p.mats), p.frames, p.bones * 12), hand = measure(p, bin).hand, [s, n] = p.clips.pick, at = (f: number) => { const a = Math.min(n - 1, Math.floor(f)), b = Math.min(n - 1, a + 1); return blend(poses, p.bones, HAND, [s + a, s + b, f - a], [0, 0, 0], 0); };
    let old: number[] | null = null, down = 0;
    for (let f = 0; f <= n - 1; f += 0.25) { const q = bagAt(at(f), hand, at, f); expect(q[1], `${p.name} ${f}`).toBeGreaterThanOrEqual(0); if (q[1] < 0.01) down++; if (old) expect(Math.hypot(q[0] - old[0], q[1] - old[1], q[2] - old[2]), `${p.name} ${f}`).toBeLessThan(0.09); old = q; }
    expect(down, p.name).toBeGreaterThan(40); const w = blend(poses, p.bones, HAND, [p.clips.walk[0], p.clips.walk[0], 0], [0, 0, 0], 0), q = bagAt(w, hand, null, 0); expect(q[1], p.name).toBeGreaterThan(p.height < 1.5 ? 0.1 : 0.3); expect(q[1] + BAG).toBeLessThan(1.1);
  }
});
