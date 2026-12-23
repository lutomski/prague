import * as THREE from 'three';
import { rng } from '../data/geo.ts';
import { merge, part } from '../world/parts.ts';
import { LAMPLIGHT } from '../world/lamplight.ts';
import type { Venue } from './venues.ts';

/** Szyldy z prawdziwymi nazwami lokali i markizy nad witrynami. Wszystkie napisy leżą w jednej teksturze. */
const COLS = 10, W = 384, H = 48, CHUNK = 170;
const STYLES = [['#1d3327', '#e6c982'], ['#5e1716', '#f0ddb0'], ['#18243a', '#e9d9ae'], ['#1a1816', '#d9b25e'], ['#ece3cd', '#54201b'], ['#3a261a', '#ecd6a4']] as const;
const FONTS = { restaurant: "600 33px Georgia, 'Times New Roman', serif", cafe: "italic 34px Georgia, 'Times New Roman', serif", pub: "700 31px 'Avenir Next', 'Segoe UI', Arial, sans-serif" };

export function createSigns(venues: Venue[]): THREE.Group {
  const object = new THREE.Group(), rows = Math.ceil(venues.length / COLS), c = document.createElement('canvas'), r = rng(41); c.width = COLS * W; c.height = Math.max(1, rows) * H;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const share = venues.map((v, i) => { g.font = FONTS[v.kind]; const x = (i % COLS) * W + W / 2, y = Math.floor(i / COLS) * H + H / 2 + 1, w = Math.min(W - 14, g.measureText(v.name).width); g.fillText(v.name, x, y, W - 14); return (w + 14) / W; });
  // Wystarczy jeden kanał: ile napisu jest w danym punkcie.
  const px = g.getImageData(0, 0, c.width, c.height).data, mono = new Uint8Array(c.width * c.height); for (let i = 0; i < mono.length; i++) mono[i] = px[i * 4];
  const text = new THREE.DataTexture(mono, c.width, c.height, THREE.RedFormat); text.minFilter = THREE.LinearMipmapLinearFilter; text.magFilter = THREE.LinearFilter; text.generateMipmaps = true; text.anisotropy = 8; text.unpackAlignment = 1; text.needsUpdate = true;
  const ink = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
  ink.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uText: { value: text }, uDark: LAMPLIGHT.uLamps });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aInk; varying vec3 vInk; varying vec2 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvInk = aInk; vT = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uText; uniform float uDark; varying vec3 vInk; varying vec2 vT;')
      .replace('#include <color_fragment>', 'float letter = smoothstep(0.25, 0.75, texture2D(uText, vT).r); diffuseColor.rgb = mix(vColor.rgb, vInk, letter); totalEmissiveRadiance += (vInk * letter * 0.55 + vColor.rgb * 0.05) * uDark;');
  };
  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide });
  const chunks = new Map<string, { boards: THREE.BufferGeometry[]; awnings: THREE.BufferGeometry[]; pos: number[]; nor: number[]; uv: number[]; col: number[]; ink: number[]; idx: number[] }>();
  venues.forEach((v, i) => {
    const key = `${Math.floor(v.x / CHUNK)},${Math.floor(v.z / CHUNK)}`, q = chunks.get(key) ?? chunks.set(key, { boards: [], awnings: [], pos: [], nor: [], uv: [], col: [], ink: [], idx: [] }).get(key)!;
    const [bg, fg] = STYLES[Math.floor(r() * STYLES.length)], w = Math.min(share[i] * 3.5, v.len - 0.3, 3.5), h = Math.min(0.44, (w / share[i] / 8) * 1.06), yaw = Math.atan2(v.nx, v.nz), out = 0.17;
    const place = new THREE.Matrix4().makeRotationY(yaw).setPosition(v.x, v.y + v.lift, v.z);
    q.boards.push(merge([part(new THREE.BoxGeometry(w + 0.14, h + 0.12, 0.1), fg, { p: [0, 0, out - 0.07] }), part(new THREE.BoxGeometry(w + 0.07, h + 0.06, 0.1), bg, { p: [0, 0, out - 0.055] })]).applyMatrix4(place));
    const base = q.pos.length / 3, u0 = ((i % COLS) + 0.5 - share[i] / 2) / COLS, u1 = ((i % COLS) + 0.5 + share[i] / 2) / COLS, v0 = Math.floor(i / COLS) / rows, v1 = (Math.floor(i / COLS) + 1) / rows, a = new THREE.Color(bg), b = new THREE.Color(fg), p = new THREE.Vector3();
    for (const [x, y, s, t] of [[-1, -1, u0, v1], [1, -1, u1, v1], [1, 1, u1, v0], [-1, 1, u0, v0]]) { p.set((x * w) / 2, (y * h) / 2, out).applyMatrix4(place); q.pos.push(p.x, p.y, p.z); q.nor.push(v.nx, 0, v.nz); q.uv.push(s, t); q.col.push(a.r, a.g, a.b); q.ink.push(b.r, b.g, b.b); }
    q.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    if (!v.garden && r() < 0.45) return;
    // Markiza w pasy pod szyldem: skośny płat i falbana.
    const n = Math.max(5, Math.round((w + 0.8) / 0.32)) | 1, step = (w + 0.8) / n, light = '#efe6d2', dark = bg === '#ece3cd' ? '#8c2f2b' : bg, L = Math.hypot(0.95, 0.42), strips: THREE.BufferGeometry[] = [];
    for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * step, col = k % 2 ? light : dark; strips.push(part(new THREE.PlaneGeometry(step, L), col, { p: [x, -0.5, 0.12 + 0.475], r: [-Math.PI / 2 + Math.atan2(0.42, 0.95), 0, 0] }), part(new THREE.PlaneGeometry(step, 0.17), col, { p: [x, -0.79, 1.07] })); }
    q.awnings.push(merge(strips).applyMatrix4(place));
  });
  for (const q of chunks.values()) {
    const t = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', q.pos, 3], ['normal', q.nor, 3], ['uv', q.uv, 2], ['color', q.col, 3], ['aInk', q.ink, 3]] as const) t.setAttribute(n, new THREE.Float32BufferAttribute(a as number[], s)); t.setIndex(q.idx);
    const boards = new THREE.Mesh(merge(q.boards), wood), names = new THREE.Mesh(t, ink); boards.castShadow = boards.receiveShadow = names.receiveShadow = true; object.add(boards, names);
    if (q.awnings.length) { const m = new THREE.Mesh(merge(q.awnings), cloth); m.castShadow = m.receiveShadow = true; object.add(m); }
  }
  return object;
}

