import { ShapeUtils, Vector2 } from 'three';
import { cleanRing, unpack } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import type { Building } from '../data/types.ts';

/** Wysunięcie okapu w metrach. */
export const EAVE = 0.45;

export interface RoofPlane { a: P2; b: P2; n: P2; rise: number; depth: number }
export interface RoofMesh {
  pos: number[]; nor: number[]; uv: number[];
  /** Pionowe szczyty z tynku. */
  gpos: number[]; gnor: number[];
  planes: RoofPlane[];
  ridge: [number, number, number][];
}
type V3 = [number, number, number];

function tri(pos: number[], nor: number[], a: V3, b: V3, c: V3, n?: [V3, V3, V3]) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = Math.hypot(nx, ny, nz);
  if (L < 1e-7) return false;
  pos.push(...a, ...b, ...c);
  if (n) nor.push(...n[0], ...n[1], ...n[2]);
  else for (let i = 0; i < 3; i++) nor.push(nx / L, ny / L, nz / L);
  return true;
}

/** Obrys odsunięty na zewnątrz o d, z ograniczonym ostrzem w narożnikach. */
export function offsetRing(r: P2[], d: number): P2[] {
  return r.map((p, i) => {
    const a = r[(i + r.length - 1) % r.length], c = r[(i + 1) % r.length];
    const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1;
    const n1: P2 = [(p[1] - a[1]) / l1, -(p[0] - a[0]) / l1], n2: P2 = [(c[1] - p[1]) / l2, -(c[0] - p[0]) / l2];
    const mx = n1[0] + n2[0], mz = n1[1] + n2[1], k = mx * mx + mz * mz;
    const s = k < 0.3 ? 1 : Math.min(2 / k, 2);
    return k < 0.05 ? [p[0] + n1[0] * d, p[1] + n1[1] * d] : [p[0] + mx * s * d, p[1] + mz * s * d];
  });
}

const PROFILES = {
  // Pary [promień, wysokość] w ułamkach.
  dome: Array.from({ length: 11 }, (_, i): P2 => [Math.cos((i / 10) * Math.PI / 2), Math.sin((i / 10) * Math.PI / 2)]),
  onion: [[1, 0], [1.02, 0.05], [0.94, 0.14], [0.76, 0.24], [0.5, 0.33], [0.3, 0.4], [0.2, 0.46], [0.24, 0.52], [0.3, 0.57], [0.28, 0.63], [0.16, 0.7], [0.07, 0.78], [0.04, 0.88], [0, 1]] as P2[],
};

