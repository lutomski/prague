import type { Clip, Person, Pose } from '../life/crowd.ts';
import { BELT, CAR, CARS, DOORS, DWELL, HALL, PERIOD, SLOPE, STAIR, STATIONS, TRACK, trains } from './line.ts';
import type { Station, Train } from './line.ts';

/**
 * Podróżni metra. Każdy ma całą drogę wyliczoną z rozkładu: schodzi z hali, czeka, wsiada i odjeżdża albo wysiada i jedzie na górę.
 * Miejsce zależy tylko od czasu, więc nikt nie pojawia się ani nie znika na oczach gościa.
 */
export interface Passenger extends Pose { key: string; /** położenie pociągu, którym jedzie, albo nic */ train: number | null }
const STREET = 5.4, BOARD = 6, ALIGHT = 5, WALK = 1.25;
export const SEATS = [-4.8, 0, 4.8].flatMap((c) => [-0.88, 0.88].flatMap((o) => [-0.9, 0.9].map((w) => ({ u: c + o, w, yaw: o < 0 ? Math.PI / 2 : -Math.PI / 2 }))));
function hash(...n: number[]): () => number { let h = 2166136261; for (const v of n) { h ^= v + 1013; h = Math.imul(h, 16777619); h ^= h >>> 13; } return () => { h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9; h ^= h >>> 14; return (h >>> 0) / 4294967296; }; }
interface Way { t: number; x: number; z: number; /** ruch na odcinku zaczynającym się tutaj */ clip: Clip }
/** Przystanek pociągu: chwila przyjazdu na tę stację. */
const arrival = (s: Station, dir: 1 | -1, n: number): number => { const zero = n * PERIOD - (dir > 0 ? 41 : 0), first = (dir < 0) === (s === STATIONS[0]); return zero + APPROACH + (first ? 0 : HOP); };
// Czasy odczytane z rozkładu, żeby nie powtarzać wzorów ruchu.
const [APPROACH, HOP] = (() => { const at = (s: Station) => { for (let a = 0; a < 200; a += 0.01) if (trains(a).some((q) => q.dir < 0 && q.id === '-1/0' && q.at === s)) return a; return 0; }, a = at(STATIONS[0]); return [a, at(STATIONS[1]) - a]; })();

const cache = new Map<string, { ways: Way[]; who: number; shade: number; scale: number; u: number; w: number; board: boolean }>();
function plan(s: Station, dir: 1 | -1, n: number, k: number, people: Person[]) {
  const key = `${s.name}/${dir}/${n}/${k}`, had = cache.get(key); if (had) return had; if (cache.size > 900) cache.clear();
  const r = hash(STATIONS.indexOf(s), dir, n, k), board = k < BOARD, adults = people.map((_, i) => i).filter((i) => !/Child/.test(people[i].name)), who = adults[Math.floor(r() * adults.length)], v = WALK * (0.9 + r() * 0.2), t0 = arrival(s, dir, n), half = s.nave[1] - s.x - 1;
  // Każdy ma własne drzwi, więc w wejściu nikt się nie zderza.
  const all = Array.from({ length: CARS }, (_, c) => DOORS.map((o) => (c - (CARS - 1) / 2) * CAR + o)).flat().filter((u) => Math.abs(u) < 34), u = all[(k * 5 + Math.floor(r() * 3) + n * 7 + 700) % all.length], door = s.x + u, gap = s.gaps.reduce((a, b) => (Math.abs(b - door) < Math.abs(a - door) ? b : a)), lane = s.lanes.find((l) => l.dir === (board ? -1 : 1) && (!board || l.z === (r() < 0.5 ? s.lanes[0].z : l.z)))!, side = board ? -0.9 : 0.9, z = (d: number) => d * dir, spot = (r() - 0.5) * 1.1, inside = { u: u + (r() - 0.5) * 1.2, w: (r() - 0.5) * 0.8 }, brisk = r() < 0.3;
  const path: [number, number][] = [[s.top + s.out * 12.4, side], [s.top + s.out * 1.2, lane.z], [s.top, lane.z], [s.foot, lane.z], [s.foot - s.out * 1.6, side], [Math.max(s.x - half, Math.min(s.x + half, gap)), side], [gap + (board ? -0.5 : 0.5), z(2.5)], [gap + (board ? -0.5 : 0.5), z(5.9)], [door + spot, z(7.35)], [door, z(8.2)], [door, z(9.1)]];
  const stand: Clip = (['idle', 'look', 'phone'] as const)[Math.floor(r() * 3)], ways: Way[] = [], seg = (a: number, b: number) => { const L = Math.hypot(path[b][0] - path[a][0], path[b][1] - path[a][1]), belt = Math.min(a, b) === 2; return L / (belt ? BELT * Math.cos(Math.PI / 6) + (brisk ? 0.75 : 0) : v); }, clip = (a: number, b: number): Clip => (Math.min(a, b) === 2 && !brisk ? 'idle' : 'walk');
  if (board) {
    const go = t0 + 2.8 + r() * 5; let T = 0; for (let i = 0; i < 8; i++) T += seg(i, i + 1); let t = t0 - 2 - r() * 50 - T;
    ways.push({ t: t - STREET / v, x: path[0][0] + s.out * STREET, z: side, clip: 'walk' });
    for (let i = 0; i < 8; i++) { ways.push({ t, x: path[i][0], z: path[i][1], clip: clip(i, i + 1) }); t += seg(i, i + 1); }
    ways.push({ t, x: path[8][0], z: path[8][1], clip: stand }); t = go; ways.push({ t, x: path[8][0], z: path[8][1], clip: 'walk' }); t += seg(8, 10); ways.push({ t, x: path[10][0], z: path[10][1], clip: 'walk' }); t += 1.4; ways.push({ t, x: s.x + inside.u, z: z(TRACK) + inside.w, clip: stand });
  } else {
    let t = t0 + 2.8 + r() * 2.5; ways.push({ t: t - 1.3, x: s.x + inside.u, z: z(TRACK) + inside.w, clip: 'walk' });
    for (let i = 10; i > 0; i--) { if (i === 9) continue; const to = i === 10 ? 8 : i - 1; ways.push({ t, x: path[i][0], z: path[i][1], clip: clip(i, to) }); t += seg(i, to); }
    ways.push({ t, x: path[0][0], z: path[0][1], clip: 'walk' }, { t: t + STREET / v, x: path[0][0] + s.out * STREET, z: side, clip: 'walk' });
  }
  const made = { ways, who, shade: r(), scale: 0.95 + r() * 0.08, ...inside, board }; cache.set(key, made); return made;
}
function along(w: Way[], t: number): { x: number; z: number; i: number; d: number } {
  let i = 0; while (i + 2 < w.length && w[i + 1].t <= t) i++; const a = w[i], b = w[i + 1] ?? a, k = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 1; let d = 0; for (let j = 0; j < i; j++) if (w[j].clip === 'walk') d += Math.hypot(w[j + 1].x - w[j].x, w[j + 1].z - w[j].z);
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, i, d: d + (a.clip === 'walk' ? Math.hypot(b.x - a.x, b.z - a.z) * k : 0) };
}
const level = (s: Station, x: number, z: number) => (Math.abs(z) > 4.95) ? 0 : Math.max(0, Math.min(s.depth, (x - s.foot) * s.out * SLOPE)) + Math.max(0, (x - s.top) * s.out - HALL) * STAIR;

