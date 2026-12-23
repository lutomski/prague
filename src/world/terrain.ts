import type { TerrainData } from '../data/types.ts';

/** Rzeźba terenu; y = 0 to lustro Wełtawy. Podział komórki na trójkąty jest taki sam jak w siatce. */
export class Terrain {
  readonly data: TerrainData;
  constructor(data: TerrainData) { this.data = data; }

  at(i: number, j: number): number {
    const d = this.data;
    return d.h[Math.min(d.nz - 1, Math.max(0, j)) * d.nx + Math.min(d.nx - 1, Math.max(0, i))] / 10;
  }

  heightAt(x: number, z: number): number {
    const d = this.data;
    const fx = Math.min(d.nx - 1, Math.max(0, (x - d.x0) / d.cell)), fz = Math.min(d.nz - 1, Math.max(0, (z - d.z0) / d.cell));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const a = this.at(i, j), b = this.at(i + 1, j), c = this.at(i, j + 1), e = this.at(i + 1, j + 1);
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : e + (c - e) * (1 - u) + (b - e) * (1 - v);
  }

  /** Najniższy punkt terenu pod obrysem: na nim stoi budynek. */
  baseUnder(ring: [number, number][]): number {
    let m = Infinity;
    for (const [x, z] of ring) m = Math.min(m, this.heightAt(x, z));
    return m;
  }
}