export function buildRoof(b: Building): RoofMesh {
  const out: RoofMesh = { pos: [], nor: [], uv: [], gpos: [], gnor: [], planes: [], ridge: [] };
  const ring = unpack(b.o), y0 = b.e;
  const pushUV = (o: P2, ux: number, uz: number, slope: number, from: number) => {
    for (let i = from; i < out.pos.length; i += 3) {
      const dx = out.pos[i] - o[0], dz = out.pos[i + 2] - o[1];
      out.uv.push(dx * ux + dz * uz, Math.abs(-dx * uz + dz * ux) * slope);
    }
  };
  if (b.s === 'hip' && b.sk) {
    const { v, f } = b.sk, n = v.length / 3;
    const P = Array.from({ length: n }, (_, i): V3 => [v[i * 3] / 10, v[i * 3 + 2] / 10, v[i * 3 + 1] / 10]);
    const maxT = Math.max(0.1, ...P.map((p) => p[1]));
    const k = b.r / maxT;
    const party = new Set(b.p ?? []);
    const key = (x: number, z: number) => `${Math.round(x * 10)},${Math.round(z * 10)}`;
    const partyEdges = new Set([...party].map((i) => { const c = ring[(i + 1) % ring.length]; return `${key(ring[i][0], ring[i][1])}|${key(c[0], c[1])}`; }));
    // Nad ścianą sąsiada zamiast połaci trójkątnej powstaje pionowy szczyt.
    const gables = new Set<number>(), moved = new Set<number>();
    f.forEach((face, fi) => {
      if (face.length !== 3) return;
      const base = face.filter((i) => P[i][1] === 0), top = face.find((i) => P[i][1] > 0);
      if (base.length !== 2 || top === undefined || moved.has(top)) return;
      const [a, c] = base.map((i) => P[i]);
      const isParty = partyEdges.has(`${key(a[0], a[2])}|${key(c[0], c[2])}`) || partyEdges.has(`${key(c[0], c[2])}|${key(a[0], a[2])}`);
      if (!isParty) return;
      const L2 = (c[0] - a[0]) ** 2 + (c[2] - a[2]) ** 2, p = P[top];
      const t = Math.max(0.1, Math.min(0.9, ((p[0] - a[0]) * (c[0] - a[0]) + (p[2] - a[2]) * (c[2] - a[2])) / L2));
      P[top] = [a[0] + (c[0] - a[0]) * t, p[1], a[2] + (c[2] - a[2]) * t];
      moved.add(top); gables.add(fi);
    });
    // Okap: wierzchołki obrysu wysunięte na zewnątrz i opuszczone zgodnie ze spadkiem.
    const eave = new Map<string, P2>();
    if (b.k !== 'roof') {
      for (const r of [ring, ...(b.h ?? []).map((h) => unpack(h).reverse())]) {
        const o = offsetRing(r, EAVE);
        r.forEach((p, i) => eave.set(key(p[0], p[1]), o[i]));
      }
      for (const i of party) for (const q of [ring[i], ring[(i + 1) % ring.length]]) eave.delete(key(q[0], q[1]));
    }
    const drop = Math.min(0.45, EAVE * k);
    const Q = P.map((p): V3 => {
      if (p[1] > 0) return [p[0], y0 + p[1] * k, p[2]];
      const e = eave.get(key(p[0], p[2]));
      return e ? [e[0], y0 - drop, e[1]] : [p[0], y0, p[2]];
    });
    f.forEach((face, fi) => {
      const q = face.map((i) => Q[i]);
      if (gables.has(fi)) { tri(out.gpos, out.gnor, q[0], q[1], q[2]) || 0; return; }
      const bi = face.findIndex((i, m) => P[i][1] === 0 && P[face[(m + 1) % face.length]][1] === 0);
      const A = q[bi < 0 ? 0 : bi], B = q[((bi < 0 ? 0 : bi) + 1) % q.length];
      const L = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1, ux = (B[0] - A[0]) / L, uz = (B[2] - A[2]) / L;
      const start = out.pos.length;
      triangulateFace(q, ux, uz).forEach(([i, j, m]) => {
        // Kolejność ustalona tak, by normalna patrzyła w górę.
        const [p, r, s] = [q[i], q[j], q[m]];
        const up = (r[2] - p[2]) * (s[0] - p[0]) - (r[0] - p[0]) * (s[2] - p[2]);
        if (Math.abs(up) < 1e-6) return;
        if (up > 0) tri(out.pos, out.nor, p, r, s); else tri(out.pos, out.nor, p, s, r);
      });
      pushUV([A[0], A[2]], ux, uz, Math.hypot(1, k), start);
      if (bi >= 0) {
        const depth = Math.max(...face.map((i) => P[i][1]));
        // Wnętrze obrysu leży po stronie szczytu połaci.
        const far = q.reduce((m, p) => (p[1] > m[1] ? p : m), q[0]);
        const side = Math.sign((far[0] - A[0]) * -uz + (far[2] - A[2]) * ux) || 1;
        out.planes.push({ a: [A[0], A[2]], b: [B[0], B[2]], n: [uz * side, -ux * side], rise: k, depth });
      }
    });
    P.forEach((p, i) => { if (p[1] * k > 1.8) out.ridge.push(Q[i]); });
    return out;
  }
  let cx = 0, cz = 0;
  for (const [x, z] of ring) { cx += x / ring.length; cz += z / ring.length; }
  if (b.s === 'pyramid') {
    const base = offsetRing(ring, b.r > 4 ? 0.2 : 0.1);
    base.forEach((p, i) => {
      const q = base[(i + 1) % base.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, s = out.pos.length;
      if (tri(out.pos, out.nor, [p[0], y0, p[1]], [cx, y0 + b.r, cz], [q[0], y0, q[1]])) pushUV(p, (q[0] - p[0]) / L, (q[1] - p[1]) / L, Math.hypot(b.r, 2) / 2, s);
    });
    return out;
  }
  if (b.s === 'dome' || b.s === 'onion') {
    const prof = PROFILES[b.s], m = ring.length;
    const R = Math.max(...ring.map((p) => Math.hypot(p[0] - cx, p[1] - cz)));
    const at = (l: number, i: number): V3 => [cx + (ring[i % m][0] - cx) * prof[l][0], y0 + prof[l][1] * b.r, cz + (ring[i % m][1] - cz) * prof[l][0]];
    const nr = (l: number, i: number): V3 => {
      const a = prof[Math.max(0, l - 1)], c = prof[Math.min(prof.length - 1, l + 1)], dr = (c[0] - a[0]) * R, dy = (c[1] - a[1]) * b.r;
      const x = ring[i % m][0] - cx, z = ring[i % m][1] - cz, h = Math.hypot(x, z) || 1, L = Math.hypot(dr, dy) || 1;
      return [(x / h) * (dy / L), -dr / L, (z / h) * (dy / L)];
    };
    for (let l = 0; l < prof.length - 1; l++) for (let i = 0; i < m; i++) {
      const s = out.pos.length;
      tri(out.pos, out.nor, at(l, i), at(l + 1, i), at(l, i + 1), [nr(l, i), nr(l + 1, i), nr(l, i + 1)]);
      tri(out.pos, out.nor, at(l + 1, i), at(l + 1, i + 1), at(l, i + 1), [nr(l + 1, i), nr(l + 1, i + 1), nr(l, i + 1)]);
      for (let q = s; q < out.pos.length; q += 3) out.uv.push(i, out.pos[q + 1]);
    }
    return out;
  }
  // Dach płaski i pulpitowy: wielokąt z otworami, wysokość zależna od kierunku spadku.
  const ang = ((b.d ?? 0) * Math.PI) / 180, dir: P2 = [Math.sin(ang), -Math.cos(ang)];
  const proj = ring.map((p) => p[0] * dir[0] + p[1] * dir[1]), lo = Math.min(...proj), hi = Math.max(...proj);
  const y = (p: P2) => (b.s === 'skillion' ? y0 + b.r * (1 - (p[0] * dir[0] + p[1] * dir[1] - lo) / (hi - lo || 1)) : y0);
  const holes = (b.h ?? []).map(unpack), all = [...ring, ...holes.flat()];
  for (const [i, j, k] of earcut(ring, holes)) {
    const [p, q, r] = [all[i], all[j], all[k]], s = out.pos.length;
    const up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]);
    const v = (w: P2): V3 => [w[0], y(w), w[1]];
    if (up > 0) tri(out.pos, out.nor, v(p), v(q), v(r)); else tri(out.pos, out.nor, v(p), v(r), v(q));
    for (let m = s; m < out.pos.length; m += 3) out.uv.push(out.pos[m], out.pos[m + 2]);
  }
  if (b.s === 'skillion' && b.k !== 'roof') ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], a: V3 = [p[0], y0, p[1]], c: V3 = [q[0], y0, q[1]], at: V3 = [p[0], y(p), p[1]], ct: V3 = [q[0], y(q), q[1]];
    tri(out.gpos, out.gnor, a, at, c); tri(out.gpos, out.gnor, at, ct, c);
  });
  return out;
}

export function earcut(ring: P2[], holes: P2[][] = []): number[][] {
  return ShapeUtils.triangulateShape(ring.map((p) => new Vector2(p[0], p[1])), holes.map((h) => h.map((p) => new Vector2(p[0], p[1]))));
}

/** Połać w układzie (wzdłuż okapu, w górę połaci) bywa niewypukła, więc idzie przez earcut. */
function triangulateFace(q: V3[], ux: number, uz: number): number[][] {
  if (q.length === 3) return [[0, 1, 2]];
  const flat = q.map((p): P2 => [p[0] * ux + p[2] * uz, -p[0] * uz + p[2] * ux]);
  return cleanRing(flat) ? earcut(flat) : [];
}