export function passengers(t: number, people: Person[], eye: { x: number; z: number } | null): Passenger[] {
  const out: Passenger[] = [], far = (x: number) => eye !== null && Math.abs(x - eye.x) > 75, now = trains(t), fps = (who: number, c: Clip) => people[who].clips[c]?.[3] ?? 3;
  for (const q of now) for (let c = 0; c < CARS; c++) {
    const X = q.x + (c - (CARS - 1) / 2) * CAR; if (far(X)) continue;
    SEATS.forEach((s, i) => { const r = hash(q.dir, +q.id.split('/')[1], c, i, 77); if (r() > 0.4) return; const who = Math.floor(r() * people.length); out.push({ key: `${q.id}/${c}/${i}`, train: q.x, who, x: X + s.u, y: 0, z: q.dir * TRACK + s.w, yaw: s.yaw, clip: 'sit', frame: r() * 30 + t * 2, scale: 0.94 + r() * 0.06, shade: r() }); });
  }
  for (const s of STATIONS) { if (eye && Math.abs(s.x - eye.x) > 210) continue; for (const dir of [1, -1] as const) for (let n = Math.floor(t / PERIOD) - 4; n < t / PERIOD + 4; n++) for (let k = 0; k < BOARD + ALIGHT; k++) {
    const t0 = arrival(s, dir, n); if (t < t0 - 220 || t > t0 + 260) continue; const p = plan(s, dir, n, k, people), w = p.ways, begin = w[0].t, end = w[w.length - 1].t; let ride: Train | undefined;
    if (p.board ? t < begin : t > end) continue; if (p.board ? t > t0 + DWELL - 0.5 : t < t0 + 0.05) { ride = now.find((q) => q.id === `${dir}/${n}`); if (!ride) continue; }
    const base = { key: `${s.name}/${dir}/${n}/${k}`, who: p.who, scale: p.scale, shade: p.shade };
    // W wagonie: przed wyjściem albo po wejściu stoi przy drzwiach i jedzie razem z pociągiem.
    if (ride || (p.board ? t >= end : t < begin)) { const q = ride ?? now.find((o) => o.id === `${dir}/${n}`); if (!q) continue; const x = q.x + p.u; if (!far(x)) out.push({ ...base, train: q.x, x, y: 0, z: dir * TRACK + p.w, yaw: Math.PI * (p.shade - 0.5) + (dir > 0 ? Math.PI : 0), clip: 'idle', frame: t * 3 + p.shade * 30 }); continue; }
    const a = along(w, t); if (far(a.x)) continue; const e = along(w, t + 0.35), b = along(w, Math.max(begin, t - 0.35)), way = w[a.i], onTrain = Math.abs(a.z) > 8.2, moving = Math.hypot(e.x - b.x, e.z - b.z) > 0.12, before = w[a.i - 1], since = t - way.t, frame = (c: Clip, at: number, d: number) => (c === 'walk' ? (d / people[p.who].clips.walk[2]) * 30 : at * fps(p.who, c) + p.shade * 30);
    // Czekający patrzy na tor, idący przed siebie.
    const yaw = moving ? Math.atan2(e.x - b.x, e.z - b.z) : dir > 0 ? 0 : Math.PI;
    out.push({ ...base, train: onTrain ? s.x : null, x: a.x, y: level(s, a.x, a.z), z: a.z, yaw, clip: way.clip, frame: frame(way.clip, t, a.d), ...(before && before.clip !== way.clip && since < 0.4 ? { from: { clip: before.clip, frame: frame(before.clip, t, a.d) }, fade: 1 - since / 0.4 } : {}) });
  } }
  return out;
}
