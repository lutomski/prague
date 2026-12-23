import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { CityData } from '../data/types.ts';
import { rng, unpack } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import type { CollisionWorld } from '../physics/collision.ts';
import { merge, part, tube } from '../world/parts.ts';

const paint = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.05, clearcoat: 0.7, clearcoatRoughness: 0.15, side: THREE.DoubleSide });
const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
const glass = new THREE.MeshStandardMaterial({ color: '#141a1e', roughness: 0.04, metalness: 0.35 });
const B = (w: number, h: number, d: number, r = 0) => (r ? new RoundedBoxGeometry(w, h, d, 4, r) : new THREE.BoxGeometry(w, h, d));

/** Wagon w stylu Tatry T3: czerwony dół, kremowa góra; przód w +Z. */
function tramCar(): THREE.Group {
  const g = new THREE.Group(), L = 14, red = '#a81e1c', cream = '#ece2c8';
  const l = [part(B(2.5, 1.15, L, 0.32), red, { p: [0, 1.12, 0] }), part(B(2.44, 0.42, L - 0.1, 0.2), cream, { p: [0, 2.86, 0] }), part(B(1.9, 0.24, L - 2, 0.1), '#b9b5a8', { p: [0, 3.12, 0] }), part(B(2.53, 0.07, L - 0.5), cream, { p: [0, 1.62, 0] }), part(B(2.2, 0.35, L - 1.4), '#26272a', { p: [0, 0.45, 0] })];
  for (const z of [-6.35, -4.6, -3, -1.45, 0.1, 1.65, 3.2, 4.75, 6.25]) for (const x of [-1.2, 1.2]) l.push(part(B(0.09, 1.1, 0.16), cream, { p: [x, 2.15, z] }));
  for (const z of [-5.4, 0, 5.4]) for (const y of [0.75, 2.62]) l.push(part(B(0.03, y > 1 ? 0.05 : 0.04, 1.3), '#6d1210', { p: [-1.255, y, z] }));
  for (const z of [-6.99, 6.99]) for (const x of [-0.75, 0.75]) l.push(part(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 16), z > 0 ? '#fff6d8' : '#c22', { p: [x, 1.05, z], r: [Math.PI / 2, 0, 0] }));
  l.push(part(B(1.1, 0.28, 0.05), '#111214', { p: [0, 2.78, 6.98] }), part(B(0.5, 0.18, 0.06), '#f2b63c', { p: [0, 2.78, 6.99] }), tube([[-0.7, 3.25, -1], [0, 4.1, 0.3], [0, 4.1, 0.3], [0.7, 3.25, -1]], 0.025, '#3a3b3e'), tube([[0, 4.1, 0.3], [-0.5, 5.0, -0.7]], 0.02, '#3a3b3e'), tube([[0, 4.1, 0.3], [0.5, 5.0, -0.7]], 0.02, '#3a3b3e'), tube([[-0.9, 5.02, -0.7], [0.9, 5.02, -0.7]], 0.03, '#3a3b3e'));
  for (const z of [-4.2, -2.3, 2.3, 4.2]) for (const x of [-0.72, 0.72]) l.push(part(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 20), '#55565a', { p: [x, 0.34, z], r: [0, 0, Math.PI / 2] }));
  const w = new THREE.Mesh(B(2.38, 1.12, L - 0.16, 0.22), glass); w.position.y = 2.14;
  const b = new THREE.Mesh(merge(l), paint); b.castShadow = w.castShadow = b.receiveShadow = true; g.add(b, w);
  return g;
}

