import type { CityData } from '../data/types.ts';
import { unpack } from '../data/geo.ts';

/** Okrągła mapka obracająca się z kierunkiem patrzenia. */
export class Minimap {
  readonly map = document.createElement('canvas'); private readonly g: CanvasRenderingContext2D; private readonly size: number;
  readonly box = { x: -1150, z: -820, w: 2230, h: 1300 }; private readonly x0 = -1150; private readonly z0 = -820; private readonly k = 2;
  constructor(canvas: HTMLCanvasElement, city: CityData) {
    const dpr = Math.min(2, devicePixelRatio), m = this.map; this.size = canvas.clientWidth || 168; canvas.width = canvas.height = this.size * dpr; this.g = canvas.getContext('2d')!; this.g.scale(dpr, dpr);
    m.width = 2230 * this.k; m.height = 1300 * this.k; const g = m.getContext('2d')!; g.scale(this.k, this.k); g.translate(-this.x0, -this.z0);
    g.fillStyle = '#e9dfc8'; g.fillRect(this.x0, this.z0, 2230, 1300);
    const fill = (rings: number[][], c: string) => { g.beginPath(); for (const r of rings) { unpack(r).forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); } g.fillStyle = c; g.fill('evenodd'); };
    for (const a of city.greens) fill([a.o, ...(a.h ?? [])], '#b9c79a');
    for (const a of city.water) fill([a.o, ...(a.h ?? [])], '#7fa3b5');
    for (const b of city.bridges) fill([b.o], '#f6efdd');
    for (const r of city.roads) { g.beginPath(); unpack(r.p).forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.lineWidth = Math.max(2, r.w * 0.8); g.strokeStyle = r.k === 'ped' ? '#fffaf0' : '#f6efdd'; g.stroke(); }
    for (const b of city.buildings) if (b.b < 3) fill([b.o, ...(b.h ?? [])], b.k === 'church' || b.k === 'tower' ? '#a4552f' : '#c9a98a');
  }
  draw(x: number, z: number, yaw: number, bikes: { x: number; z: number }[]) {
    const g = this.g, s = this.size, c = s / 2, zoom = s / 230;
    g.save(); g.clearRect(0, 0, s, s); g.beginPath(); g.arc(c, c, c - 1, 0, 6.3); g.clip(); g.fillStyle = '#e9dfc8'; g.fillRect(0, 0, s, s);
    g.translate(c, c); g.rotate(yaw); g.scale(zoom, zoom); g.translate(-x, -z); g.drawImage(this.map, this.x0, this.z0, 2230, 1300);
    for (const b of bikes) if (Math.hypot(b.x - x, b.z - z) < 125) { g.beginPath(); g.arc(b.x, b.z, 3, 0, 6.3); g.fillStyle = '#1f5f56'; g.fill(); }
    g.restore();
    g.beginPath(); g.moveTo(c, c - 8); g.lineTo(c + 5.5, c + 6); g.lineTo(c, c + 3); g.lineTo(c - 5.5, c + 6); g.closePath(); g.fillStyle = '#a81e1c'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); g.fill();
    const nx = c + Math.sin(yaw) * (c - 11), nz = c - Math.cos(yaw) * (c - 11); g.fillStyle = '#1d2a3c'; g.font = '600 11px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, nz);
  }
}
