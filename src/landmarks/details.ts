import * as THREE from 'three';
import type { CityData } from '../data/types.ts';
import { pointInRing, unpack } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import type { Materials } from '../world/materials.ts';
import { merge, part } from '../world/parts.ts';

/** Rzeźbiarski detal najważniejszych zabytków, dokładany do brył z mapy. Klucz to budynek w OpenStreetMap. */
export const LANDMARKS = { tynN: 455314030, tynS: 455314031, tynNave: 455314032, hall: 391354925, hallTop: 481986574, nicW: 462411202, nicE: 462411204, nicDome: 462411206, msBell: 26426951, msBellTop: 421068716, msDome: 420783554, bridgeOld: 93479848, bridgeOldTop: 482247474, bridgeSmall: 482310111, msTower: 389652949, vitSouth: 1568419065 } as const;
export interface Face { x: number; z: number; nx: number; nz: number; w: number }
/** Ściany obrysu: środek, normalna na zewnątrz i szerokość; drobne załamania odpadają. */
export function facesOf(ring: P2[], min = 2.5): Face[] {
  return ring.flatMap((p, i) => { const q = ring[(i + 1) % ring.length], w = Math.hypot(q[0] - p[0], q[1] - p[1]); if (w < min) return []; let nx = (q[1] - p[1]) / w, nz = -(q[0] - p[0]) / w; const x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2; if (pointInRing(x + nx * 0.2, z + nz * 0.2, ring)) { nx = -nx; nz = -nz; } return [{ x, z, nx, nz, w }]; });
}

/** Ściana najbardziej zwrócona w danym kierunku. */
export const faceTowards = (ring: P2[], x: number, z: number, min = 6): Face => facesOf(ring, min).reduce((a, b) => (b.nx * x + b.nz * z > a.nx * x + a.nz * z ? b : a));
/** Budowle z własnymi oknami: ściana zostaje gładkim kamieniem, bez okien z tekstury. */
export const SCULPTED: ReadonlySet<number> = new Set([LANDMARKS.tynN, LANDMARKS.tynS, LANDMARKS.hall, LANDMARKS.bridgeOld, LANDMARKS.msTower]);

const STONE = '#b8a888', PALE = '#cbbfa4', DARK = '#7d725f', WHITE = '#e8e2d4', PANE = '#1b2026', SLATE = '#4a4c52';
type G = THREE.BufferGeometry;
const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, r?: [number, number, number]) => part(new THREE.BoxGeometry(w, h, d), c, { p: [x, y + h / 2, z], r });
const turn = (prof: [number, number][], c: string, x: number, y: number, z: number, seg = 12) => part(new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), seg), c, { p: [x, y, z] });