/** Nakrycie stolika: filiżanka, kufel, karta i świeczka. */
export function tableSetting(): THREE.BufferGeometry {
  const C = (a: number, b: number, h: number, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
  return merge([
    part(C(0.075, 0.05, 0.012), '#f4f1ea', { p: [0.13, 0.006, 0.14] }), part(C(0.042, 0.028, 0.06), '#f7f4ee', { p: [0.13, 0.042, 0.14] }), part(C(0.036, 0.036, 0.002), '#4a2a16', { p: [0.13, 0.068, 0.14] }),
    part(C(0.038, 0.034, 0.13), '#d9962a', { p: [-0.12, 0.065, -0.12] }), part(C(0.041, 0.039, 0.03), '#fbf4e2', { p: [-0.12, 0.143, -0.12] }), part(new THREE.TorusGeometry(0.03, 0.007, 6, 12), '#e9dcc0', { p: [-0.165, 0.07, -0.12] }),
    part(new THREE.BoxGeometry(0.13, 0.008, 0.19), '#5e1716', { p: [0.13, 0.004, -0.13], r: [0, 0.4, 0] }), part(C(0.032, 0.026, 0.07), '#cfd8d4', { p: [-0.08, 0.035, 0.12] }),
  ]);
}
/** Stojak z kredową tablicą przed wejściem. */
export function menuBoard(): THREE.BufferGeometry {
  const l: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) { l.push(part(new THREE.BoxGeometry(0.62, 1.02, 0.035), '#5a3a22', { p: [0, 0.5, s * 0.14], r: [-s * 0.2, 0, 0] }), part(new THREE.BoxGeometry(0.52, 0.86, 0.02), '#1d2422', { p: [0, 0.53, s * 0.157], r: [-s * 0.2, 0, 0] })); for (let k = 0; k < 7; k++) l.push(part(new THREE.BoxGeometry(k ? 0.2 + ((k * 7) % 5) * 0.045 : 0.36, k ? 0.018 : 0.045, 0.004), k ? '#cfd2c8' : '#f0d58a', { p: [k ? -0.05 : 0, 0.86 - k * 0.1, s * (0.172 - 0.2 * (0.33 - k * 0.1))], r: [-s * 0.2, 0, 0] })); }
  return merge(l);
}
