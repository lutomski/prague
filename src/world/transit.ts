import * as THREE from 'three';
import type { CityData } from '../data/types.ts';
import { unpack } from '../data/geo.ts';
import type { CollisionWorld } from '../physics/collision.ts';
import type { Path, TramTraffic } from '../life/tramline.ts';
import { merge, part, tube } from './parts.ts';

/** Przystanki z prawdziwymi nazwami i liniami, sieć trakcyjna i wejścia do metra. */
const CELL = 180, SW = 256, SH = 288; // rozmiar pola tablicy w pikselach
interface Sign { x: number; y: number; z: number; yaw: number }
function board(list: { at: Sign; draw: (g: CanvasRenderingContext2D) => void; w: number; h: number; lift: number }[]): THREE.Mesh {
  const cols = 6, rows = Math.ceil(list.length / cols), c = document.createElement('canvas'), g = c.getContext('2d')!, P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = []; c.width = cols * SW; c.height = rows * SH;
  list.forEach((s, i) => {
    const cx = i % cols, cy = Math.floor(i / cols); g.save(); g.translate(cx * SW, cy * SH); g.beginPath(); g.rect(0, 0, SW, SH); g.clip(); s.draw(g); g.restore();
    for (const side of [0, Math.PI]) { const a = s.at.yaw + side, nx = Math.sin(a), nz = Math.cos(a), b = P.length / 3; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(s.at.x + (nz * x * s.w) / 2 + nx * 0.075, s.at.y + s.lift + y * s.h, s.at.z - (nx * x * s.w) / 2 + nz * 0.075); N.push(nx, 0, nz); U.push((cx + (x + 1) / 2) / cols, 1 - (cy + 1 - y) / rows); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  });
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); q.setIndex(I);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.Mesh(q, new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.12, roughness: 0.5 }));
}
function fit(g: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, px: number, weight = 700) { do g.font = `${weight} ${px}px 'Helvetica Neue', Arial, sans-serif`; while (g.measureText(s).width > w && --px > 10); g.fillText(s, x, y); }

