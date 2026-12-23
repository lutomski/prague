import * as THREE from 'three';
import type { Materials } from '../world/materials.ts';
import { merge, part } from '../world/parts.ts';

export interface Clock { h: number; m: number; s: number }
const FORMAT = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Prague', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
export function pragueTime(d = new Date()): Clock {
  const p = Object.fromEntries(FORMAT.formatToParts(d).map((x) => [x.type, Number(x.value)]));
  return { h: p.hour, m: p.minute, s: p.second };
}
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

function astronomical(g: CanvasRenderingContext2D) {
  disc(g, 512, '#17171b');
  g.save(); g.beginPath(); g.arc(0, 0, 400, 0, 6.3); g.clip();
  disc(g, 400, '#2f6fa8'); disc(g, 330, '#c96a33', 0, 300); disc(g, 270, '#15161c', 0, 330); disc(g, 150, '#3f86bd'); disc(g, 92, '#2c5d3c'); disc(g, 60, '#c9b98a', 12, -8);
  for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(0, 420 - i * 20, 520 - i * 46, 0, 6.3); g.lineWidth = 2.5; g.strokeStyle = '#d9b354'; g.stroke(); }
  g.restore();
  ring(g, 402, 8, '#dcb452'); ring(g, 495, 10, '#dcb452');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 24; i++) {
    g.save(); g.rotate(((i + 1) / 24) * Math.PI * 2 + Math.PI); g.translate(0, -360); g.font = '600 46px Georgia'; g.fillStyle = '#e7c469'; g.fillText(ROMAN[i % 12], 0, 0); g.restore();
    g.save(); g.rotate((i / 24) * Math.PI * 2 + 0.4); g.translate(0, -449); g.font = '700 52px "Old English Text MT", Georgia'; g.fillStyle = '#e3bd5d'; g.fillText(String(i + 1), 0, 0); g.restore();
  }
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
export function createOrloj(mat: Materials): { object: THREE.Group; update(t: Clock): void } {
  const o = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: '#e2b04a', metalness: 0.9, roughness: 0.28 }), B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), S = '#b9ae99', D = '#8f8675';
  const parts = [part(B(4.3, 10.6, 0.7), S, { p: [0, 5.3, 0] }), part(B(4.8, 0.35, 1.1), S, { p: [0, 2.05, 0.1] }), part(B(4.8, 0.35, 1.1), S, { p: [0, 5.2, 0.1] }), part(B(4.8, 0.3, 1.1), S, { p: [0, 8.65, 0.1] }), part(B(4.7, 0.5, 1.0), D, { p: [0, 0.25, 0.1] })];
  for (const x of [-2.2, 2.2]) { for (const [y, h] of [[3.6, 2.9], [6.95, 3.2]]) parts.push(part(new THREE.CylinderGeometry(0.14, 0.17, h, 10), S, { p: [x, y, 0.5] })); parts.push(part(new THREE.ConeGeometry(0.3, 2.4, 6), S, { p: [x, 11.7, 0.2] }), part(new THREE.SphereGeometry(0.14, 8, 6), S, { p: [x, 12.95, 0.2] })); }
  for (const y of [3.0, 6.0]) for (const x of [-1.95, 1.95]) for (const k of [-0.18, 0.2]) parts.push(part(new THREE.CapsuleGeometry(0.1, 0.42, 3, 8), k > 0 ? '#7a4a34' : '#c0b398', { p: [x + k, y, 0.62] }), part(new THREE.SphereGeometry(0.075, 8, 6), '#c79f7e', { p: [x + k, y + 0.42, 0.62] }));
  for (const x of [-0.75, 0.75]) parts.push(part(B(0.72, 0.95, 0.06), '#2b4a78', { p: [x, 9.55, 0.36] }), part(B(0.9, 0.12, 0.2), S, { p: [x, 10.12, 0.4] }));
  parts.push(part(new THREE.CylinderGeometry(0.02, 2.9, 1.7, 4, 1).rotateY(Math.PI / 4), '#5c6068', { p: [0, 11.4, 0], s: [1, 1, 0.3] }));
  const body = new THREE.Mesh(merge(parts), mat.trim); body.castShadow = body.receiveShadow = true;
  const face = (m: THREE.Material, r: number, y: number) => { const q = new THREE.Mesh(new THREE.CircleGeometry(r, 64), m); q.position.set(0, y, 0.41); const t = new THREE.Mesh(new THREE.TorusGeometry(r + 0.05, 0.085, 10, 64), gold); t.position.copy(q.position); t.castShadow = true; o.add(q, t); return q; };
  face(dial(astronomical), 1.48, 6.95); face(dial(calendar), 1.32, 3.62);
  const hand = new THREE.Group(), zod = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 8, 48), gold);
  hand.position.set(0, 6.95, 0.5); hand.add(new THREE.Mesh(merge([part(B(0.045, 1.45, 0.03), '#ffffff', { p: [0, 0.5, 0] }), part(new THREE.SphereGeometry(0.09, 12, 8), '#ffffff', { p: [0, 1.28, 0], s: [1, 1.5, 0.4] }), part(new THREE.SphereGeometry(0.12, 16, 10), '#ffffff', { p: [0, 0.85, 0.02], s: [1, 1, 0.5] })]), gold));
  const arm = new THREE.Group(); arm.position.set(0, 6.95, 0.46); zod.position.y = 0.32; arm.add(zod);
  o.add(body, hand, arm); o.scale.setScalar(1.3);
  const cock = new THREE.Mesh(merge([part(new THREE.SphereGeometry(0.16, 10, 8), '#ffffff', { p: [0, 10.9, 0.5], s: [1.3, 1, 0.6] }), part(new THREE.ConeGeometry(0.13, 0.35, 8), '#ffffff', { p: [-0.24, 11.02, 0.5], r: [0, 0, 0.9] }), part(new THREE.SphereGeometry(0.08, 8, 6), '#ffffff', { p: [0.2, 11.1, 0.5] })]), gold); o.add(cock);
  return { object: o, update(t: Clock) { const a = clockAngles(t); hand.rotation.z = a.hand; arm.rotation.z = a.zodiac; } };
}
