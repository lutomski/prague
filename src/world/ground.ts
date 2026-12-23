import * as THREE from 'three';
import pc from 'polygon-clipping';
import type { CityData } from '../data/types.ts';
import { zebra } from './zebra.ts';
import { unpack } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import type { Terrain } from './terrain.ts';
import type { Materials } from './materials.ts';
import { patchGround } from './materials.ts';
import type { TextureSet } from './textures.ts';
import { MeshBuilder, Tiles } from './builder.ts';
import { earcut } from './roofs.ts';

/** Obszar dokładny w komórkach siatki terenu; wielokrotności 4, żeby stykał się z rzadką siatką tła. */
const CORE = { i0: 152, i1: 408, j0: 100, j1: 248 };

export function createGround(city: CityData, terrain: Terrain, mat: Materials, tex: TextureSet): THREE.Group {
  const g = new THREE.Group(), d = terrain.data;
  const X = (i: number) => d.x0 + i * d.cell, Z = (j: number) => d.z0 + j * d.cell;
  const river = city.water.map((w) => ({ outer: unpack(w.o), holes: (w.h ?? []).map(unpack) }));
  const rings = river.flatMap((r) => [r.outer, ...r.holes]);
  patchGround(mat.ground, tex, {
    splat: splat(city, X(CORE.i0), Z(CORE.j0), X(CORE.i1), Z(CORE.j1)), far: farSplat(city, d.x0, d.z0, X(d.nx - 1), Z(d.nz - 1)),
    core: new THREE.Vector4(X(CORE.i0), Z(CORE.j0), X(CORE.i1) - X(CORE.i0), Z(CORE.j1) - Z(CORE.j0)), whole: new THREE.Vector4(d.x0, d.z0, X(d.nx - 1) - d.x0, Z(d.nz - 1) - d.z0),
  });

  const patch = (i0: number, i1: number, j0: number, j1: number, step: number, dy: number, skip?: (i: number, j: number) => boolean) => {
    const size = d.cell * step, nx = Math.floor((i1 - i0) / step), nz = Math.floor((j1 - j0) / step), ox = X(i0), oz = Z(j0);
    const state = new Uint8Array(nx * nz);
    // Komórki przecięte brzegiem rzeki.
    for (const r of rings) r.forEach((p, k) => {
      const q = r[(k + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(L / (size * 0.1)) || 1;
      for (let s = 0; s <= n; s++) {
        const x = (p[0] + ((q[0] - p[0]) * s) / n - ox) / size, z = (p[1] + ((q[1] - p[1]) * s) / n - oz) / size;
        for (const [a, b] of [[0, 0], [0.06, 0], [-0.06, 0], [0, 0.06], [0, -0.06]]) { const i = Math.floor(x + a), j = Math.floor(z + b); if (i >= 0 && j >= 0 && i < nx && j < nz) state[j * nx + i] = 2; }
      }
    });
    for (let j = 0; j < nz; j++) {
      const z = oz + (j + 0.5) * size, xs: number[] = [];
      for (const r of rings) r.forEach((p, k) => { const q = r[(k + 1) % r.length]; if (p[1] > z !== q[1] > z) xs.push(p[0] + ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1])); });
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] - ox) / size - 0.5)); i < nx && ox + (i + 0.5) * size < xs[k + 1]; i++) if (state[j * nx + i] === 0) state[j * nx + i] = 1;
    }
    const local = new Map<string, pc.MultiPolygon>();
    const riverAt = (x: number, z: number) => {
      const S = size * 8, a = Math.floor(x / S), b = Math.floor(z / S), k = `${a},${b}`;
      let v = local.get(k);
      if (!v) {
        const m = 1, bx: pc.Polygon = [[[a * S - m, b * S - m], [(a + 1) * S + m, b * S - m], [(a + 1) * S + m, (b + 1) * S + m], [a * S - m, (b + 1) * S + m]]];
        v = pc.intersection(bx, river.map((r) => [r.outer, ...r.holes] as pc.Polygon)); local.set(k, v);
      }
      return v;
    };
    const H = (x: number, z: number) => (step === 1 ? terrain.heightAt(x, z) : bil(x, z)) + dy;
    const bil = (x: number, z: number) => { const fx = (x - ox) / size, fz = (z - oz) / size, i = Math.floor(fx + 1e-9), j = Math.floor(fz + 1e-9), u = fx - i, v = fz - j, q = (a: number, b: number) => terrain.at(i0 + (i + a) * step, j0 + (j + b) * step); return u + v <= 1 ? q(0, 0) + (q(1, 0) - q(0, 0)) * u + (q(0, 1) - q(0, 0)) * v : q(1, 1) + (q(0, 1) - q(1, 1)) * (1 - u) + (q(1, 0) - q(1, 1)) * (1 - v); };
    const chunks = new Tiles<{ pos: number[] }>(size * 32, () => ({ pos: [] }));
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const s = state[j * nx + i];
      if (s === 1 || skip?.(i0 + i * step, j0 + j * step)) continue;
      const x0 = ox + i * size, z0 = oz + j * size, x1 = x0 + size, z1 = z0 + size, C = chunks.at(x0 + 0.1, z0 + 0.1);
      const tris: P2[][] = [[[x0, z0], [x0, z1], [x1, z0]], [[x1, z0], [x0, z1], [x1, z1]]];
      for (const t of tris) {
        if (s === 0) { for (const p of t) C.pos.push(p[0], H(p[0], p[1]), p[1]); continue; }
        const water = riverAt((x0 + x1) / 2, (z0 + z1) / 2);
        const left = water.length ? pc.difference([t], water) : [[t]];
        for (const poly of left) {
          const outer = poly[0].slice(0, -1) as P2[], holes = poly.slice(1).map((h) => h.slice(0, -1) as P2[]), all = [...outer, ...holes.flat()];
          for (const [a, b, c] of earcut(outer, holes)) {
            const [p, q, r] = [all[a], all[b], all[c]], up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]);
            for (const v of up > 0 ? [p, q, r] : [p, r, q]) C.pos.push(v[0], H(v[0], v[1]), v[1]);
          }
        }
      }
    }
    for (const c of chunks.map.values()) {
      const geo = new THREE.BufferGeometry(), nor = new Float32Array(c.pos.length), e = size * 0.75;
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c.pos), 3));
      for (let k = 0; k < c.pos.length; k += 3) {
        const x = c.pos[k], z = c.pos[k + 2], a = terrain.heightAt(x - e, z) - terrain.heightAt(x + e, z), b = terrain.heightAt(x, z - e) - terrain.heightAt(x, z + e), L = Math.hypot(a, 2 * e, b);
        nor[k] = a / L; nor[k + 1] = (2 * e) / L; nor[k + 2] = b / L;
      }
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      const m = new THREE.Mesh(geo, mat.ground);
      m.receiveShadow = true; m.castShadow = step === 1;
      g.add(m);
    }
  };
  patch(CORE.i0, CORE.i1, CORE.j0, CORE.j1, 1, 0);
  patch(0, d.nx - 1, 0, d.nz - 1, 4, -0.15, (i, j) => i >= CORE.i0 && i < CORE.i1 && j >= CORE.j0 && j < CORE.j1);

  // Kamienne nabrzeża wokół rzeki i wysp.
  const tiles = new Tiles(200, () => new MeshBuilder()), c1 = new THREE.Color('#a39a88'), c2 = new THREE.Color('#bdb4a2');
  for (const r of river) for (const [ring, hole] of [[r.outer, false], ...r.holes.map((h): [P2[], boolean] => [h, true])] as [P2[], boolean][]) ring.forEach((p, k) => {
    const q = ring[(k + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (Math.max(Math.abs(p[0]), Math.abs(q[0])) > 2290 || Math.abs(p[1]) > 1550) return;
    const n = Math.max(1, Math.round(L / 8)), s = hole ? 1 : -1, nx = (s * (q[1] - p[1])) / L, nz = (-s * (q[0] - p[0])) / L;
    for (let i = 0; i < n; i++) {
      const f = (t: number): P2 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      const [a, b] = s > 0 ? [f((i + 1) / n), f(i / n)] : [f(i / n), f((i + 1) / n)], ha = terrain.heightAt(...a), hb = terrain.heightAt(...b), M = tiles.at(a[0], a[1]), l = L / n;
      M.quad([a[0], -3, a[1]], [b[0], -3, b[1]], [b[0], hb, b[1]], [a[0], ha, a[1]], c1, [0, 0, l, 0, l, hb + 3, 0, ha + 3], undefined, [nx, 0, nz]);
      // Opaska z ciosów na krawędzi.
      const w = 0.45, h = 0.28, O = (v: P2, k2: number, y: number) => [v[0] + nx * k2, y, v[1] + nz * k2];
      M.quad(O(a, 0.06, ha - 0.1), O(b, 0.06, hb - 0.1), O(b, 0.06, hb + h), O(a, 0.06, ha + h), c2, [0, 0, l, 0, l, 0.4, 0, 0.4]);
      M.quad(O(a, 0.06, ha + h), O(b, 0.06, hb + h), O(b, -w, hb + h), O(a, -w, ha + h), c2, [0, 0, l, 0, l, w, 0, w]);
      M.quad(O(b, -w, hb - 0.1), O(a, -w, ha - 0.1), O(a, -w, ha + h), O(b, -w, hb + h), c2, [0, 0, l, 0, l, 0.4, 0, 0.4]);
    }
  });
  for (const t of tiles.map.values()) g.add(t.mesh(mat.stone));
  g.add(tramRails(city, terrain), zebra(city, terrain), gardenWalls(city, terrain, mat));
  return g;
}

function tex2d(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
type Shape = { o: number[]; h?: number[][] };
function painter(w: number, h: number, x0: number, z0: number, x1: number, z1: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { alpha: false })!;
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.setTransform(w / (x1 - x0), 0, 0, h / (z1 - z0), (-x0 * w) / (x1 - x0), (-z0 * h) / (z1 - z0));
  g.lineJoin = 'round'; g.lineCap = 'round';
  const path = (p: number[]) => { for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i] / 10, p[i + 1] / 10) : g.moveTo(p[i] / 10, p[i + 1] / 10); };
  return {
    c, area(a: Shape, col: string) { g.fillStyle = col; g.beginPath(); path(a.o); g.closePath(); for (const h2 of a.h ?? []) { path(h2); g.closePath(); } g.fill('evenodd'); },
    line(p: number[], width: number, col: string) { g.strokeStyle = col; g.lineWidth = width; g.beginPath(); path(p); g.stroke(); },
  };
}
function splat(city: CityData, x0: number, z0: number, x1: number, z1: number): THREE.Texture {
  const p = painter(4096, Math.round((4096 * (z1 - z0)) / (x1 - x0)), x0, z0, x1, z1);
  for (const a of city.greens) if (a.k !== 'wood') p.area(a, '#0f0');
  for (const a of city.greens) if (a.k === 'wood') p.area(a, '#0f0');
  const roads = city.roads.filter((r) => !r.br);
  for (const r of roads) if (r.k === 'road') p.line(r.p, r.w + 5.5, '#00f');
  for (const a of city.plazas) p.area(a, a.k === 'road' ? '#f00' : '#000');
  for (const r of roads) if (r.k !== 'road') p.line(r.p, r.w, '#000');
  for (const r of roads) if (r.k === 'road') p.line(r.p, r.w, '#f00');
  return tex2d(p.c);
}
function farSplat(city: CityData, x0: number, z0: number, x1: number, z1: number): THREE.Texture {
  const p = painter(2048, Math.round((2048 * (z1 - z0)) / (x1 - x0)), x0, z0, x1, z1);
  for (const a of city.greens) p.area(a, '#0f0');
  for (const b of city.buildings) if (b.b < 2) p.area(b, '#00f');
  return tex2d(p.c);
}