class Track {
  readonly pts: P2[]; readonly len: number; private readonly acc: number[] = [0];
  constructor(pts: P2[]) { this.pts = pts; for (let i = 1; i < pts.length; i++) this.acc.push(this.acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); this.len = this.acc[this.acc.length - 1]; }
  at(s: number): P2 { let a = 0, b = this.pts.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (this.acc[m] <= s) a = m; else b = m; } const k = (s - this.acc[a]) / (this.acc[b] - this.acc[a] || 1), p = this.pts[a], q = this.pts[b]; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; }
}
/** Skleja odcinki torów z mapy w długie przejazdy przez okolicę. */
function tracks(city: CityData): Track[] {
  const segs = city.trams.map(unpack), key = (p: P2) => `${Math.round(p[0])},${Math.round(p[1])}`, at = new Map<string, number[]>();
  segs.forEach((s, i) => { for (const p of [s[0], s[s.length - 1]]) { const k = key(p); (at.get(k) ?? at.set(k, []).get(k)!).push(i); } });
  const out: Track[] = [], used = new Set<number>();
  for (const seed of segs.map((_, i) => i).sort((a, b) => segs[b].length - segs[a].length)) {
    if (used.has(seed)) continue;
    let line = [...segs[seed]]; used.add(seed); const mine = new Set([seed]);
    for (let side = 0; side < 2; side++) {
      for (let k = 0; k < 60; k++) {
        const e = line[line.length - 1], p = line[line.length - 2], ux = e[0] - p[0], uz = e[1] - p[1], U = Math.hypot(ux, uz) || 1; let best = 0.8, pick: P2[] | null = null, id = -1;
        for (const i of at.get(key(e)) ?? []) { if (mine.has(i)) continue; const s = key(segs[i][0]) === key(e) ? segs[i] : [...segs[i]].reverse(), vx = s[1][0] - s[0][0], vz = s[1][1] - s[0][1], c = (ux * vx + uz * vz) / U / (Math.hypot(vx, vz) || 1); if (c > best) { best = c; pick = s; id = i; } }
        if (!pick) break; line.push(...pick.slice(1)); used.add(id); mine.add(id);
      }
      line = line.reverse();
    }
    const t = new Track(line); if (t.len > 350) out.push(t);
  }
  return out;
}

interface Tram { cars: THREE.Group[]; track: Track; s: number; v: number; wait: number; rang: boolean }
export class Trams {
  readonly object = new THREE.Group(); nearest = Infinity; ring: ((d: number) => void) | null = null;
  private readonly trams: Tram[] = []; private readonly world: CollisionWorld;
  constructor(city: CityData, world: CollisionWorld) {
    this.world = world; const list = tracks(city), proto = tramCar(), r = rng(5);
    list.slice(0, 6).forEach((track) => { for (let k = 0; k < (track.len > 1200 ? 2 : 1); k++) { const cars = [proto.clone(), proto.clone()]; this.object.add(...cars); this.trams.push({ cars, track, s: track.len * (0.15 + 0.5 * k + r() * 0.2), v: 6, wait: 0, rang: false }); } });
  }
  update(dt: number, player: { x: number; z: number; y: number }) {
    dt = Math.min(dt, 0.1); this.nearest = Infinity;
    for (const t of this.trams) {
      // Hamuje przed człowiekiem na torach i dzwoni.
      let stop = false; for (const d of [2, 5, 8, 12]) { const p = t.track.at(Math.min(t.track.len, t.s + d)); if (Math.hypot(p[0] - player.x, p[1] - player.z) < 2.3) stop = true; }
      const p0 = t.track.at(t.s), here = Math.hypot(p0[0] - player.x, p0[1] - player.z); this.nearest = Math.min(this.nearest, here);
      if (stop && !t.rang) { t.rang = true; this.ring?.(here); } if (!stop) t.rang = false;
      t.v += Math.max(-4 * dt, Math.min(0.9 * dt, (stop ? 0 : 8) - t.v)); t.s += t.v * dt;
      if (t.s > t.track.len) t.s = 31;
      t.cars.forEach((c, i) => {
        const a = t.track.at(Math.max(0, t.s - i * 14.7 - 3.3)), b = t.track.at(Math.max(0, t.s - i * 14.7 - 10.7)), ya = this.world.groundAt(a[0], a[1], 1e9), yb = this.world.groundAt(b[0], b[1], 1e9), L = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
        c.position.set((a[0] + b[0]) / 2, (ya + yb) / 2, (a[1] + b[1]) / 2); c.rotation.set(-Math.atan2(ya - yb, L), Math.atan2(a[0] - b[0], a[1] - b[1]), 0, 'YXZ');
      });
    }
  }
}

