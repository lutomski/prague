// Składa części z `scripts/build-saints.py` w małe pliki: nagłówek JSON, potem położenia i trójkąty po 16 bitów.
// Posągi mostu trafiają do saints.bin, pomniki na placach do monuments.bin.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { SAINTS } from '../src/landmarks/bridgeSaints.ts';
import { MONUMENTS } from '../src/landmarks/monuments.ts';

const dir = '.cache/saints';
for (const [out, keys] of [['saints', Object.keys(SAINTS)], ['monuments', MONUMENTS]] as const) {
const head: Record<string, Record<string, number[]>> = {}, body: Buffer[] = []; let at = 0;
for (const key of keys) for (const kind of ['stone', 'base', 'gold', 'far']) {
  const f = `${dir}/${key}.${kind}`; if (!existsSync(`${f}.v`)) throw new Error(`brak ${f}: uruchom scripts/build-saints.py`);
  const raw = (e: string) => { const b = readFileSync(f + e); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, v = new Float32Array(raw('.v')), t = new Uint32Array(raw('.i')); if (!t.length) continue;
  if (v.length / 3 > 65535) throw new Error(`${f}: za dużo wierzchołków`);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; v.forEach((q, i) => { lo[i % 3] = Math.min(lo[i % 3], q); hi[i % 3] = Math.max(hi[i % 3], q); });
  const k = lo.map((q, i) => (hi[i] - q) / 65535 || 1e-6), p = Uint16Array.from(v, (q, i) => Math.round((q - lo[i % 3]) / k[i % 3])), idx = Uint16Array.from(t);
  (head[key] ??= {})[kind] = [at, p.length, idx.length, ...lo, ...k]; body.push(Buffer.from(p.buffer), Buffer.from(idx.buffer)); at += (p.length + idx.length) * 2;
}
const j = Buffer.from(JSON.stringify(head)), pad = Buffer.alloc(4 + Math.ceil(j.length / 4) * 4, 32); pad.writeUInt32LE(pad.length - 4); j.copy(pad, 4);
writeFileSync(`public/props/${out}.bin`, Buffer.concat([pad, ...body])); console.log('ZAPISANE', out, pad.length + at);
}