function tramRails(city: CityData, terrain: Terrain): THREE.Mesh {
  const m = new MeshBuilder(), c = new THREE.Color('#6d6a66');
  for (const t of city.trams) {
    const l = unpack(t);
    for (let i = 0; i + 1 < l.length; i++) {
      const [a, b] = [l[i], l[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 3), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
      for (let s = 0; s < n; s++) for (const off of [-0.72, 0.72]) {
        const P = (t2: number, o: number) => { const x = a[0] + (b[0] - a[0]) * t2 + nx * (off + o), z = a[1] + (b[1] - a[1]) * t2 + nz * (off + o); return [x, terrain.heightAt(x, z) + 0.025, z]; };
        m.quad(P(s / n, 0.045), P((s + 1) / n, 0.045), P((s + 1) / n, -0.045), P(s / n, -0.045), c, undefined, undefined, [0, 1, 0]);
      }
    }
  }
  const mesh = m.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false);
  return mesh;
}

function gardenWalls(city: CityData, terrain: Terrain, mat: Materials): THREE.Group {
  const g = new THREE.Group(), tiles = new Tiles(250, () => new MeshBuilder()), c = new THREE.Color('#c9bda3');
  for (const w of city.walls) {
    const l = unpack(w.p);
    for (let i = 0; i + 1 < l.length; i++) {
      const a = l[i], b = l[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 8));
      for (let s = 0; s < n; s++) {
        const x = a[0] + ((b[0] - a[0]) * (s + 0.5)) / n, z = a[1] + ((b[1] - a[1]) * (s + 0.5)) / n, y = terrain.heightAt(x, z);
        if (L > 0.1) tiles.at(x, z).box(x, y - 1.5, z, L / n + 0.05, w.h + 1.5, 0.45, Math.atan2(b[1] - a[1], b[0] - a[0]), c);
      }
    }
  }
  for (const t of tiles.map.values()) if (!t.empty) g.add(t.mesh(mat.stone));
  return g;
}
