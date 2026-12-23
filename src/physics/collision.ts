import type { CityData } from '../data/types.ts';
import { pointInRing, unpack } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import type { Terrain } from '../world/terrain.ts';
import type { Deck } from '../world/decks.ts';
import { PASSAGES, doorway, inPassage, passageFloor, sides } from '../world/passages.ts';

const CELL = 8, STEP_UP = 1.3;
/** Granice spaceru: dalej miasto jest tylko tłem. */
export const BOUNDS = { x0: -1050, x1: 955, z0: -740, z1: 405 };
interface Wall { a: P2; b: P2; y0: number; y1: number; bank: boolean }
interface Post { x: number; z: number; r: number; y: number }
interface Block { ring: P2[]; holes: P2[][]; y0: number; y1: number }

export class CollisionWorld {
  private readonly walls = new Map<number, Wall[]>();
  private readonly posts = new Map<number, Post[]>();
  private readonly blocks = new Map<number, Block[]>();
  private readonly river: { outer: P2[]; holes: P2[][] }[] = [];
  private readonly terrain: Terrain;
  readonly decks: Deck[];

  constructor(city: CityData | null, terrain: Terrain, decks: Deck[]) {
    this.terrain = terrain; this.decks = decks;
    if (!city) return;
    for (const b of city.buildings) {
      if (b.b > 2.6 || b.k === 'roof' || b.e < 0.6) continue;
      const ring = unpack(b.o), holes = (b.h ?? []).map(unpack), base = terrain.baseUnder(ring), y0 = base - 6;
      // Niski dom na skarpie sięga dachem poniżej ulicy; bryła musi zasłaniać także najwyższy grunt pod sobą.
      const y1 = Math.max(base + b.e, ...ring.map((p) => terrain.heightAt(...p) + 2));
      for (const r of [ring, ...holes]) r.forEach((p, i) => {
        const q = r[(i + 1) % r.length], d = doorway(b.id, p, q, terrain), at = (u: number): P2 => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; if (!d) { this.addWall(p, q, y0, y1); return; }
        if (d.u0 > 0.01) this.addWall(p, at(d.u0), y0, y1); if (d.u1 < 0.99) this.addWall(at(d.u1), q, y0, y1);
      });
      for (const p of PASSAGES) if (p.building === b.id) for (const [a, c] of sides(p)) this.addWall(a, c, y0, y1);
      const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), block = { ring, holes, y0, y1 };
      for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.max(...xs) / CELL; i++) for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.max(...zs) / CELL; j++) this.put(this.blocks, i, j, block);
    }
    for (const w of city.water) {
      const outer = unpack(w.o), holes = (w.h ?? []).map(unpack);
      this.river.push({ outer, holes });
      for (const r of [outer, ...holes]) r.forEach((p, i) => this.addWall(p, r[(i + 1) % r.length], -99, 99, true));
    }
    for (const w of city.ponds) { const r = unpack(w.o); r.forEach((p, i) => this.addWall(p, r[(i + 1) % r.length], -99, 999, true)); }
    for (const w of city.walls) { const l = unpack(w.p); for (let i = 0; i + 1 < l.length; i++) { const y = Math.max(terrain.heightAt(...l[i]), terrain.heightAt(...l[i + 1])); this.addWall(l[i], l[i + 1], y - 4, y + w.h); } }
    for (const d of decks) d.ring.forEach((p, i) => {
      const q = d.ring[(i + 1) % d.ring.length], m: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], s = d.along(...m), end = Math.min(6, d.length * 0.2);
      if (s < end || s > d.length - end) { const t = d.at(s).d, l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; if (Math.abs(((q[0] - p[0]) * t[0] + (q[1] - p[1]) * t[1]) / l) < 0.8) return; }
      const y = d.height(s); this.addWall(p, q, y - 1.5, y + 2.5);
    });
  }

  private key(i: number, j: number) { return i * 4096 + j; }
  private put<T>(m: Map<number, T[]>, i: number, j: number, v: T) { const k = this.key(i, j); const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); }
  addWall(a: P2, b: P2, y0: number, y1: number, bank = false) {
    const w = { a, b, y0, y1, bank }, pad = 1;
    for (let i = Math.floor((Math.min(a[0], b[0]) - pad) / CELL); i <= (Math.max(a[0], b[0]) + pad) / CELL; i++) for (let j = Math.floor((Math.min(a[1], b[1]) - pad) / CELL); j <= (Math.max(a[1], b[1]) + pad) / CELL; j++) {
      // Długie skośne ściany nie trafiają do komórek, których nie dotykają.
      if (distance((i + 0.5) * CELL, (j + 0.5) * CELL, a, b).d < CELL * 0.71 + pad) this.put(this.walls, i, j, w);
    }
  }
  addPost(x: number, z: number, r: number, y = this.terrain.heightAt(x, z)) {
    const p = { x, z, r, y };
    for (let i = Math.floor((x - 1.5) / CELL); i <= (x + 1.5) / CELL; i++) for (let j = Math.floor((z - 1.5) / CELL); j <= (z + 1.5) / CELL; j++) this.put(this.posts, i, j, p);
  }

  deckAt(x: number, z: number, y: number): Deck | null {
    for (const d of this.decks) if (d.contains(x, z) && y > d.heightAt(x, z) - STEP_UP) return d;
    return null;
  }
  groundAt(x: number, z: number, y: number): number {
    const d = this.deckAt(x, z, y);
    return d ? d.heightAt(x, z) : passageFloor(x, z, this.terrain) ?? this.terrain.heightAt(x, z);
  }
  inRiver(x: number, z: number): boolean { return this.river.some((r) => pointInRing(x, z, r.outer) && !r.holes.some((h) => pointInRing(x, z, h))); }

  /** Czy punkt leży wewnątrz budynku. */
  solid(x: number, z: number, y: number): boolean {
    if (inPassage(x, z, y, this.terrain)) return false;
    for (const b of this.blocks.get(this.key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) if (y > b.y0 && y < b.y1 - 0.4 && pointInRing(x, z, b.ring) && !b.holes.some((h) => pointInRing(x, z, h))) return true;
    return false;
  }
  /** Fragmenty elewacji w pobliżu, przed którymi da się stanąć: punkt ściany, kierunek na zewnątrz i jej długość. */
  fronts(x: number, z: number, reach: number): { x: number; z: number; nx: number; nz: number; len: number; d: number }[] {
    const seen = new Set<Wall>(), out: ReturnType<CollisionWorld['fronts']> = [], c = Math.ceil(reach / CELL), i0 = Math.floor(x / CELL), j0 = Math.floor(z / CELL);
    for (let i = i0 - c; i <= i0 + c; i++) for (let j = j0 - c; j <= j0 + c; j++) for (const w of this.walls.get(this.key(i, j)) ?? []) {
      if (w.bank || seen.has(w)) continue; seen.add(w);
      const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); if (len < 2.2) continue;
      const ux = (w.b[0] - w.a[0]) / len, uz = (w.b[1] - w.a[1]) / len, edge = Math.min(len / 2, 1.9), t = Math.max(edge, Math.min(len - edge, (x - w.a[0]) * ux + (z - w.a[1]) * uz)), px = w.a[0] + ux * t, pz = w.a[1] + uz * t, d = Math.hypot(px - x, pz - z);
      if (d > reach) continue;
      for (const s of [1, -1]) { const nx = -uz * s, nz = ux * s, y = this.terrain.heightAt(px + nx, pz + nz); if (this.solid(px - nx * 0.4, pz - nz * 0.4, y + 2) && !this.blocked(px + nx * 0.5, pz + nz * 0.5, y + 0.5) && !this.blocked(px + nx * 1.3, pz + nz * 1.3, y + 0.5)) out.push({ x: px, z: pz, nx, nz, len, d }); }
    }
    return out;
  }
  /** Czy punkt leży w bryle budynku, w wodzie albo poza obszarem spaceru. */
  blocked(x: number, z: number, y: number): boolean {
    if (x < BOUNDS.x0 || x > BOUNDS.x1 || z < BOUNDS.z0 || z > BOUNDS.z1) return true;
    return this.solid(x, z, y) || !this.deckAt(x, z, y) && this.inRiver(x, z);
  }

  move(from: P2, to: P2, y: number, radius: number): P2 {
    let [x, z] = from;
    const L = Math.hypot(to[0] - x, to[1] - z), n = Math.max(1, Math.ceil(L / (radius * 0.6))), dx = (to[0] - x) / n, dz = (to[1] - z) / n;
    for (let s = 0; s < n; s++) {
      const [px, pz] = this.push(x + dx, z + dz, y, radius);
      if (this.blocked(px, pz, y) && !this.blocked(x, z, y)) break;
      x = px; z = pz; y = this.groundAt(x, z, y);
    }
    return [x, z];
  }

  private push(x: number, z: number, y: number, r: number): P2 {
    for (let k = 0; k < 4; k++) {
      const key = this.key(Math.floor(x / CELL), Math.floor(z / CELL)), deck = this.deckAt(x, z, y);
      let hit = false;
      for (const w of this.walls.get(key) ?? []) {
        if (w.bank ? deck : y < w.y0 || y > w.y1 - 0.4) continue;
        const q = distance(x, z, w.a, w.b);
        if (q.d < r - 1e-4 && q.d > 1e-6) { x = q.x + ((x - q.x) / q.d) * r; z = q.z + ((z - q.z) / q.d) * r; hit = true; }
      }
      for (const p of this.posts.get(key) ?? []) { const d = Math.hypot(x - p.x, z - p.z), m = r + p.r; if (d < m - 1e-4 && d > 1e-6 && Math.abs(y - p.y) < 2.5) { x = p.x + ((x - p.x) / d) * m; z = p.z + ((z - p.z) / d) * m; hit = true; } }
      if (!hit) break;
    }
    return [x, z];
  }

  /** Czy da się przejść prosto z a do b, nie przecinając ściany, barierki ani wody. */
  clearLine(a: P2, b: P2, y: number): boolean {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25)), side = (p: P2, q: P2, s: P2) => (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]);
    let prev = a, before = this.deckAt(a[0], a[1], y);
    for (let i = 1; i <= n; i++) {
      const at: P2 = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n], deck = this.deckAt(at[0], at[1], y);
      y = this.groundAt(at[0], at[1], y);
      if (this.blocked(at[0], at[1], y)) return false;
      // Brzeg rzeki liczy się tylko tam, gdzie nie ma nad nim mostu.
      for (const w of this.walls.get(this.key(Math.floor(at[0] / CELL), Math.floor(at[1] / CELL))) ?? []) {
        if (w.bank ? deck || before : y < w.y0 || y > w.y1 - 0.4) continue;
        if (side(prev, at, w.a) > 0 !== side(prev, at, w.b) > 0 && side(w.a, w.b, prev) > 0 !== side(w.a, w.b, at) > 0) return false;
      }
      prev = at; before = deck;
    }
    return true;
  }

  /** Najbliższe wolne miejsce, szukane po spirali. Z podanym `from` tylko takie, do którego da się stamtąd dojść prosto. */
  freeSpot(x: number, z: number, y: number, r: number, from?: P2): P2 {
    for (let d = 0; d < 60; d += 0.4) for (let i = 0, n = Math.max(1, Math.round(d * 8)); i < n; i++) {
      const a = (i / n) * Math.PI * 2, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, py = this.groundAt(px, pz, y);
      if (Math.abs(py - y) > 1.5 + d * 0.3 || this.blocked(px, pz, y) || this.blocked(px, pz, py)) continue;
      const q = this.push(px, pz, py, r);
      if (Math.hypot(q[0] - px, q[1] - pz) < 0.01 && (!from || this.clearLine(from, [px, pz], y))) return [px, pz];
    }
    return from ?? [x, z];
  }
}

function distance(x: number, z: number, a: P2, b: P2): { d: number; x: number; z: number } {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), px = a[0] + dx * t, pz = a[1] + dz * t;
  return { d: Math.hypot(x - px, z - pz), x: px, z: pz };
}
