import * as THREE from 'three';
import type { Materials } from '../world/materials.ts';
import { merge, part } from '../world/parts.ts';
import { Kit } from './details.ts';
import { APOSTLES, Hour } from './orlojHour.ts';
import type { Cue } from './orlojHour.ts';

export interface Clock { h: number; m: number; s: number }
const FORMAT = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Prague', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
export function pragueTime(d = new Date()): Clock {
  const p = Object.fromEntries(FORMAT.formatToParts(d).map((x) => [x.type, Number(x.value)]));
  return { h: p.hour, m: p.minute, s: p.second };
}
/** Orloja nie przestawia się na czas letni, a w grze zawsze jest lato. */
export const withoutSummerTime = (t: Clock): Clock => ({ ...t, h: (t.h + 23) % 24 });
/** Złota ręka okrąża tarczę raz na dobę; XII w południe jest u góry. Kąt dodatni to obrót w lewo. */
export function clockAngles(t: Clock): { hand: number; zodiac: number } {
  const day = (t.h + t.m / 60 + t.s / 3600) / 24, hand = -(day - 0.5) * Math.PI * 2;
  return { hand: Object.is(hand, -0) ? 0 : hand, zodiac: hand * 1.0027 + 0.6 };
}
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

function dial(draw: (g: CanvasRenderingContext2D) => void): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d')!; g.translate(512, 512); draw(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, metalness: 0.15 });
}
const ring = (g: CanvasRenderingContext2D, r: number, w: number, c: string) => { g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
const disc = (g: CanvasRenderingContext2D, r: number, c: string, x = 0, y = 0) => { g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fillStyle = c; g.fill(); };

/** Tarcza: dzień, zorza i noc, złote łuki godzin nierównych, rzymskie cyfry i pierścień czasu staroczeskiego. */
function astronomical(g: CanvasRenderingContext2D) {
  disc(g, 512, '#4a4c50'); g.save(); g.beginPath(); g.arc(0, 0, 412, 0, 6.3); g.clip();
  const day = g.createRadialGradient(0, -40, 60, 0, 0, 412); day.addColorStop(0, '#7fa9b4'); day.addColorStop(1, '#a9bdb0'); g.fillStyle = day; g.fillRect(-512, -512, 1024, 1024);
  disc(g, 330, '#c8842f', 0, 262); disc(g, 236, '#191b22', 0, 262); disc(g, 158, '#4f8793'); disc(g, 112, '#2d5f74'); g.fillStyle = '#7f8f63'; for (const [x, y, a, b] of [[-28, -30, 46, 30], [32, -12, 34, 44], [-8, 42, 40, 22]]) { g.beginPath(); g.ellipse(x, y, a, b, 0.4, 0, 7); g.fill(); }
  g.strokeStyle = '#e2bb58'; g.lineWidth = 3; for (let i = 1; i < 12; i++) { const a = Math.PI * (i / 12), x = -Math.cos(a) * 412, q = -Math.cos(a) * 158; g.beginPath(); g.moveTo(x, -Math.sin(a) * 60 + 130); g.quadraticCurveTo(x * 0.72, -Math.sin(a) * 250 - 20, q, -Math.sin(a) * 158); g.stroke(); }
  for (const [r, y] of [[158, 0], [330, 262], [236, 262], [262, -60]]) { g.beginPath(); g.arc(0, y, r, 0, 6.3); g.stroke(); } g.restore();
  g.fillStyle = '#3a2410'; g.font = 'italic 600 30px Georgia'; g.textAlign = 'center'; for (const [t, x, y, a] of [['ORTVS', -300, 40, -1.1], ['AVRORA', -262, 150, -0.95], ['OCCASVS', 300, 40, 1.1], ['CREPVSCVLVM', 262, 160, 0.95]] as const) { g.save(); g.translate(x, y); g.rotate(a); g.fillText(t, 0, 0, 150); g.restore(); }
  ring(g, 414, 9, '#e2bb58'); ring(g, 505, 12, '#e2bb58'); ring(g, 330, 3, '#e2bb58'); g.textBaseline = 'middle';
  for (let i = 0; i < 24; i++) {
    g.save(); g.rotate(((i + 1) / 24) * Math.PI * 2 + Math.PI); g.translate(0, -372); g.font = '700 50px Georgia'; g.lineWidth = 5; g.strokeStyle = 'rgba(20,20,24,0.65)'; g.strokeText(ROMAN[i % 12], 0, 0); g.fillStyle = '#f0cb6a'; g.fillText(ROMAN[i % 12], 0, 0); g.restore();
    g.save(); g.rotate((i / 24) * Math.PI * 2 + 0.4); g.fillStyle = '#26282c'; g.fillRect(-52, -498, 104, 78); g.translate(0, -459); g.font = '700 58px "Old English Text MT", "Luminari", Georgia'; g.fillStyle = '#efc863'; g.fillText(String(i + 1), 0, 0); g.restore();
  }
}
/** Pierścień zodiaku: znaki na ciemnym tle i podziałka dni. */
function zodiacRing(g: CanvasRenderingContext2D) {
  disc(g, 512, '#e2bb58'); disc(g, 496, '#2a2d34'); for (let i = 0; i < 72; i++) { g.save(); g.rotate((i / 72) * Math.PI * 2); g.fillStyle = '#efc863'; g.fillRect(-3, -496, 6, 52); g.restore(); } ring(g, 444, 8, '#efc863'); ring(g, 345, 12, '#efc863');
  g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 12; i++) { g.save(); g.rotate((i / 12) * Math.PI * 2); g.fillStyle = '#efc863'; g.fillRect(-4, -444, 8, 96); g.rotate(Math.PI / 12); g.font = '84px "Apple Symbols", "Segoe UI Symbol", "DejaVu Sans", serif'; g.fillText(`${'♈♉♊♋♌♍♎♏♐♑♒♓'[i]}\uFE0E`, 0, -394); g.restore(); }
}
function calendar(g: CanvasRenderingContext2D) {
  disc(g, 512, '#b78f3b'); disc(g, 490, '#e6d9b4');
  for (let i = 0; i < 365; i++) { g.save(); g.rotate((i / 365) * 6.2832); g.fillStyle = i % 7 ? '#5a4a30' : '#a03020'; g.fillRect(-1.2, -486, 2.4, 40); g.restore(); }
  ring(g, 440, 8, '#b78f3b');
  const T = ['#6f8f5a', '#a86b3e', '#4f79a0', '#b89a4a'];
  for (let i = 0; i < 12; i++) {
    g.save(); g.rotate((i / 12) * 6.2832); disc(g, 92, '#c49a45', 0, -330); disc(g, 82, '#cfe0e6', 0, -330);
    g.save(); g.beginPath(); g.arc(0, -330, 82, 0, 6.3); g.clip(); g.fillStyle = T[i % 4]; g.fillRect(-90, -318, 180, 90); g.fillStyle = '#7a5a3a'; g.fillRect(-14, -350, 24, 60); disc(g, 13, '#e2bd96', -2, -362); g.fillStyle = '#8b2f26'; g.fillRect(24, -330, 34, 34); g.restore();
    disc(g, 42, '#c49a45', 0, -190); disc(g, 36, '#2f5f8a', 0, -190); g.fillStyle = '#e8cb74'; g.font = '40px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♈♉♊♋♌♍♎♏♐♑♒♓'[i], 0, -188); g.restore();
  }
  disc(g, 118, '#c49a45'); disc(g, 106, '#8b2f26'); g.fillStyle = '#e6d9b4'; g.fillRect(-52, -30, 104, 66); for (const x of [-52, -12, 28]) g.fillRect(x, -66, 26, 60);
}