export function createTransit(city: CityData, world: CollisionWorld, traffic: TramTraffic, buses: { ref: string; stops: { n: string; s: number }[]; path: Path }[] = []): { object: THREE.Group; update(x: number, z: number): void } {
  const object = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2 }), solid: THREE.BufferGeometry[] = [], signs: Parameters<typeof board>[0] = [];
  // Jeden słupek na peron: linie, które stają w tym samym miejscu, dzielą tablicę.
  const stops: { n: string; x: number; z: number; yaw: number; bus: boolean; refs: Set<string> }[] = [];
  for (const [l, bus] of [...traffic.runs.map((q) => [q, false] as const), ...buses.map((q) => [q, true] as const)]) for (const s of l.stops) { const p = l.path, x = p.x(s.s), z = p.z(s.s), yaw = Math.atan2(p.x(s.s + 1) - p.x(s.s - 1), p.z(s.s + 1) - p.z(s.s - 1)), same = stops.find((q) => q.bus === bus && q.n === s.n && Math.hypot(q.x - x, q.z - z) < 25 && Math.cos(q.yaw - yaw) > 0.5); if (same) same.refs.add(l.ref); else stops.push({ n: s.n, x, z, yaw, bus, refs: new Set([l.ref]) }); }
  const tracks = traffic.runs.map((l) => l.path), onTrack = (x: number, z: number, m: number) => near.get(`${Math.floor(x / 6)},${Math.floor(z / 6)}`)?.some(([a, b]) => Math.hypot(a - x, b - z) < m) ?? false, near = new Map<string, [number, number][]>();
  for (const p of tracks) for (let s = 0; s < p.len; s += 2) { const x = p.x(s), z = p.z(s); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = `${Math.floor(x / 6) + i},${Math.floor(z / 6) + j}`; (near.get(k) ?? near.set(k, []).get(k)!).push([x, z]); } }
  for (const s of stops) {
    let at: [number, number] | null = null; for (const off of s.bus ? [2, 2.4, 2.9, 3.5, 4.2] : [2.5, 2.9, 3.4, 4.2]) { for (const back of [-0.6, 1.2, 3, -2]) { const x = s.x - Math.cos(s.yaw) * off - Math.sin(s.yaw) * back, z = s.z + Math.sin(s.yaw) * off - Math.cos(s.yaw) * back; if (!world.blocked(x, z, world.groundAt(x, z, 1e9)) && !onTrack(x, z, 2.1)) { at = [x, z]; break; } } if (at) break; }
    if (!at) continue; const y = world.groundAt(at[0], at[1], 1e9), m = new THREE.Matrix4().makeRotationY(s.yaw).setPosition(at[0], y, at[1]);
    solid.push(merge([part(new THREE.BoxGeometry(0.14, 2.2, 0.12), '#c9281d', { p: [0, 1.1, 0] }), part(new THREE.BoxGeometry(0.72, 0.82, 0.13), '#c9281d', { p: [0, 2.58, 0] }), part(new THREE.BoxGeometry(0.4, 0.5, 0.15), '#c9281d', { p: [0, 1.35, 0] }), part(new THREE.BoxGeometry(0.34, 0.44, 0.16), '#f1efe8', { p: [0, 1.35, 0] })]).applyMatrix4(m)); world.addPost(at[0], at[1], 0.18);
    const refs = [...s.refs].sort((a, b) => +a - +b);
    signs.push({ at: { x: at[0], y, z: at[1], yaw: s.yaw }, w: 0.66, h: 0.76, lift: 2.2, draw(g) {
      g.fillStyle = '#23272b'; g.fillRect(0, 0, SW, SH); g.fillStyle = '#ffffff'; g.fillRect(14, 14, 92, 92); g.fillStyle = '#1c5fae'; g.fillRect(19, 19, 82, 82); g.fillStyle = '#ffffff'; g.fillRect(28, 28, 64, 64);
      g.fillStyle = '#16181a'; g.fillRect(36, 48, 48, 28); g.fillRect(42, 78, 10, 6); g.fillRect(68, 78, 10, 6); if (!s.bus) { g.fillRect(52, 38, 16, 3); g.fillRect(59, 38, 2, 10); } g.fillStyle = '#ffffff'; for (const x of [40, 51, 62, 73]) g.fillRect(x, 53, 8, 10);
      g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#ffffff'; fit(g, s.bus ? 'BUS' : 'TRAM', 120, 44, 120, 34); g.fillStyle = '#c9281d'; g.fillRect(120, 72, 118, 6);
      g.fillStyle = '#ffffff'; fit(g, s.n, 14, 142, SW - 28, 40); const day = refs.filter((r) => !/^9/.test(r)), night = refs.filter((r) => /^9/.test(r)), row = (l: string[], y: number, bg: string) => l.forEach((r, i) => { const w = Math.min(44, (SW - 24) / l.length); g.fillStyle = bg; g.fillRect(14 + i * w, y, w - 5, 38); g.fillStyle = '#ffffff'; g.textAlign = 'center'; fit(g, r, 14 + i * w + (w - 5) / 2, y + 20, w - 9, 24); }); row(day, 178, '#8d1a14'); row(night, 226, '#1d3f73');
    } });
  }
  // Znak metra: strzałka w dół wpisana w M, zielona linia A i żółta B.
  for (const [i, [x0, z0]] of city.metro.entries()) {
    const spot = city.metro.slice(0, i).some((q) => Math.hypot(q[0] - x0, q[1] - z0) < 14); if (spot) continue; const y = world.groundAt(x0, z0, 1e9), [x, z] = world.freeSpot(x0, z0, y, 0.6); if (onTrack(x, z, 2.2)) continue;
    const name = x > 700 ? 'Můstek' : x > 0 ? 'Staroměstská' : 'Malostranská', lines: [string, string][] = x > 700 ? [['A', '#0a9155'], ['B', '#f0b400']] : [['A', '#0a9155']], gy = world.groundAt(x, z, y + 1), m = new THREE.Matrix4().makeTranslation(x, gy, z); world.addPost(x, z, 0.15);
    solid.push(merge([part(new THREE.CylinderGeometry(0.055, 0.055, 3.4, 12), '#8d9296', { p: [0, 1.7, 0] }), part(new THREE.BoxGeometry(0.86, 0.98, 0.13), '#33373a', { p: [0, 3.1, 0] })]).applyMatrix4(m));
    signs.push({ at: { x, y: gy, z, yaw: 0 }, w: 0.8, h: 0.92, lift: 2.64, draw(g) {
      g.fillStyle = '#f4f3ee'; g.fillRect(0, 0, SW, SH); g.fillStyle = lines[0][1]; g.beginPath(); g.moveTo(70, 26); g.lineTo(100, 26); g.lineTo(128, 74); g.lineTo(156, 26); g.lineTo(186, 26); g.lineTo(186, 104); g.lineTo(210, 104); g.lineTo(128, 172); g.lineTo(46, 104); g.lineTo(70, 104); g.closePath(); g.fill(); g.fillStyle = '#f4f3ee'; g.beginPath(); g.moveTo(98, 78); g.lineTo(128, 128); g.lineTo(158, 78); g.lineTo(158, 118); g.lineTo(128, 144); g.lineTo(98, 118); g.closePath(); g.fill();
      g.fillStyle = '#1b1d1f'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, name, 128, 204, 228, 38); lines.forEach(([l, c], k) => { const X = 128 + (k - (lines.length - 1) / 2) * 56; g.fillStyle = c; g.fillRect(X - 22, 230, 44, 44); g.fillStyle = '#ffffff'; fit(g, l, X, 253, 40, 32); });
    } });
  }
  const posts = new THREE.Mesh(merge(solid), steel); posts.castShadow = posts.receiveShadow = true; object.add(posts, board(signs));

  // Sieć trakcyjna: przewód nad każdym torem i liny poprzeczne do ścian albo słupów.
  const wire = new THREE.MeshStandardMaterial({ color: '#2b2d2f', roughness: 0.7 }), cells = new Map<string, { x: number; z: number; l: THREE.BufferGeometry[] }>(), masts: THREE.BufferGeometry[] = [], spans: [number, number][] = [], add = (x: number, z: number, g: THREE.BufferGeometry) => { const i = Math.floor(x / 60), j = Math.floor(z / 60), k = `${i},${j}`; (cells.get(k) ?? cells.set(k, { x: i * 60 + 30, z: j * 60 + 30, l: [] }).get(k)!).l.push(g); }, Y = 5.52, box = (x: number, z: number) => x > -1150 && x < 1080 && z > -830 && z < 490;
  const high = (x: number, z: number) => world.groundAt(x, z, 1e9);
  for (const t of city.trams) {
    const l = unpack(t); let left = 12;
    for (let i = 0; i + 1 < l.length; i++) {
      const [a, b] = [l[i], l[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05 || !box(a[0], a[1])) continue; const n = Math.ceil(L / 30), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      for (let k = 0; k < n; k++) { const P = (q: number): [number, number, number] => { const x = a[0] + (b[0] - a[0]) * q, z = a[1] + (b[1] - a[1]) * q; return [x, high(x, z) + Y, z]; }, p = P(k / n), q = P((k + 1) / n); add(p[0], p[2], tube([p, q], 0.011, '#2b2d2f', 4)); }
      for (left -= L; left < 0; left += 32) {
        const s = L + left, x = a[0] + ux * s, z = a[1] + uz * s; if (spans.some((q) => Math.hypot(q[0] - x, q[1] - z) < 20)) continue; const ends: [number, number, number][] = [], g0 = high(x, z);
        for (const e of [-1, 1]) { const nx = -uz * e, nz = ux * e; let hit: [number, number, number] | null = null; for (let d = 1.6; d < 15 && !hit; d += 0.4) if (world.solid(x + nx * d, z + nz * d, g0 + Y + 0.7)) hit = [x + nx * d, g0 + Y + 0.9, z + nz * d]; if (!hit) for (let d = 3; d < 11 && !hit; d += 0.4) { const mx = x + nx * d, mz = z + nz * d, y = high(mx, mz); if (!world.blocked(mx, mz, y) && !onTrack(mx, mz, 2.3) && Math.abs(y - g0) < 1.5) { hit = [mx, y + Y + 0.9, mz]; masts.push(part(new THREE.CylinderGeometry(0.075, 0.12, Y + 1.2, 10), '#2f4a3d', { p: [mx, y + (Y + 1.2) / 2, mz] }), part(new THREE.CylinderGeometry(0.17, 0.2, 0.7, 10), '#2f4a3d', { p: [mx, y + 0.35, mz] }), part(new THREE.SphereGeometry(0.1, 10, 8), '#2f4a3d', { p: [mx, y + Y + 1.25, mz] })); world.addPost(mx, mz, 0.2); } } if (hit) ends.push(hit); }
        if (ends.length === 2) { spans.push([x, z]); add(x, z, tube([ends[0], [x, g0 + Y + 0.12, z], ends[1]], 0.009, '#2b2d2f', 4)); }
      }
    }
  }
  if (masts.length) { const m = new THREE.Mesh(merge(masts), steel); m.castShadow = m.receiveShadow = true; object.add(m); }
  const wires = [...cells.values()].map((c) => { const m = new THREE.Mesh(merge(c.l), wire); object.add(m); return { m, x: c.x, z: c.z }; });
  // Z daleka druty są cieńsze niż piksel i tylko by migotały.
  return { object, update(x, z) { for (const w of wires) w.m.visible = Math.hypot(w.x - x, w.z - z) < CELL * 0.75; } };
}