function archShape(w: number, h: number, round: boolean): THREE.Shape {
  const s = new THREE.Shape(), a = w / 2; s.moveTo(-a, 0); s.lineTo(a, 0);
  if (round) { s.lineTo(a, h - a); s.absarc(0, h - a, a, 0, Math.PI, false); } else { const k = h - w * 0.86; s.lineTo(a, k); s.absarc(-a, k, w, 0, Math.PI / 3, false); s.absarc(a, k, w, (Math.PI * 2) / 3, Math.PI, false); }
  s.lineTo(-a, 0); return s;
}
/** Zbiera części w układzie ściany: u w prawo, y w górę, d przed lico. */
export class Kit {
  readonly stone: G[] = []; readonly plain: G[] = []; readonly gold: G[] = []; readonly glow: G[] = [];
  private m = new THREE.Matrix4(); private n = { stone: 0, plain: 0, gold: 0, glow: 0 };
  at(f: { x: number; z: number; nx: number; nz: number }, y: number, draw: () => void) { this.m.makeRotationY(Math.atan2(f.nx, f.nz)).setPosition(f.x, y, f.z); for (const k of ['stone', 'plain', 'gold', 'glow'] as const) this.n[k] = this[k].length; draw(); for (const k of ['stone', 'plain', 'gold', 'glow'] as const) for (let i = this.n[k]; i < this[k].length; i++) this[k][i].applyMatrix4(this.m); }
  /** Okno w kamiennej ramie, z laskami i maswerkiem. */
  window(u: number, y: number, w: number, h: number, o: { round?: boolean; c?: string; pane?: string; bars?: number; louvre?: boolean; frame?: number } = {}) {
    const c = o.c ?? PALE, t = o.frame ?? Math.max(0.16, w * 0.13), outer = archShape(w + t * 2, h + t * (o.round ? 1 : 1.5), !!o.round); outer.holes.push(archShape(w, h, !!o.round) as unknown as THREE.Path);
    this.stone.push(part(new THREE.ExtrudeGeometry(outer, { depth: 0.3, bevelEnabled: false, curveSegments: 10 }), c, { p: [u, y, -0.06] }), box(w + t * 3.2, 0.16, 0.5, c, u, y - 0.16, 0.12));
    this.plain.push(part(new THREE.ShapeGeometry(archShape(w, h, !!o.round), 10), o.pane ?? PANE, { p: [u, y, 0.05] }));
    if (o.louvre) for (let q = y + 0.25; q < y + h - w * 0.8; q += 0.34) this.plain.push(box(w, 0.06, 0.2, '#6a4a30', u, q, 0.12, [0.6, 0, 0]));
    const n = o.bars ?? (w > 1.4 ? 1 : 0), top = o.round ? h - w / 2 : h - w * 0.86; for (let i = 1; i <= n; i++) this.stone.push(box(0.09, top + w * 0.12, 0.14, c, u - w / 2 + (w * i) / (n + 1), y, 0.1));
    if (!o.round && w > 1.1) { const R = w * 0.2; this.stone.push(part(new THREE.TorusGeometry(R, 0.06, 6, 18), c, { p: [u, y + top + w * 0.32, 0.12] })); for (let i = 0; i <= n; i++) { const s = w / (n + 1); this.stone.push(part(new THREE.TorusGeometry(s * 0.42, 0.05, 6, 12, Math.PI), c, { p: [u - w / 2 + s * (i + 0.5), y + top, 0.12] })); } }
  }
  /** Pinakiel: trzon, szczyciki, iglica z czołgankami i kwiaton. */
  pinnacle(u: number, y: number, d: number, h: number, w = 0.5, c = STONE) {
    this.stone.push(box(w, h * 0.45, w, c, u, y, d), box(w * 1.35, h * 0.04, w * 1.35, c, u, y + h * 0.45, d), part(new THREE.ConeGeometry(w * 0.62, h * 0.48, 4).rotateY(Math.PI / 4), c, { p: [u, y + h * 0.73, d] }), part(new THREE.SphereGeometry(w * 0.2, 6, 5), c, { p: [u, y + h * 0.98, d] }));
    for (const q of [0.56, 0.68, 0.8]) for (const s of [-1, 1]) { const e = w * 0.62 * (1 - (q - 0.49) / 0.48) * 0.75; this.stone.push(part(new THREE.SphereGeometry(w * 0.13, 5, 4), c, { p: [u + s * e, y + h * q, d] }), part(new THREE.SphereGeometry(w * 0.13, 5, 4), c, { p: [u, y + h * q, d + s * e] })); }
  }
  /** Ażurowa balustrada wzdłuż ściany. */
  rail(w: number, y: number, d: number, h = 1.05, c = STONE, step = 0.62) {
    this.stone.push(box(w, 0.14, 0.24, c, 0, y + h - 0.14, d), box(w, 0.16, 0.24, c, 0, y, d)); const n = Math.max(1, Math.round(w / step));
    for (let i = 0; i <= n; i++) this.stone.push(box(i % 4 ? 0.1 : 0.2, h, i % 4 ? 0.14 : 0.28, c, -w / 2 + (w * i) / n, y, d)); for (let i = 0; i < n; i++) this.stone.push(part(new THREE.TorusGeometry((w / n) * 0.36, 0.045, 5, 10), c, { p: [-w / 2 + (w * (i + 0.5)) / n, y + h * 0.52, d] }));
  }
  /** Blanki na wspornikach. */
  battlement(w: number, y: number, d: number, c = STONE) {
    const n = Math.max(3, Math.round(w / 1.5)) | 1; this.stone.push(box(w, 0.7, 0.35, c, 0, y, d)); for (let i = 0; i < n; i += 2) this.stone.push(box(w / n, 0.85, 0.35, c, -w / 2 + (w * (i + 0.5)) / n, y + 0.7, d), box(w / n + 0.12, 0.12, 0.47, PALE, -w / 2 + (w * (i + 0.5)) / n, y + 1.55, d));
    const k = Math.round(w / 0.9); for (let i = 0; i < k; i++) this.stone.push(box(0.28, 0.5, 0.45, c, -w / 2 + (w * (i + 0.5)) / k, y - 0.5, d - 0.12));
  }
  course(w: number, y: number, c = PALE, d = 0.22, h = 0.3) { this.stone.push(box(w + d * 2, h * 0.6, d * 2, c, 0, y, 0), box(w + d * 3, h * 0.4, d * 3, c, 0, y + h * 0.6, 0)); }
  figure(u: number, y: number, d: number, h: number, c = DARK, o: { crown?: boolean; staff?: boolean; canopy?: boolean } = {}) {
    const k = h / 1.8, to = this.stone; to.push(turn([[0, 0], [0.3 * k, 0], [0.27 * k, 0.3 * k], [0.2 * k, 0.85 * k], [0.25 * k, 1.25 * k], [0.2 * k, 1.42 * k], [0.07 * k, 1.5 * k], [0, 1.52 * k]], c, u, y, d, 10), part(new THREE.SphereGeometry(0.12 * k, 10, 8), c, { p: [u, y + 1.63 * k, d], s: [0.9, 1.15, 1] }));
    for (const s of [-1, 1]) to.push(part(new THREE.CapsuleGeometry(0.06 * k, 0.42 * k, 3, 7), c, { p: [u + s * 0.22 * k, y + 1.12 * k, d + 0.12 * k], r: [-0.7, 0, s * 0.25] }));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI - 0.1; to.push(part(new THREE.CapsuleGeometry(0.035 * k, 0.8 * k, 2, 5), c, { p: [u + Math.cos(a) * 0.23 * k, y + 0.5 * k, d + Math.sin(a) * 0.23 * k] })); }
    if (o.crown) this.gold.push(part(new THREE.CylinderGeometry(0.13 * k, 0.11 * k, 0.12 * k, 8, 1, true), '#ffffff', { p: [u, y + 1.78 * k, d] })); if (o.staff) this.gold.push(box(0.03 * k, 1.7 * k, 0.03 * k, '#ffffff', u + 0.34 * k, y + 0.2 * k, d + 0.2 * k));
    to.push(turn([[0, -0.5 * k], [0.12 * k, -0.4 * k], [0.36 * k, -0.08 * k], [0.36 * k, 0], [0, 0]], PALE, u, y, d, 8)); if (o.canopy) { to.push(turn([[0.4 * k, 0], [0.36 * k, 0.25 * k], [0.12 * k, 0.4 * k], [0.03 * k, 1.1 * k], [0, 1.15 * k]], PALE, u, y + 1.98 * k, d, 6)); }
  }
  /** Pusta nisza na posąg: ciemna wnęka, konsola i baldachim. */
  niche(u: number, y: number, h: number) { const k = h / 1.8; this.window(u, y, 0.8 * k, 1.95 * k, { pane: '#3a342b', frame: 0.1, bars: 0 }); this.stone.push(turn([[0, -0.5 * k], [0.12 * k, -0.4 * k], [0.36 * k, -0.08 * k], [0.36 * k, 0], [0, 0]], PALE, u, y, 0.3, 8), turn([[0.4 * k, 0], [0.36 * k, 0.25 * k], [0.12 * k, 0.4 * k], [0.03 * k, 1.1 * k], [0, 1.15 * k]], PALE, u, y + 1.98 * k, 0.3, 6)); }
  shield(u: number, y: number, d: number, s: number, c: string) { const q = new THREE.Shape(); q.moveTo(-0.5, 1); q.lineTo(0.5, 1); q.lineTo(0.5, 0.45); q.quadraticCurveTo(0.45, 0.1, 0, -0.1); q.quadraticCurveTo(-0.45, 0.1, -0.5, 0.45); this.plain.push(part(new THREE.ExtrudeGeometry(q, { depth: 0.12, bevelEnabled: false }), c, { p: [u, y, d], s: [s, s, 1] })); this.stone.push(part(new THREE.ExtrudeGeometry(q, { depth: 0.1, bevelEnabled: false }), PALE, { p: [u, y - 0.06 * s, d - 0.04], s: [s * 1.16, s * 1.12, 1] })); }
}