/** Orloj na południowej ścianie wieży ratusza; lokalne +Z patrzy na widza. */
export function createOrloj(mat: Materials): { object: THREE.Group; update(t: Clock): void; hour: Hour; play(dt: number): Cue[] } {
  const o = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: '#e2b04a', metalness: 0.9, roughness: 0.28 }), plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), k = new Kit(), hour = new Hour(), heads: THREE.Group[] = [], cock: THREE.Group[] = [], moving: { x: number; y: number; z: number; g: THREE.BufferGeometry[]; m: THREE.Material; to: THREE.Group[] }[] = [], S = '#a89d88', D = '#7c7363', L = '#bdb29c';
  const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, r?: [number, number, number]) => part(new THREE.BoxGeometry(w, h, d), c, { p: [x, y + h / 2, z], r });
  k.at({ x: 0, z: 0, nx: 0, nz: 1 }, 0, () => {
    k.stone.push(box(4.3, 10.4, 0.7, S, 0, 0, 0), box(4.9, 0.5, 1.15, D, 0, 0, 0.1)); for (const [y, w] of [[1.85, 4.8], [5.2, 4.9], [8.62, 4.9], [10.3, 4.6]] as const) k.stone.push(box(w, 0.16, 1.0, S, 0, y, 0.1), box(w + 0.16, 0.12, 1.16, L, 0, y + 0.16, 0.1), box(w - 0.1, 0.1, 0.85, D, 0, y - 0.1, 0.1));
    // Wiązki służek po bokach i pinakle nad nimi.
    for (const x of [-2.2, 2.2]) { for (const [y, h] of [[0.5, 1.3], [2.15, 2.95], [5.5, 3.05]] as const) for (const q of [-0.16, 0, 0.16]) k.stone.push(part(new THREE.CylinderGeometry(q ? 0.06 : 0.1, q ? 0.06 : 0.1, h, 8), q ? S : L, { p: [x + q, y + h / 2, q ? 0.42 : 0.52] })); k.pinnacle(x, 8.9, 0.35, 4.2, 0.36, S); k.pinnacle(x * 0.82, 8.9, 0.42, 2.7, 0.22, L); }
    // Płaskorzeźbione archiwolty: liście i zwierzęta wokół tarcz.
    for (const [y, r] of [[6.95, 1.48], [3.62, 1.32]] as const) { k.stone.push(part(new THREE.TorusGeometry(r + 0.24, 0.09, 8, 48), L, { p: [0, y, 0.42] })); for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, R = r + 0.25; k.stone.push(part(new THREE.SphereGeometry(i % 7 ? 0.075 : 0.15, 7, 5), i % 7 ? L : D, { p: [Math.cos(a) * R, y + Math.sin(a) * R, 0.5], r: [0, 0, a], s: [0.8, 1.5, 0.9] })); } }
    // Cztery pary figur: przy górnej tarczy Próżność, Chciwość, Śmierć i Turek, niżej kronikarz, anioł, astronom i filozof.
    const people: [number, number, string, string][] = [[-2.02, 6.15, '#345f45', '#c79f7e'], [-1.66, 6.15, '#6b4a2c', '#c79f7e'], [1.66, 6.15, '#d8cfb4', '#e6dfc8'], [2.02, 6.15, '#8c3327', '#a87a58'], [-2.02, 2.75, '#5a4632', '#c79f7e'], [-1.66, 2.75, '#b8973f', '#d4b08e'], [1.66, 2.75, '#36546e', '#c79f7e'], [2.02, 2.75, '#6e2f2a', '#c79f7e']];
    people.forEach(([x, y, c, skin], i) => { const h = 1.15, q = h / 1.8, z = 0.66, bones = i === 2, nods = i < 4 && !bones, head: THREE.BufferGeometry[] = nods ? [] : k.plain; k.plain.push(part(new THREE.LatheGeometry([[0, 0], [0.24, 0], [0.22, 0.3], [0.17, 0.85], [0.22, 1.25], [0.17, 1.42], [0.06, 1.5]].map(([a, b]) => new THREE.Vector2(a * q * (bones ? 0.62 : 1), b * q)), 10), c, { p: [x, y, z] })); head.push(part(new THREE.SphereGeometry(0.13 * q, 10, 8), skin, { p: [x, y + 1.63 * q, z], s: [0.9, 1.15, 1] }));
      for (const s of bones ? [-1] : [-1, 1]) k.plain.push(part(new THREE.CapsuleGeometry((bones ? 0.03 : 0.055) * q, 0.45 * q, 3, 6), c, { p: [x + s * 0.2 * q, y + 1.1 * q, z + 0.12 * q], r: [-0.9, 0, s * 0.3] }), part(new THREE.SphereGeometry(0.05 * q, 6, 5), skin, { p: [x + s * 0.24 * q, y + 0.98 * q, z + 0.34 * q] }));
      if (!bones) head.push(part(new THREE.CylinderGeometry(0.1 * q, 0.16 * q, 0.16 * q, 10), i % 2 ? '#3b2a20' : c, { p: [x, y + 1.78 * q, z] })); if (bones) { for (let r = 0; r < 4; r++) k.plain.push(box(0.26 * q, 0.02, 0.2 * q, '#5a5344', x, y + (0.9 + r * 0.12) * q, z + 0.02)); }
      if (nods) moving.push({ x, y: y + 1.5 * q, z, g: head, m: plain, to: heads }); if (i === 0) k.gold.push(part(new THREE.CircleGeometry(0.11 * q, 14), '#ffffff', { p: [x - 0.24 * q, y + 1.2 * q, z + 0.4 * q] }));
      k.stone.push(part(new THREE.CylinderGeometry(0.17, 0.07, 0.26, 8), L, { p: [x, y - 0.13, z - 0.04] }), part(new THREE.CylinderGeometry(0.2, 0.18, 0.16, 6), L, { p: [x, y + h + 0.24, z - 0.04] }), part(new THREE.ConeGeometry(0.16, 0.5, 6), S, { p: [x, y + h + 0.56, z - 0.04] })); });
    // Okienka apostołów, anioł między nimi i złoty kogut.
    k.figure(0, 8.98, 0.55, 1.05, L); for (const s of [-1, 1]) k.stone.push(part(new THREE.SphereGeometry(0.2, 8, 6), L, { p: [s * 0.25, 9.65, 0.42], r: [0, 0, s * -0.5], s: [0.45, 1.5, 0.3] })); moving.push({ x: 0, y: 10.66, z: 0.55, m: gold, to: cock, g: [part(new THREE.SphereGeometry(0.13, 10, 8), '#ffffff', { p: [0, 10.74, 0.55], s: [1.3, 1, 0.6] }), part(new THREE.CylinderGeometry(0.045, 0.08, 0.2, 8), '#ffffff', { p: [0.13, 10.86, 0.55], r: [0, 0, -0.4] }), part(new THREE.SphereGeometry(0.065, 8, 6), '#ffffff', { p: [0.17, 10.98, 0.55] }), part(new THREE.ConeGeometry(0.025, 0.09, 6), '#ffffff', { p: [0.26, 10.98, 0.55], r: [0, 0, -1.57] }), ...[0, 1, 2].map((i) => part(new THREE.SphereGeometry(0.028, 6, 5), '#ffffff', { p: [0.12 + i * 0.04, 11.06 - Math.abs(i - 1) * 0.015, 0.55] })), ...[0, 1, 2, 3].map((i) => part(new THREE.TorusGeometry(0.13 + i * 0.03, 0.018, 6, 10, 1.9), '#ffffff', { p: [-0.2, 10.74, 0.55 + (i - 1.5) * 0.025], r: [0, 0, 1.2] }))] });
    for (let i = -8; i <= 8; i++) k.stone.push(part(new THREE.SphereGeometry(0.08, 6, 5), L, { p: [i * 0.26, 10.62, 0.5], s: [0.8, 1.4, 0.8] }));
    k.plain.push(part(new THREE.CylinderGeometry(0.02, 3, 1.9, 4, 1).rotateY(Math.PI / 4), '#3c3f45', { p: [0, 11.5, 0], s: [1, 1, 0.3] }));
    // Drzwi i ławy w przyziemiu.
  });
  // Okna i drzwi przed licem muru; wnętrze okien jest ciemne, zasłaniają je ruchome okiennice.
  k.at({ x: 0, z: 0.34, nx: 0, nz: 1 }, 0, () => { k.window(0, 0.5, 0.7, 1.15, { c: L, pane: '#3a281b', frame: 0.1 }); for (const x of [-0.85, 0.85]) k.window(x, 8.98, 0.62, 1.05, { round: true, c: L, pane: '#0d0c10', frame: 0.1 }); });
  for (const [l, m] of [[k.stone, mat.trim], [k.plain, plain], [k.gold, gold]] as const) { const q = new THREE.Mesh(merge(l), m); q.castShadow = q.receiveShadow = true; o.add(q); }
  // Ruchome części: osobne siatki, każda obraca się wokół własnego zawiasu.
  const hinge = (x: number, y: number, z: number, g: THREE.BufferGeometry[], m: THREE.Material) => { const q = new THREE.Group(), a = new THREE.Mesh(merge(g.map((e) => e.translate(-x, -y, -z))), m); q.position.set(x, y, z); a.castShadow = true; q.add(a); o.add(q); return q; };
  for (const p of moving) p.to.push(hinge(p.x, p.y, p.z, p.g, p.m));
  const Q = 1.15 / 1.8, DX = 1.66, DY = 6.15, bone = '#e6dfc8', death = hinge(DX + 0.13 * Q, DY + 1.36 * Q, 0.7, [part(new THREE.CapsuleGeometry(0.03 * Q, 0.36 * Q, 3, 6), bone, { p: [DX + 0.2 * Q, DY + 1.3 * Q, 0.8], r: [-1.1, 0, 0.25] }), part(new THREE.SphereGeometry(0.05 * Q, 6, 5), bone, { p: [DX + 0.25 * Q, DY + 1.22 * Q, 0.93] }), box(0.012, 0.42, 0.012, '#8a7a55', DX + 0.25 * Q, DY + 1.22 * Q - 0.36, 0.93), part(new THREE.ConeGeometry(0.075, 0.14, 12), '#d8a845', { p: [DX + 0.25 * Q, DY + 1.22 * Q - 0.4, 0.93] })], plain);
  const pane = new THREE.Shape(); pane.moveTo(0, 0); pane.lineTo(0.62, 0); pane.lineTo(0.62, 0.74); pane.absarc(0.31, 0.74, 0.31, 0, Math.PI, false); pane.lineTo(0, 0);
  const shutters = [-1, 1].map((s) => { const g = new THREE.Group(), edge = s * (0.85 + 0.31), at = (x: number) => (s > 0 ? x - 0.62 : x); g.position.set(edge, 8.98, 0.45); g.add(new THREE.Mesh(merge([part(new THREE.ShapeGeometry(pane, 10), '#27406b', { p: [at(0), 0, 0] })]), plain), new THREE.Mesh(merge([box(0.03, 1.0, 0.03, '#ffffff', at(0.31), 0.02, 0.01), ...[0.24, 0.48, 0.72].map((y) => box(0.58, 0.025, 0.03, '#ffffff', at(0.31), y, 0.01))]), gold)); o.add(g); return g; });
  // Apostołowie: popiersia w różnych szatach, ze złotą aureolą i własnym atrybutem.
  const ROBE = ['#7b2f2a', '#2f5674', '#8a6a2c', '#4b6b3e', '#5e3f6b', '#a05a34', '#34665f', '#8e8468', '#6d2f49', '#3e4a7a', '#94753e', '#56613a'], HAIR = ['#cfc6b4', '#5a3a24', '#2e221a', '#8a5a34'];
  const apostles = Array.from({ length: APOSTLES }, (_, i) => {
    const g = new THREE.Group(), v = (a: number, b: number) => new THREE.Vector2(a, b), hair = HAIR[i % 4], s = i % 2 ? 1 : -1, tool = i % 4 === 0 ? [box(0.025, 0.62, 0.025, '#d8a845', s * 0.17, 0.12, 0.14), box(0.13, 0.03, 0.025, '#d8a845', s * 0.17, 0.62, 0.14)] : i % 4 === 1 ? [box(0.15, 0.2, 0.05, '#6b2f22', s * 0.12, 0.34, 0.17, [0.2, 0, 0.1])] : i % 4 === 2 ? [part(new THREE.CylinderGeometry(0.013, 0.013, 0.8, 6), '#7a5a38', { p: [s * 0.19, 0.46, 0.13] })] : [box(0.03, 0.5, 0.012, '#b9bcc0', s * 0.17, 0.3, 0.15), box(0.13, 0.03, 0.03, '#d8a845', s * 0.17, 0.32, 0.15)];
    const m = new THREE.Mesh(merge([part(new THREE.LatheGeometry([v(0, 0), v(0.2, 0), v(0.17, 0.3), v(0.2, 0.52), v(0.13, 0.62), v(0.05, 0.66), v(0.05, 0.7)], 12), ROBE[i], { s: [1, 1, 0.75] }), part(new THREE.SphereGeometry(0.095, 12, 9), '#d2a988', { p: [0, 0.77, 0.02], s: [0.88, 1.12, 0.95] }), part(new THREE.SphereGeometry(0.102, 12, 9), hair, { p: [0, 0.795, -0.012], s: [0.95, 1.05, 0.95] }), ...(i % 3 ? [part(new THREE.SphereGeometry(0.065, 9, 7), hair, { p: [0, 0.7, 0.06], s: [0.95, 1.3, 0.7] })] : []), part(new THREE.CapsuleGeometry(0.04, 0.2, 3, 7), ROBE[i], { p: [s * 0.15, 0.42, 0.1], r: [-0.9, 0, s * 0.3] }), part(new THREE.SphereGeometry(0.035, 7, 6), '#d2a988', { p: [s * 0.17, 0.38, 0.19] }), ...tool]), plain);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 6, 24), gold); halo.position.set(0, 0.8, -0.05); g.add(m, halo); g.position.set((i % 2 ? 1 : -1) * 0.85, 8.99, 0.1); g.visible = false; o.add(g); return g;
  });
  const face = (m: THREE.Material, r: number, y: number) => { const q = new THREE.Mesh(new THREE.CircleGeometry(r, 72), m), t = new THREE.Mesh(new THREE.TorusGeometry(r + 0.04, 0.06, 10, 72), gold); q.position.set(0, y, 0.41); t.position.set(0, y, 0.43); o.add(q, t); };
  face(dial(astronomical), 1.48, 6.95); face(dial(calendar), 1.32, 3.62);
  // Zodiak krąży mimośrodowo; słońce i ręka na jednym ramieniu, księżyc na drugim.
  const arm = new THREE.Group(), zod = new THREE.Mesh(new THREE.RingGeometry(0.575, 0.86, 64), dial(zodiacRing)), hand = new THREE.Group(), moon = new THREE.Group(); zod.position.y = 0.34; const uv = zod.geometry.getAttribute('uv'), pos = zod.geometry.getAttribute('position'); for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + pos.getX(i) / 1.72, 0.5 + pos.getY(i) / 1.72);
  arm.position.set(0, 6.95, 0.45); arm.add(zod); hand.position.set(0, 6.95, 0.5); moon.position.set(0, 6.95, 0.48);
  hand.add(new THREE.Mesh(merge([box(0.035, 1.62, 0.025, '#ffffff', 0, -0.32, 0), part(new THREE.SphereGeometry(0.075, 10, 8), '#ffffff', { p: [0, 1.3, 0], s: [1, 1.4, 0.4] }), ...[-0.05, 0, 0.05].map((x) => box(0.02, 0.13, 0.02, '#ffffff', x, 1.36, 0)), part(new THREE.SphereGeometry(0.1, 14, 10), '#ffffff', { p: [0, 0.86, 0.03], s: [1, 1, 0.5] }), ...Array.from({ length: 16 }, (_, i) => part(new THREE.ConeGeometry(0.022, i % 2 ? 0.11 : 0.16, 4), '#ffffff', { p: [Math.sin((i / 16) * 6.283) * 0.16, 0.86 + Math.cos((i / 16) * 6.283) * 0.16, 0.03], r: [0, 0, -(i / 16) * 6.283] })), part(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 14), '#ffffff', { r: [Math.PI / 2, 0, 0] })]), gold));
  moon.add(new THREE.Mesh(merge([box(0.025, 1.0, 0.02, '#2c2e33', 0, -0.1, 0), part(new THREE.SphereGeometry(0.085, 14, 10, 0, Math.PI), '#e8e4d6', { p: [0, 0.8, 0.03] }), part(new THREE.SphereGeometry(0.085, 14, 10, Math.PI, Math.PI), '#17181c', { p: [0, 0.8, 0.03] })]), plain));
  o.add(arm, moon, hand); o.scale.setScalar(1.3);
  return { object: o, hour, play(dt: number) {
    const cues = hour.step(dt), s = hour.pose(); shutters.forEach((g) => { g.scale.x = Math.max(0.04, 1 - s.doors); }); death.rotation.x = s.arm * 0.32; heads.forEach((g, i) => { g.rotation.z = s.heads * (i === 1 ? -0.24 : 0.24); }); for (const g of cock) { g.rotation.z = s.crow * 0.38; g.position.y = 10.66 + s.crow * 0.06; }
    apostles.forEach((g, i) => { const k = s.apostles[i], side = i % 2 ? 1 : -1; g.visible = k > 0.01; g.position.z = 0.1 + k * 0.42; g.rotation.y = (1 - k) * side * 1.1; }); return cues;
  }, update(t: Clock) { const a = clockAngles(withoutSummerTime(t)); hand.rotation.z = a.hand; arm.rotation.z = a.zodiac; moon.rotation.z = a.hand * 0.966 + 2.1; } };
}