/** Statek wycieczkowy; dziób w +Z. */
function tourBoat(): THREE.Group {
  const s = new THREE.Shape(); s.moveTo(-2.4, -11); s.lineTo(2.4, -11); s.lineTo(2.5, 5); s.quadraticCurveTo(2.2, 9.5, 0, 12.5); s.quadraticCurveTo(-2.2, 9.5, -2.5, 5); s.closePath();
  const slab = (h: number) => new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(Math.PI / 2).scale(1, 1, 1).translate(0, h, 0), g = new THREE.Group();
  const l = [part(slab(1.1), '#f1efe8', { p: [0, 0, 0] }), part(slab(0.32), '#24476b', { p: [0, 0, 0], s: [1.012, 1, 1.006] }), part(slab(0.08), '#8a6a48', { p: [0, 1.1, 0], s: 0.985 }), part(B(4.1, 0.14, 13.5), '#f4f2ec', { p: [0, 3.1, -2] }), part(B(4.0, 0.5, 13.2), '#f1efe8', { p: [0, 1.4, -2] })];
  for (let z = -8.4; z < 5; z += 1.65) for (const x of [-1.96, 1.96]) l.push(part(B(0.1, 1.5, 0.12), '#f4f2ec', { p: [x, 2.35, z] }));
  for (const x of [-1.9, 1.9]) { l.push(tube([[x, 3.95, -8.5], [x, 3.95, 4.4]], 0.025, '#d9dadc')); for (let z = -8.5; z < 4.6; z += 1.6) l.push(tube([[x, 3.1, z], [x, 3.95, z]], 0.018, '#d9dadc')); }
  for (let i = 0; i < 12; i++) l.push(part(B(0.5, 0.42, 0.45, 0.06), i % 2 ? '#2f5f92' : '#dcd6c6', { p: [i % 2 ? -0.9 : 0.9, 3.4, -7.4 + i * 0.95] }));
  l.push(tube([[0, 1.2, -10.7], [0, 3.6, -11.4]], 0.03, '#d9dadc'), part(B(0.02, 0.35, 0.95), '#ffffff', { p: [0, 3.35, -11.85] }), part(B(0.022, 0.35, 0.95), '#d2232a', { p: [0, 3.0, -11.75] }));
  const body = new THREE.Mesh(merge(l), paint), w = new THREE.Mesh(B(3.86, 1.35, 13), glass); w.position.set(0, 2.35, -2); body.castShadow = true; g.add(body, w); return g;
}
/** Rower wodny albo łódka z ławkami. */
function rowBoat(c: string): THREE.Group {
  const s = new THREE.Shape(); s.moveTo(-0.5, -1.9); s.lineTo(0.5, -1.9); s.quadraticCurveTo(0.95, 0, 0, 2.4); s.quadraticCurveTo(-0.95, 0, -0.5, -1.9);
  const hole = s.clone(); void hole; const g = new THREE.Group(), inner = new THREE.ShapeGeometry(s).rotateX(Math.PI / 2).scale(0.9, 1, 0.92), outer = new THREE.ExtrudeGeometry(s, { depth: 0.55, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 0.42, 0);
  const l = [part(outer, c), part(inner, '#a57b4e', { p: [0, 0.435, 0] }), part(B(1.15, 0.05, 0.32), '#8a6238', { p: [0, 0.55, -0.6] }), part(B(1.05, 0.05, 0.32), '#8a6238', { p: [0, 0.55, 0.7] })]; for (const x of [-1, 1]) l.push(tube([[x * 0.6, 0.6, 0], [x * 1.9, 0.12, -0.5]], 0.025, '#c49a63'));
  const m = new THREE.Mesh(merge(l), matte); m.castShadow = true; g.add(m); return g;
}
function swan(): THREE.BufferGeometry {
  const W = '#f7f5ef', l = [part(new THREE.SphereGeometry(0.3, 18, 12), W, { p: [0, 0.14, 0], s: [0.85, 0.68, 1.55] }), tube([[0, 0.2, 0.36], [0, 0.42, 0.52], [0, 0.66, 0.46], [0, 0.8, 0.44], [0, 0.86, 0.54]], 0.05, W, 9, true), part(new THREE.SphereGeometry(0.068, 12, 8), W, { p: [0, 0.86, 0.55], s: [0.9, 0.95, 1.3] }), part(new THREE.ConeGeometry(0.03, 0.14, 8), '#e08a3c', { p: [0, 0.835, 0.67], r: [1.75, 0, 0] }), part(new THREE.SphereGeometry(0.02, 6, 5), '#1a1a1a', { p: [0, 0.872, 0.61] }), part(new THREE.ConeGeometry(0.13, 0.3, 10), W, { p: [0, 0.2, -0.5], r: [-1.2, 0, 0] })];
  for (const x of [-1, 1]) l.push(part(new THREE.SphereGeometry(0.24, 14, 9), '#efece4', { p: [x * 0.13, 0.25, -0.08], r: [0.18, x * -0.08, 0], s: [0.45, 0.6, 1.6] }));
  return merge(l);
}
interface Floater { o: THREE.Object3D; path: P2[]; k: number; v: number; bob: number }
export class River {
  readonly object = new THREE.Group(); private readonly list: Floater[] = []; private t = 0;
  constructor(world: CollisionWorld) {
    const r = rng(8);
    // Środek nurtu: najszerszy przedział wody w kolejnych wierszach.
    const rows: { z: number; a: number; b: number }[] = [];
    for (let z = -560; z <= 400; z += 12) { let best = { z, a: 0, b: 0 }, s: number | null = null; for (let x = -420; x <= 460; x += 3) { const w = world.inRiver(x, z); if (w && s === null) s = x; if ((!w || x >= 458) && s !== null) { if (x - s > best.b - best.a) best = { z, a: s, b: x }; s = null; } } if (best.b - best.a > 45) rows.push(best); }
    const line = (z0: number, z1: number, u: number): P2[] => rows.filter((q) => q.z >= z0 && q.z <= z1).map((q) => [q.a + (q.b - q.a) * u, q.z]);
    const loop = (z0: number, z1: number, a: number, b: number) => { const p = [...line(z0, z1, a), ...line(z0, z1, b).reverse()]; return p.length > 5 ? new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(q[0], 0, q[1])), true, 'centripetal').getSpacedPoints(240).map((q): P2 => [q.x, q.z]) : []; };
    const add = (o: THREE.Object3D, path: P2[], k: number, v: number, bob: number) => { if (path.length) { this.object.add(o); this.list.push({ o, path, k, v, bob }); } };
    // Karola i Mánesa dzieli prosty odcinek bez przeszkód, tam pływają duże statki.
    add(tourBoat(), loop(-245, -30, 0.35, 0.68), 0.1, 1.9, 0.03); add(tourBoat(), loop(-235, -45, 0.42, 0.6), 0.6, 1.6, 0.03); add(tourBoat(), loop(-540, -365, 0.4, 0.62), 0.3, 1.8, 0.03);
    ['#c8463a', '#e8e2d2', '#3b6a8c', '#d9a93c', '#4b7f5b'].forEach((c, i) => add(rowBoat(c), loop(110, 380, 0.2 + i * 0.06, 0.5 + i * 0.07), r(), 0.5 + r() * 0.3, 0.05));
    const sg = swan(), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    for (let i = 0; i < 22; i++) { const q = new THREE.Mesh(sg, m); q.castShadow = true; q.scale.setScalar(1 + r() * 0.2); const n = i < 15, z0 = n ? -190 + r() * 90 : 100 + r() * 60, u = 0.03 + r() * 0.09; add(q, loop(z0, z0 + 40, u, u + 0.03 + r() * 0.03), r(), 0.12 + r() * 0.15, 0.015); }
  }
  update(dt: number) {
    this.t += dt;
    for (const f of this.list) { const n = f.path.length, a = f.path[Math.floor(f.k * n) % n], b = f.path[(Math.floor(f.k * n) + 1) % n], c = f.path[(Math.floor(f.k * n) + 3) % n], u = (f.k * n) % 1, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.1; f.k = (f.k + (f.v * Math.min(dt, 0.1)) / L / n) % 1; f.o.position.set(a[0] + (b[0] - a[0]) * u, Math.sin(this.t * 0.9 + f.k * 90) * f.bob, a[1] + (b[1] - a[1]) * u); const w = Math.atan2(c[0] - a[0], c[1] - a[1]), y = f.o.rotation.y, d = ((w - y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; f.o.rotation.y = y + d * Math.min(1, dt * 1.2); f.o.rotation.z = Math.sin(this.t * 0.7 + f.k * 50) * f.bob * 0.4; }
  }
}

interface Bird { x: number; y: number; z: number; hx: number; hz: number; yaw: number; fly: number; vx: number; vz: number; t: number }
/** Gołębie: dziobią bruk, a spłoszone odlatują i siadają kawałek dalej. */
export class Pigeons {
  readonly object = new THREE.Group(); scared = false; private readonly birds: Bird[] = []; private readonly body: THREE.InstancedMesh; private readonly wing: THREE.InstancedMesh; private readonly r = rng(3); private readonly world: CollisionWorld;
  constructor(world: CollisionWorld, flocks: { at: P2; n: number }[]) {
    this.world = world; const g = '#7d838e', d = '#5a606c';
    const b = merge([part(new THREE.SphereGeometry(0.075, 12, 9), g, { p: [0, 0.13, 0], r: [-0.2, 0, 0], s: [0.85, 0.85, 1.6] }), part(new THREE.SphereGeometry(0.045, 10, 8), '#4a5a5c', { p: [0, 0.2, 0.1], s: [0.9, 1.3, 0.9] }), part(new THREE.SphereGeometry(0.036, 10, 8), d, { p: [0, 0.255, 0.13] }), part(new THREE.ConeGeometry(0.01, 0.04, 6), '#2c2c2c', { p: [0, 0.248, 0.175], r: [1.7, 0, 0] }), part(new THREE.BoxGeometry(0.07, 0.01, 0.14), d, { p: [0, 0.12, -0.17], r: [0.15, 0, 0] }), part(new THREE.CylinderGeometry(0.004, 0.004, 0.08, 4), '#b5524a', { p: [0.025, 0.04, 0.01] }), part(new THREE.CylinderGeometry(0.004, 0.004, 0.08, 4), '#b5524a', { p: [-0.025, 0.04, 0.01] })]);
    const w = merge([part(new THREE.SphereGeometry(0.1, 10, 6), '#969ca6', { p: [0.1, 0, -0.02], s: [1.1, 0.12, 0.75] })]);
    const n = flocks.reduce((s, f) => s + f.n, 0); this.body = new THREE.InstancedMesh(b, matte, n); this.wing = new THREE.InstancedMesh(w, matte, n * 2);
    for (const m of [this.body, this.wing]) { m.frustumCulled = false; m.castShadow = true; this.object.add(m); }
    for (const f of flocks) for (let i = 0; i < f.n; i++) { const a = this.r() * 6.28, q = Math.sqrt(this.r()) * 6, x = f.at[0] + Math.cos(a) * q, z = f.at[1] + Math.sin(a) * q; this.birds.push({ x, z, y: world.groundAt(x, z, 1e9), hx: f.at[0], hz: f.at[1], yaw: a * 3, fly: 0, vx: 0, vz: 0, t: this.r() * 9 }); }
  }
  update(dt: number, p: { x: number; z: number; speed: number }) {
    dt = Math.min(dt, 0.1); this.scared = false; const o = new THREE.Object3D(), w = new THREE.Object3D(), r = this.r; o.rotation.order = 'YXZ';
    this.birds.forEach((b, i) => {
      b.t += dt; const g = this.world.groundAt(b.x, b.z, b.y + 0.5), d = Math.hypot(b.x - p.x, b.z - p.z);
      if (b.fly <= 0 && d < 1.6 + p.speed * 0.9) { b.fly = 2.6 + r() * 2.4; const a = Math.atan2(b.x - p.x, b.z - p.z) + (r() - 0.5); b.vx = Math.sin(a) * (4 + r() * 2); b.vz = Math.cos(a) * (4 + r() * 2); this.scared = true; }
      let pitch = 0, flap = 0;
      if (b.fly > 0) { b.fly -= dt; const back = 0.7 * dt; b.vx += (b.hx - b.x) * back * 0.35; b.vz += (b.hz - b.z) * back * 0.35; const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt; if (this.world.blocked(nx, nz, g)) { b.vx *= -1; b.vz *= -1; } else { b.x = nx; b.z = nz; } const goal = b.fly > 1.1 ? 3.6 + (i % 5) * 0.4 : 0; b.y += (g + goal - b.y) * Math.min(1, dt * 1.9); b.yaw = Math.atan2(b.vx, b.vz); flap = Math.sin(b.t * 34) * 0.95; pitch = -0.25; if (b.fly <= 0 && b.y - g > 0.15) b.fly = 0.05; }
      else { b.y = g; const k = (b.t * 0.45 + i * 0.37) % 1; if (k < 0.3) { const s = 0.22 * dt; b.x += Math.sin(b.yaw) * s; b.z += Math.cos(b.yaw) * s; } else if (k > 0.55) pitch = Math.max(0, Math.sin(b.t * 9)) * 0.75; else if (r() < dt * 1.5) b.yaw = Math.atan2(b.hx - b.x, b.hz - b.z) + (r() - 0.5) * 4; }
      o.position.set(b.x, b.y, b.z); o.rotation.set(pitch, b.yaw, 0); o.updateMatrix(); this.body.setMatrixAt(i, o.matrix);
      for (const s of [0, 1]) { w.position.set(s ? -0.035 : 0.035, 0.16, 0); w.rotation.set(0, b.fly > 0 ? 0 : s ? -1.2 : 1.2, (s ? -1 : 1) * flap); w.scale.set((s ? -1 : 1) * (b.fly > 0 ? 1.35 : 0.8), 1, 1); w.updateMatrix(); this.wing.setMatrixAt(i * 2 + s, w.matrix.premultiply(o.matrix)); }
    });
    this.body.instanceMatrix.needsUpdate = this.wing.instanceMatrix.needsUpdate = true;
  }
}