/** Złota tarcza wieżowa z rzymskimi cyframi i wskazówkami. */
export class TowerClocks {
  readonly object = new THREE.Group(); private readonly hands: { h: THREE.Mesh | null; m: THREE.Mesh | null }[] = []; private readonly face: THREE.MeshStandardMaterial; private readonly quarters: THREE.MeshStandardMaterial; private readonly gold: THREE.Material;
  constructor(gold: THREE.Material) {
    this.gold = gold; this.face = this.dial(['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']); this.quarters = this.dial(['IV', '', '', 'I', '', '', 'II', '', '', 'III', '', '']);
  }
  private dial(marks: string[]): THREE.MeshStandardMaterial {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!; g.translate(256, 256); g.fillStyle = '#0f1c33'; g.beginPath(); g.arc(0, 0, 256, 0, 7); g.fill(); g.strokeStyle = g.fillStyle = '#e6bd5a'; for (const [r, w] of [[246, 12], [168, 5]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 60px Georgia, serif'; marks.forEach((t, i) => { g.save(); g.rotate((i / 12) * Math.PI * 2); g.fillText(t, 0, -205, 78); g.restore(); }); for (let i = 0; i < 60; i++) { g.save(); g.rotate((i / 60) * Math.PI * 2); g.fillRect(-2, -240, 4, i % 5 ? 8 : 16); g.restore(); } for (let i = 0; i < 8; i++) { g.save(); g.rotate((i / 8) * Math.PI * 2); g.beginPath(); g.moveTo(-14, 0); g.lineTo(0, -120); g.lineTo(14, 0); g.globalAlpha = 0.35; g.fill(); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.12, roughness: 0.4 });
  }
  /** `only`: osobna tarcza godzin albo minut z jedną wskazówką. */
  add(f: Face, y: number, r: number, d = 0.12, only?: 'h' | 'm') {
    const g = new THREE.Group(); g.position.set(f.x + f.nx * d, y, f.z + f.nz * d); g.rotation.y = Math.atan2(f.nx, f.nz); const hand = (w: number, l: number) => { const s = new THREE.Shape(); s.moveTo(-w, -l * 0.2); s.lineTo(w, -l * 0.2); s.lineTo(w * 1.4, l * 0.6); s.lineTo(0, l); s.lineTo(-w * 1.4, l * 0.6); const q = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }), this.gold); g.add(q); return q; };
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.05, 8, 48), this.gold); g.add(new THREE.Mesh(new THREE.CircleGeometry(r, 48), only === 'm' ? this.quarters : this.face), ring); const h = only === 'm' ? null : hand(r * 0.045, r * (only ? 0.8 : 0.55)), m = only === 'h' ? null : hand(r * 0.03, r * 0.84); if (h) h.position.z = 0.08; if (m) m.position.z = 0.13; this.hands.push({ h, m }); this.object.add(g);
  }
  update(t: { h: number; m: number }) { for (const q of this.hands) { if (q.h) q.h.rotation.z = -((t.h % 12) + t.m / 60) / 12 * Math.PI * 2; if (q.m) q.m.rotation.z = -(t.m / 60) * Math.PI * 2; } }
}

