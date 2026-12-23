import * as THREE from 'three';

/** Zbiera trójkąty wielu brył w jedną geometrię. */
export class MeshBuilder {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; info: number[] = [];
  readonly hasInfo: boolean;
  constructor(hasInfo = false) { this.hasInfo = hasInfo; }
  get empty() { return this.pos.length === 0; }

  v(p: ArrayLike<number>, n: ArrayLike<number>, u: number, v: number, c: THREE.Color, info?: ArrayLike<number>) {
    this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.uv.push(u, v); this.col.push(c.r, c.g, c.b);
    if (this.hasInfo) this.info.push(info?.[0] ?? 0, info?.[1] ?? 0, info?.[2] ?? 3, info?.[3] ?? 3);
  }
  /** Czworokąt a-b-c-d przeciwnie do wskazówek zegara, patrząc od strony normalnej. */
  quad(a: number[], b: number[], c: number[], d: number[], col: THREE.Color, uv = [0, 0, 1, 0, 1, 1, 0, 1], info?: number[], n?: number[]) {
    if (!n) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, L = Math.hypot(x, y, z) || 1;
      n = [x / L, y / L, z / L];
    }
    const P = [a, b, c, a, c, d], I = [0, 1, 2, 0, 2, 3];
    P.forEach((p, i) => this.v(p, n!, uv[I[i] * 2], uv[I[i] * 2 + 1], col, info));
  }
  tri(a: number[], b: number[], c: number[], col: THREE.Color, scale = 1) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, L = Math.hypot(x, y, z) || 1, n = [x / L, y / L, z / L];
    for (const p of [a, b, c]) { const [u, v] = planar(p, n); this.v(p, n, u * scale, v * scale, col); }
  }
  /** Prostopadłościan obrócony o kąt wokół Y; środek podstawy w (x, y, z), szerokość wzdłuż kierunku kąta. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, ang: number, col: THREE.Color, scale = 1, bottom = false) {
    const c = Math.cos(ang), s = Math.sin(ang), p = (a: number, b: number, k: number) => [x + a * w / 2 * c - b * d / 2 * s, y + k * h, z + a * w / 2 * s + b * d / 2 * c];
    const f = (a: number[], b: number[], q: number[], e: number[], U: number, V: number) => this.quad(a, b, q, e, col, [0, 0, U * scale, 0, U * scale, V * scale, 0, V * scale]);
    f(p(-1, 1, 0), p(1, 1, 0), p(1, 1, 1), p(-1, 1, 1), w, h); f(p(1, -1, 0), p(-1, -1, 0), p(-1, -1, 1), p(1, -1, 1), w, h);
    f(p(1, 1, 0), p(1, -1, 0), p(1, -1, 1), p(1, 1, 1), d, h); f(p(-1, -1, 0), p(-1, 1, 0), p(-1, 1, 1), p(-1, -1, 1), d, h);
    f(p(-1, 1, 1), p(1, 1, 1), p(1, -1, 1), p(-1, -1, 1), w, d);
    if (bottom) f(p(-1, -1, 0), p(1, -1, 0), p(1, 1, 0), p(-1, 1, 0), w, d);
  }
  /** Bryła obrotowa z profilu [promień, wysokość]; gładkie normalne. */
  lathe(x: number, y: number, z: number, prof: [number, number][], seg: number, col: THREE.Color, sx = 1, sz = 1) {
    const pt = (l: number, i: number) => { const a = (i / seg) * Math.PI * 2; return [x + Math.cos(a) * prof[l][0] * sx, y + prof[l][1], z + Math.sin(a) * prof[l][0] * sz]; };
    const nr = (l: number, i: number) => { const a = (i / seg) * Math.PI * 2, p = prof[Math.max(0, l - 1)], q = prof[Math.min(prof.length - 1, l + 1)], dr = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dr, dy) || 1; return [(Math.cos(a) * dy) / L, -dr / L, (Math.sin(a) * dy) / L]; };
    for (let l = 0; l < prof.length - 1; l++) for (let i = 0; i < seg; i++) {
      for (const [L, I] of [[l, i], [l + 1, i], [l, i + 1], [l + 1, i], [l + 1, i + 1], [l, i + 1]]) this.v(pt(L, I), nr(L, I), I / seg, prof[L][1], col);
    }
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3));
    if (this.hasInfo) g.setAttribute('aInfo', new THREE.BufferAttribute(new Float32Array(this.info), 4));
    g.computeBoundingSphere();
    this.pos = []; this.nor = []; this.uv = []; this.col = []; this.info = [];
    return g;
  }
  mesh(mat: THREE.Material, cast = true): THREE.Mesh {
    const m = new THREE.Mesh(this.build(), mat);
    m.castShadow = cast; m.receiveShadow = true;
    return m;
  }
}
function planar(p: number[], n: number[]): [number, number] {
  return Math.abs(n[1]) > 0.7 ? [p[0], p[2]] : Math.abs(n[0]) > Math.abs(n[2]) ? [p[2], p[1]] : [p[0], p[1]];
}

/** Dzieli świat na kafle, żeby poza kadrem nic nie rysować. */
export class Tiles<T> {
  readonly map = new Map<string, T>();
  readonly size: number; readonly make: () => T;
  constructor(size: number, make: () => T) { this.size = size; this.make = make; }
  at(x: number, z: number): T {
    const k = `${Math.floor(x / this.size)},${Math.floor(z / this.size)}`;
    let t = this.map.get(k);
    if (!t) this.map.set(k, (t = this.make()));
    return t;
  }
}