export function createDetails(city: CityData, bases: ArrayLike<number>, mat: Materials): { object: THREE.Group; update(t: { h: number; m: number }): void } {
  const object = new THREE.Group(), plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide }), gold = new THREE.MeshStandardMaterial({ color: '#e2b04a', metalness: 0.9, roughness: 0.28 }), clocks = new TowerClocks(gold); object.add(clocks.object);
  const get = (id: number) => { const i = city.buildings.findIndex((b) => b.id === id); return { ring: unpack(city.buildings[i].o), y: bases[i] }; }, mid = (r: P2[]): P2 => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
  const finish = (k: Kit) => { for (const [l, m] of [[k.stone, mat.stone], [k.plain, plain], [k.gold, gold]] as const) if (l.length) { const q = new THREE.Mesh(merge(l), m); q.castShadow = m !== plain; q.receiveShadow = true; object.add(q); } };
  const L = LANDMARKS, corners = (k: Kit, ring: P2[], y: number, draw: (i: number) => void) => ring.forEach((p, i) => { const c = mid(ring), d = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1; k.at({ x: p[0], z: p[1], nx: (p[0] - c[0]) / d, nz: (p[1] - c[1]) / d }, y, () => draw(i)); });

  // Matka Boska przed Týnem: dzwonnice, galerie i szczyt zachodni między wieżami.
  { const k = new Kit(), n = get(L.tynN), s = get(L.tynS), y = n.y;
    for (const t of [n, s]) { for (const f of facesOf(t.ring, 6)) k.at(f, y, () => { k.course(f.w, 35.5); k.course(f.w, 44.2); k.course(f.w, 53.4, PALE, 0.3, 0.45); k.window(0, 46, 2, 6.4, { louvre: true, pane: '#5a3622' }); k.window(0, 37.4, 1.3, 4.6); k.rail(f.w + 0.8, 57.9, 0.35, 1.15); for (let i = 0; i < 9; i++) k.stone.push(box(0.34, 0.9, 0.7, DARK, -f.w / 2 + (f.w * (i + 0.5)) / 9, 53.6, 0.3)); }); corners(k, t.ring.length > 4 ? t.ring.filter((_, i) => i !== 1) : t.ring, y, () => { k.stone.push(box(0.9, 52, 0.9, STONE, 0, 0, -0.15, [0, 0, 0])); }); }
    const nave = get(L.tynNave), west = facesOf(nave.ring, 8).sort((a, b) => a.nx - b.nx)[0];
    k.at(west, y, () => { const W = west.w, H = 15.4, base = 33.2; k.window(0, 15, 5, 14, { bars: 4, frame: 0.7 }); k.course(W, 31.6, PALE, 0.35, 0.5); k.rail(W, 32.2, 0.6, 1.2);
      const g = new THREE.Shape(); g.moveTo(-W / 2, 0); g.lineTo(W / 2, 0); g.lineTo(0, H); k.stone.push(part(new THREE.ExtrudeGeometry(g, { depth: 0.6, bevelEnabled: false }), STONE, { p: [0, base, 0] }));
      for (let i = -3; i <= 3; i++) { const top = H * (1 - Math.abs(i * 1.45) / (W / 2)); for (let q = 0.6; q + 2.6 < top - 0.8; q += 3.3) k.window(i * 1.45, base + q, 0.85, 2.6, { frame: 0.12, pane: '#6f6552' }); if (i) k.pinnacle(i * 1.45, base + top - 1.1, 0.5, 4.2, 0.45); }
      // Złota Madonna z Dzieciątkiem w promieniach, przetopiona z husyckiego kielicha.
      const G = '#ffffff', M = base + 7.3; k.gold.push(turn([[0, 0], [0.52, 0], [0.46, 0.5], [0.33, 1.2], [0.36, 1.6], [0.13, 1.85], [0, 1.88]], G, 0, M, 1.0, 14), part(new THREE.SphereGeometry(0.2, 12, 9), G, { p: [0, M + 2.05, 1.02], s: [0.9, 1.15, 1] }), part(new THREE.CylinderGeometry(0.24, 0.18, 0.24, 8, 1, true), G, { p: [0, M + 2.34, 1.0] }), part(new THREE.CapsuleGeometry(0.13, 0.34, 4, 8), G, { p: [0.3, M + 1.45, 1.26], r: [0.2, 0, -0.35] }), part(new THREE.SphereGeometry(0.12, 10, 7), G, { p: [0.36, M + 1.82, 1.28] }), part(new THREE.TorusGeometry(1.12, 0.05, 6, 36), G, { p: [0, M + 1.3, 0.8], s: [0.85, 1.25, 1] }));
      for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, r = i % 2 ? 1.5 : 1.75; k.gold.push(box(0.055, r - 0.9, 0.03, G, 0, 0, 0).translate(0, 0.9, 0).rotateZ(a).scale(0.85, 1.2, 1).translate(0, M + 1.3, 0.78)); }
      k.gold.push(box(0.12, 2.6, 0.12, '#ffffff', 0, base + H, 0.3), box(1.3, 0.12, 0.12, '#ffffff', 0, base + H + 1.7, 0.3)); });
    // Wsporniki pod wiszącymi wieżyczkami hełmów.
    for (const b of city.buildings) if (b.b === 64 || (b.b === 53 && b.k === 'church')) { const [x, z] = mid(unpack(b.o)); if (Math.hypot(x - 816, z + 95) < 25) k.stone.push(turn([[0, -2.2], [0.25, -1.9], [0.5, -1], [0.95, -0.1], [0.95, 0.15]], SLATE, x, y + b.b, z, 10)); }
    finish(k); }

  // Wieża ratusza staromiejskiego: zegary, ganek i narożniki.
  { const k = new Kit(), t = get(L.hall), g = get(L.hallTop), y = t.y;
    for (const f of facesOf(t.ring, 6)) { k.at(f, y, () => { for (const h of [14, 24, 33.2]) k.course(f.w, h); k.window(-1.9, 26, 1.1, 4, {}); k.window(1.9, 26, 1.1, 4, {}); k.window(0, 16.5, 1.3, 4.6); for (let i = 0; i < 10; i++) k.stone.push(box(0.4, 1.1, 0.9, DARK, -f.w / 2 + (f.w * (i + 0.5)) / 10, 39.4, 0.35)); const s = 2.15; k.stone.push(box(s * 2 + 0.5, s * 2 + 0.5, 0.2, PALE, 0, 36.6 - s - 0.25, 0)); }); clocks.add(f, y + 36.6, 1.95, 0.16); }
    for (const f of facesOf(g.ring, 6)) k.at(f, y, () => { const n = 7; for (let i = 0; i < n; i++) k.window(-f.w / 2 + (f.w * (i + 0.5)) / n, 41.5, 1.05, 2.1, { round: false, frame: 0.14, pane: '#2a221a' }); k.rail(f.w, 43.9, -0.1, 0.9); k.course(f.w, 40.5, PALE, 0.15, 0.4); });
    finish(k); }

  // Św. Mikołaj na Rynku: białe wieże z pilastrami, wazonami i rzeźbami.
  { const k = new Kit(), w = get(L.nicW), e = get(L.nicE), d = get(L.nicDome), y = e.y;
    for (const t of [w, e]) { for (const f of facesOf(t.ring, 5)) k.at(f, y, () => { for (const [h, a] of [[9.2, 0.4], [18.6, 0.5], [25.6, 0.55]] as const) k.course(f.w, h, WHITE, a, 0.6); for (const s of [-1, 1]) { k.stone.push(box(0.95, 25.4, 0.3, WHITE, s * (f.w / 2 - 0.7), 0.2, 0.05)); for (const h of [8.5, 17.9, 24.9]) k.stone.push(box(1.2, 0.6, 0.5, '#d9d2c0', s * (f.w / 2 - 0.7), h, 0.1)); } k.window(0, 19.8, 1.7, 4.6, { round: true, c: WHITE, louvre: true, pane: '#3b2f26' }); k.window(0, 11, 1.7, 5.2, { round: true, c: WHITE }); k.window(0, 2.4, 1.6, 4.4, { round: true, c: WHITE }); k.stone.push(part(new THREE.TorusGeometry(1.5, 0.18, 6, 16, Math.PI), WHITE, { p: [0, 16.4, 0.3], s: [1, 0.55, 1] })); });
      corners(k, t.ring, y, () => k.stone.push(turn([[0, 0], [0.4, 0], [0.4, 0.3], [0.16, 0.45], [0.42, 0.95], [0.46, 1.25], [0.2, 1.5], [0.12, 1.75], [0, 1.9]], WHITE, 0, 26.2, -0.7)));
      const [cx, cz] = mid(t.ring); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.at({ x: cx + Math.sin(a) * 2.12, z: cz + Math.cos(a) * 2.12, nx: Math.sin(a), nz: Math.cos(a) }, y, () => { if (i % 2) k.stone.push(turn([[0.22, 0], [0.17, 0.2], [0.15, 2.8], [0.24, 3.1]], WHITE, 0, 27.6, 0.05, 8)); else k.window(0, 27.8, 0.8, 2.4, { round: true, c: WHITE, frame: 0.12 }); }); } }
    for (const f of facesOf(d.ring, 6)) k.at(f, y, () => { k.course(f.w, 26.3, WHITE, 0.4, 0.55); k.window(0, 20, 1.9, 4.8, { round: true, c: WHITE }); for (const s of [-1, 1]) k.stone.push(box(0.8, 26, 0.3, WHITE, s * (f.w / 2 - 0.5), 0.2, 0.05)); });
    // Fasada między wieżami: portal, wielkie okno, tympanon i święci.
    const a = facesOf(w.ring, 5), b = facesOf(e.ring, 5), S = (l: Face[]) => l.sort((p, q) => q.nz - p.nz)[0], p = S(a), q = S(b), face: Face = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, nx: (p.nx + q.nx) / 2, nz: (p.nz + q.nz) / 2, w: Math.hypot(p.x - q.x, p.z - q.z) - 8.3 };
    k.at(face, y, () => { const W = face.w; k.stone.push(box(W + 0.3, 19, 0.8, WHITE, 0, 0, -0.5)); for (const h of [9.2, 18.4]) k.course(W, h, WHITE, 0.55, 0.65); k.window(0, 1.2, 3, 6.2, { round: true, c: WHITE, pane: '#4a2f1d', frame: 0.45 }); k.window(0, 10.6, 3, 6.6, { round: true, c: WHITE, bars: 2, frame: 0.4 });
      for (const u of [-1, 1]) for (const v of [0.86, 0.5]) k.stone.push(turn([[0.42, 0], [0.42, 0.3], [0.32, 0.45], [0.28, 7.7], [0.42, 8.1], [0.46, 8.6]], '#d9d2c0', (u * W * v) / 2, 0.4, 0.35), box(0.7, 8.8, 0.3, WHITE, (u * W * v) / 2, 9.9, 0.05)); const g = new THREE.Shape(); g.moveTo(-W / 2, 0); g.quadraticCurveTo(-W * 0.36, 0.6, -W * 0.26, 2.4); g.quadraticCurveTo(0, 4.6, W * 0.26, 2.4); g.quadraticCurveTo(W * 0.36, 0.6, W / 2, 0); k.stone.push(part(new THREE.ExtrudeGeometry(g, { depth: 0.9, bevelEnabled: false }), WHITE, { p: [0, 19, -0.6] })); for (const u of [-0.42, -0.2, 0.2, 0.42]) k.figure(u * W, 19.4 + (Math.abs(u) < 0.3 ? 2.6 : 0), 0.35, 2.1, '#8e8778'); });
    finish(k); }

  // Św. Mikołaj na Malej Stranie: bęben kopuły i dzwonnica.
  { const k = new Kit(), d = get(L.msDome), t = get(L.msBell), u = get(L.msBellTop), [cx, cz] = mid(d.ring), y = d.y, R = 11.6, C = '#eadfb4';
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; k.at({ x: cx + Math.sin(a) * R, z: cz + Math.cos(a) * R, nx: Math.sin(a), nz: Math.cos(a) }, y, () => { if (i % 2) for (const s of [-0.55, 0.55]) k.stone.push(turn([[0.5, 0], [0.5, 0.4], [0.38, 0.7], [0.33, 12.6], [0.55, 13.4], [0.58, 14]], WHITE, s, 34, 0.35, 10)); else k.window(0, 35.5, 2.3, 9, { round: true, c: WHITE, bars: 1, frame: 0.3 }); k.stone.push(box(4.8, 0.8, 1.6, WHITE, 0, 48, 0.1), box(5, 0.4, 2.1, WHITE, 0, 48.8, 0.1), box(4.7, 0.6, 1.2, WHITE, 0, 33.4, 0.1)); if (i % 2) k.stone.push(turn([[0, 0], [0.5, 0], [0.5, 0.4], [0.2, 0.6], [0.55, 1.2], [0.25, 1.9], [0, 2.4]], C, 0, 49.3, 0.3, 10)); }); }
    for (const f of facesOf(t.ring, 3)) k.at(f, t.y, () => { for (const h of [12, 24, 36.6]) k.course(f.w, h, WHITE, 0.4, 0.6); if (f.w > 4) for (const [y, h] of [[4, 5], [14.6, 6], [26.5, 5.6]]) k.window(0, y, 1.8, h, { round: true, c: WHITE }); for (const s of [-1, 1]) k.stone.push(box(0.9, 37, 0.35, WHITE, s * (f.w / 2 - 0.6), 0.2, 0.05)); k.rail(f.w, 38, 0.3, 1.1, WHITE); });
    for (const f of facesOf(u.ring, 6)) { k.at(f, u.y, () => { k.course(f.w, 53.2, WHITE, 0.6, 0.8); k.window(0, 39.6, 2.4, 6.6, { round: true, c: WHITE, louvre: true, pane: '#3b2f26' }); for (const s of [-1, 1]) for (const v of [0.6, 1.7]) k.stone.push(turn([[0.42, 0], [0.42, 0.4], [0.32, 0.6], [0.28, 13.4], [0.46, 14.2]], WHITE, s * (f.w / 2 - v), 38.6, 0.25, 10)); }); clocks.add(f, u.y + 49.7, 1.45, 0.3); }
    corners(k, u.ring, u.y, () => k.figure(0, 54.2, -0.3, 2.4, '#a79f88')); finish(k); }

  // Wieże mostowe: blanki, galeria herbów, królowie pod baldachimami i smukłe okna.
  { const k = new Kit(), t = get(L.bridgeOld), top = get(L.bridgeOldTop), y = t.y, east = faceTowards(t.ring, 1, 0), H = ['#a3231d', '#d8a72c', '#1f4a8a', '#ede6d2', '#2f6b3b', '#8d1a14', '#d8a72c', '#1f4a8a', '#ede6d2', '#a3231d'];
    for (const f of facesOf(t.ring, 6)) k.at(f, y, () => { const wide = f.w > 9; k.course(f.w, 9.4); k.course(f.w, 17.2); if (f.nx === east.nx) {
      for (let i = 0; i < 10; i++) k.shield(-4.05 + i * 0.9, 9.9, 0.2, 0.72, H[i]);
      for (const s of [-1, 1]) { k.figure(s * 1.35, 12.4, 0.75, 2.9, '#8c7f68', { crown: true, staff: true, canopy: true }); k.figure(s * 1.7, 20, 0.6, 2.4, '#8c7f68', { canopy: true }); k.window(s * 3.6, 12, 1.15, 4.4); k.window(s * 3.6, 18.8, 1.1, 4.4); k.pinnacle(s * 0.0 + s * 2.6, 11.6, 0.3, 6.6, 0.35); } k.figure(0, 13.6, 0.8, 2.7, '#8c7f68', { staff: true, canopy: true });
      const g = new THREE.Shape(); g.moveTo(-3, 0); g.quadraticCurveTo(-1.6, 3.4, 0, 6.2); g.quadraticCurveTo(1.6, 3.4, 3, 0); g.lineTo(2.6, 0); g.quadraticCurveTo(1.3, 3, 0, 5.4); g.quadraticCurveTo(-1.3, 3, -2.6, 0); k.stone.push(part(new THREE.ExtrudeGeometry(g, { depth: 0.3, bevelEnabled: false }), PALE, { p: [0, 11.5, 0] }));
    } else for (const s of wide ? [-2.4, 2.4] : [0]) { k.window(s, 11.4, 1.2, 4.6); k.window(s, 19, 1.1, 4.2); } });
    for (const f of facesOf(top.ring, 6)) k.at(f, y, () => { k.battlement(f.w - 1.6, 30.9, -0.2); for (let i = 0; i < 6; i++) k.window(-f.w / 2 + 1.6 + ((f.w - 3.2) * (i + 0.5)) / 6, 26.6, 0.85, 3, { frame: 0.12, pane: '#6d6250' }); });
    // Ostrołukowy przejazd na osi mostu.
    for (const f of facesOf(t.ring, 6)) if (Math.abs(f.nx) > 0.9) k.at(f, y, () => { const g = new THREE.Shape(); g.moveTo(-3.7, 0); g.lineTo(-3.7, 9.2); g.lineTo(3.7, 9.2); g.lineTo(3.7, 0); g.lineTo(3.1, 0); g.lineTo(3.1, 3.4); g.absarc(-3.1, 3.4, 6.2, 0, Math.PI / 3, false); g.absarc(3.1, 3.4, 6.2, (Math.PI * 2) / 3, Math.PI, false); g.lineTo(-3.1, 0); k.stone.push(part(new THREE.ExtrudeGeometry(g, { depth: 0.7, bevelEnabled: false, curveSegments: 12 }), STONE, { p: [0, 0, -0.72] })); });
    // Dwie strony wzdłuż drogi mają po trzy nisze, które nigdy nie doczekały się posągów; obok stoi brama.
    const q = get(L.msTower); for (const f of facesOf(q.ring, 6)) k.at(f, q.y, () => {
      k.course(f.w, 9.2); k.course(f.w, 13.4); if (Math.abs(f.nx) < 0.7) { for (const s of [-1, 1]) k.window(s * 2.2, 15, 1, 3.4, { bars: 0 }); return; }
      k.window(0, 10.2, 0.8, 1.9, { bars: 0 }); for (const s of [-1, 1]) k.window(s * 1.35, 14.3, 0.3, 1.3, { bars: 0, frame: 0.06 });
      k.niche(0, 16.2, 2.5); for (const s of [-1, 1]) { k.niche(s * 2.9, 14.8, 2.1); for (const u of [0.62, 2.2, 3.6]) k.pinnacle(s * u, u === 0.62 ? 19.6 : 17.4, 0.3, 3.4, 0.3, DARK); }
    });
    for (const [x, nx] of [[-291.5, 1], [-301.5, -1]]) k.at({ x, z: -47.4, nx, nz: 0 }, q.y, () => {
      const W = 7.4, H = 11, g = new THREE.Shape(); g.moveTo(-W / 2, 0); g.lineTo(-W / 2, H); g.lineTo(W / 2, H); g.lineTo(W / 2, 0); g.lineTo(2.75, 0); g.lineTo(2.75, 4.2); g.quadraticCurveTo(2.5, 6.9, 0, 8.3); g.quadraticCurveTo(-2.5, 6.9, -2.75, 4.2); g.lineTo(-2.75, 0); g.closePath();
      k.stone.push(part(new THREE.ExtrudeGeometry(g, { depth: 0.9, bevelEnabled: false, curveSegments: 10 }), STONE, { p: [0, 0, -0.5] })); for (let i = 0; i < 5; i++) k.stone.push(box(0.85, 0.95, 0.7, STONE, -W / 2 + 0.45 + i * 1.62, H, 0)); k.stone.push(box(W, 0.2, 1.15, DARK, 0, H - 0.1, 0));
    });
    const m = get(L.bridgeSmall); for (const f of facesOf(m.ring, 6)) k.at(f, m.y, () => { k.battlement(f.w - 1.6, 28.9, -0.2); k.course(f.w, 25.5); for (let i = 0; i < 6; i++) k.window(-f.w / 2 + 1.5 + ((f.w - 3) * (i + 0.5)) / 6, 26.1, 0.8, 2.2, { frame: 0.12, pane: '#6d6250' }); });
    finish(k); }

  // Południowa wieża katedry: złota krata, zegar i galeria. Narożniki z wieżyczek na mapie.
  { const k = new Kit(), i = city.buildings.findIndex((b) => /Velká jižní věž/.test(b.n ?? '')), y = bases[i], c: P2[] = [[-763.5, -434.9], [-752.1, -439.3], [-747.7, -428], [-758.8, -423.6]];
    for (const f of facesOf(c, 6)) { const g = { ...f, x: f.x + f.nx * 0.6, z: f.z + f.nz * 0.6 }; k.at(g, y, () => { k.rail(f.w, 45.2, 1.1, 1.5); k.window(0, 47, 3.4, 11.5, { bars: 2, frame: 0.6, louvre: true, pane: '#3d3024' }); k.course(f.w, 60.6, PALE, 0.5, 0.9); k.rail(f.w, 62, 0.7, 1.5); for (const u of [-1, 1]) k.pinnacle(u * 3.4, 46, 0.6, 12, 0.8); });
      if (f.nz > 0.5) { const q = faceTowards(get(L.vitSouth).ring, 0, 1, 8); k.at(q, y, () => { k.window(0, 17, 4.6, 15, { bars: 3, frame: 0.8 }); for (let u = -4; u <= 4; u++) k.gold.push(box(0.05, 11, 0.05, '#ffffff', u * 0.5, 17.2, 0.32)); for (let h = 0; h < 21; h++) k.gold.push(box(4.4, 0.05, 0.05, '#ffffff', 0, 17.5 + h * 0.52, 0.32)); }); k.at(q, y, () => { k.course(q.w, 34.5); k.rail(q.w, 35.2, 0.4, 1.3); }); clocks.add(q, y + 42.25, 2.12, 0.2, 'h'); clocks.add(q, y + 37.95, 1.92, 0.2, 'm'); } }
    finish(k); }
  return { object, update: (t) => clocks.update(t) };
}
