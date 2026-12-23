import * as THREE from 'three';
import { Shell, arc, steps } from './build.ts';
import { EDGE, HALL, LANE, PLATFORM, PYLON, SLOPE, STAIR, STATIONS, TRACK } from './line.ts';
import type { Station } from './line.ts';
import { lit } from './light.ts';
import { plate, surfaces } from './surfaces.ts';

/** Obie stacje i tunel między nimi. Barwy i układ okładzin według zdjęć: czerwień i złoto na Staroměstskiej, zieleń na Malostranskiej. */
type K = 'dome' | 'slat' | 'stone' | 'floor' | 'steel' | 'dark' | 'white' | 'lamp' | 'poster' | 'sky'; type V2 = [number, number];
const R = 3.75, CZ = 8.4, CY = 1.4, ROWS = 19, A0 = -30.4, A1 = 155, BED = -1.1, NAVE = 2.9, ROW = ((A1 - A0) * Math.PI * R) / 180 / ROWS;
interface Look { rows: string[]; plain: number; gold: string; stone: string; dark: string; panel: string; text: string; row: number }
const LOOK: Record<string, Look> = {
  Staroměstská: { rows: ['#c0a868', '#c7af70', '#bca464', '#d3aea0', '#c9291c', '#cf2d1e', '#c4271b'], plain: 3, gold: '#bd9f58', stone: '#ece2c8', dark: '#7a2a20', panel: '#c0a868', text: '#4b4734', row: 5 },
  Malostranská: { rows: ['#b79f58', '#b29a54', '#a9b0aa', '#3a8a60', '#23704a', '#1b5c3c'], plain: 0, gold: '#b79a56', stone: '#8f9498', dark: '#5d6266', panel: '#1b4a34', text: '#d4d8d2', row: 5 },
};
const ground = (s: Station) => (x: number) => Math.max(0, Math.min(s.depth, (x - s.foot) * s.out * SLOPE));
export interface Board { station: Station; dir: 1 | -1; set: (seconds: number) => void }
export interface Built { object: THREE.Group; belts: { mesh: THREE.Mesh; s: Station; dir: number; x: number }[]; boards: Board[]; sky: THREE.MeshBasicMaterial }

export function buildStations(): Built {
  const t = surfaces(), std = (o: THREE.MeshStandardMaterialParameters) => lit(new THREE.MeshStandardMaterial({ vertexColors: true, ...o })), sky = new THREE.MeshBasicMaterial({ color: '#cfe0f2' }), object = new THREE.Group(), sh = new Shell<K>(), boards: Board[] = [], belts: Built['belts'] = [];
  const mat: Record<K, THREE.Material> = {
    dome: std({ map: t.domeTone, normalMap: t.dome, metalness: 0.5, roughness: 0.36 }), slat: std({ map: t.slatTone, normalMap: t.slats, metalness: 0.45, roughness: 0.42 }), stone: std({ map: t.stone, roughness: 0.32 }), floor: std({ map: t.terrazzo, roughness: 0.27 }),
    steel: std({ metalness: 0.75, roughness: 0.3 }), dark: std({ roughness: 0.85 }), white: std({ normalMap: t.ribs, roughness: 0.5 }), lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(4.6, 4.5, 4.1) }), poster: std({ map: posters(), roughness: 0.35 }), sky,
  };
  const add = (m: THREE.Mesh, x: number, y: number, z: number, look?: [number, number, number]) => { m.position.set(x, y, z); if (look) m.lookAt(...look); lit(m.material as THREE.MeshStandardMaterial); object.add(m); };
  for (const s of STATIONS) {
    const L = LOOK[s.name], x0 = s.x - PLATFORM, x1 = s.x + PLATFORM, near = s.x + s.out * (s.nave[1] - s.x), end = s.x - s.out * (s.nave[1] - s.x), G = ground(s), run = Math.abs(s.top - s.foot);
    for (const m of [1, -1]) {
      const prof = arc(CZ, CY, R, R, A0, A1, ROWS).map(([z, y]): V2 => [z * m, y]), at: V2 = [CZ * m, CY];
      sh.run((i) => (i < L.plain ? 'slat' : 'dome'), prof, x0, x1, at, (i) => L.rows[i] ?? L.gold, { u: ROW });
      sh.run('dark', [prof[0], [prof[0][0], BED]], x0, x1, at, '#3b3834'); sh.run('dark', [[prof[0][0], BED], [8.6 * m, BED]], x0, x1, at, '#2c2a28'); sh.run('dark', [[8.6 * m, BED], [8.6 * m, 0]], x0, x1, [12 * m, 0], '#4d4a46');
      sh.run('floor', [[8.6 * m, 0], [PYLON[1] * m, 0]], x0, x1, at, L === LOOK.Staroměstská ? '#d6c3a4' : '#b7b3aa', { u: 2.4, v: 2.4 });
      // Pas ostrzegawczy z czarno-białych płytek.
      for (let x = x0, i = 0; x < x1; x += 0.5, i++) sh.quad('floor', [x, 0.004, 7.74 * m], [x + 0.5, 0.004, 7.74 * m], [x + 0.5, 0.004, 7.95 * m], [x, 0.004, 7.95 * m], [x, 9, 7.8 * m], i % 2 ? '#26282a' : '#f0eee6', [[0.1, 0.1], [0.2, 0.1], [0.2, 0.2], [0.1, 0.2]]);
      // Filary i przejścia między nimi.
      const cuts = s.gaps.map((g): V2 => [g - s.gap / 2, g + s.gap / 2]), H = CY + R * Math.sin((A1 * Math.PI) / 180), door = 2.62, wall = (z: number, a: number, b: number, y0: number, y1: number, to: number, color: string, k: K = 'stone') => { if (b - a > 0.01) sh.run(k, [[z * m, y0], [z * m, y1]], a, b, [to * m, 1], color, { u: 2.4, v: 2.4 }); };
      let from = x0; for (const [a, b] of [...cuts, [x1, x1] as V2]) { wall(PYLON[1], from, a, 0, H, 8, L.stone); from = b; }
      from = s.nave[0]; for (const [a, b] of [...cuts, [s.nave[1], s.nave[1]] as V2]) { wall(PYLON[0], from, a, 0, NAVE, 0, L.stone); from = b; }
      wall(PYLON[0], Math.min(near, s.foot), Math.max(near, s.foot), 0, NAVE, 0, L.stone);
      for (const [a, b] of cuts) {
        wall(PYLON[1], a, b, door, H, 8, L.gold, 'slat'); wall(PYLON[0], a, b, door, NAVE, 0, L.gold, 'slat'); sh.run('floor', [[2.9 * m, 0], [5 * m, 0]], a, b, [4 * m, 9], L.stone, { u: 2.4, v: 2.4 }); sh.run('slat', [[2.9 * m, door], [5 * m, door]], a, b, [4 * m, 0], L.gold, { u: 0.8, v: 0.8 });
        for (const [x, d] of [[a, 1], [b, -1]] as V2[]) { sh.quad('stone', [x, 0, 2.9 * m], [x, 0, 5 * m], [x, door, 5 * m], [x, door, 2.9 * m], [x + d, 1, 4 * m], L.stone, [[0, 0], [0.88, 0], [0.88, 1.1], [0, 1.1]]); for (const y of [0.18, 0.32]) sh.box('steel', [x + d * 0.07, y, 3.95 * m], [0.05, 0.05, 2.2], '#c9cccd'); }
      }
      // Podwójna rura przy ścianie i ciągła świetlówka nad peronem.
      from = x0; for (const [a, b] of [...cuts, [x1, x1] as V2]) { for (const y of [0.18, 0.32]) sh.box('steel', [(from + a) / 2, y, 5.08 * m], [a - from, 0.05, 0.05], '#c9cccd'); from = b; }
      sh.box('lamp', [s.x, 3.86, 6.9 * m], [PLATFORM * 2, 0.05, 0.16], '#ffffff'); sh.box('dark', [s.x, 3.93, 6.9 * m], [PLATFORM * 2, 0.08, 0.26], '#4a4a48'); for (let x = x0 + 3; x < x1; x += 6) sh.box('dark', [x, 4.4, 6.9 * m], [0.03, 0.95, 0.03], '#30302f');
      // Czoła stacji z otworem tunelu.
      const face: V2[] = [...prof.map(([z, y]): V2 => [z * m, y]), [PYLON[1], 0], [8.6, 0], [8.6, BED], [prof[0][0] * m, BED]], hole = [...arc(TRACK, 0.9, 2.62, 2.62, -49, 229, 28), [TRACK - 1.72, BED + 0.01] as V2], flip = (l: V2[]): V2[] => l.map(([z, y]) => [z * m, y]);
      for (const [x, d] of [[x0, 1], [x1, -1]] as [number, 1 | -1][]) { sh.cross('stone', flip(face), flip(hole.filter(([z]) => z > 0)), x, d, L.stone); sh.box('steel', [x + d * 0.6, 0.55, 6.8 * m], [0.05, 1.1, 3.1], '#aeb2b3'); }
      // Nazwa stacji na ścianie za torem.
      const mid = ((A0 + ((A1 - A0) * (L.row + 0.5)) / ROWS) * Math.PI) / 180, name = () => plate(3.7, ROW * 0.98, 220, (g, w, h) => { g.fillStyle = L.panel; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < w; i += 44) g.fillRect(i, 0, 2, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${h * 0.7}px 'Barlow Condensed', 'Arial Narrow', Arial, sans-serif`; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillText(s.name.toUpperCase(), w / 2 + 4, h * 0.55 + 4, w * 0.92); g.fillStyle = L.text; g.fillText(s.name.toUpperCase(), w / 2, h * 0.55, w * 0.92); }).mesh;
      for (const u of [-36, -12, 12, 36]) add(name(), s.x + u, CY + Math.sin(mid) * (R - 0.09), (CZ + Math.cos(mid) * (R - 0.09)) * m, [s.x + u, CY, CZ * m]);
      const dir = m as 1 | -1, to = dir < 0 ? 'Nemocnice Motol' : 'Depo Hostivař', sign = () => plate(3.6, 0.5, 200, (g, w, h) => { g.fillStyle = '#0a8a4f'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(h * 0.52, h / 2, h * 0.34, 0, 7); g.fill(); g.fillStyle = '#0a8a4f'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `700 ${h * 0.52}px Arial, sans-serif`; g.fillText('A', h * 0.52, h * 0.54); g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.font = `600 ${h * 0.46}px Arial, sans-serif`; g.fillText(`směr ${to}`, h * 1.1, h * 0.53, w - h * 1.3); }, 0.9).mesh;
      for (const u of [-16, 16]) for (const f of [1, -1]) { const q = sign(); q.position.set(s.x + u + f * 0.06, 2.95, 6.4 * m); q.rotation.y = (f * Math.PI) / 2; q.scale.setScalar(0.72); object.add(q); }
      let text = ''; const led = plate(1.5, 0.3, 160, (g, w, h) => { g.fillStyle = '#0a0808'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff3b24'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${h * 0.74}px 'Courier New', monospace`; g.fillText(text, w / 2, h * 0.55, w * 0.94); }, 1.5);
      for (const u of [-16, 16]) { sh.box('dark', [s.x + u, 2.95, 6.4 * m], [0.1, 0.42, 2.7], '#1d2021'); sh.box('dark', [s.x + u + 5, 2.95, 6.4 * m], [0.1, 0.36, 1.6], '#1d2021'); for (const f of [1, -1]) { const q = new THREE.Mesh(led.mesh.geometry, led.mesh.material); q.position.set(s.x + u + 5 + f * 0.06, 2.95, 6.4 * m); q.rotation.y = (f * Math.PI) / 2; object.add(q); } }
      boards.push({ station: s, dir, set(v) { const n = Math.max(0, Math.round(v)), next = n === 0 ? 'vlak' : `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')} min`; if (next !== text) { text = next; led.redraw(); } } });
    }
    // Nawa środkowa z takim samym sklepieniem i dwoma rzędami lamp.
    const a = Math.min(end, s.foot), b = Math.max(end, s.foot), c = (a + b) / 2, vault = arc(0, NAVE, NAVE, 1.65, 0, 180, 14);
    sh.run('floor', [[-2.9, 0], [2.9, 0]], a, b, [0, 9], L === LOOK.Staroměstská ? '#d6c3a4' : '#b7b3aa', { u: 2.4, v: 2.4 }); sh.run('dome', vault, a, b, [0, 1], L.gold, { u: 0.62 });
    for (const m of [1, -1]) { sh.box('lamp', [c, 3.5, 1.35 * m], [b - a - 1, 0.05, 0.15], '#ffffff'); sh.box('dark', [c, 3.56, 1.35 * m], [b - a - 1, 0.07, 0.24], '#4a4a48'); }
    const arch: V2[] = [...vault, [-2.9, 0], [2.9, 0]], pipe = arc(0, 1.1, 2.99, 2.99, -21.5, 201.5, 24), mouth: V2[] = pipe.filter(([, y]) => y >= 0);
    sh.cross('stone', arch, null, end, s.out, L.stone); sh.cross('stone', arch, mouth.map(([z, y]): V2 => [Math.max(-2.88, Math.min(2.88, z)), Math.max(0.005, y)]), s.foot, s.out > 0 ? -1 : 1, L.stone);
    // Tunel schodów: biała rura z żebrami, plakaty, lampy i trzy biegi.
    sh.run('white', pipe, s.foot, s.top, [0, 1.1], '#d2cfc4', { u: 1.5, rise: G }); const lift = (z: number, w: number, y: number, h: number, k: K, col: string) => { const p: V2[] = [[z - w / 2, y], [z - w / 2, y + h], [z + w / 2, y + h], [z + w / 2, y]]; sh.run(k, p.slice(0, 2), s.foot, s.top, [-99, y], col, { rise: G }); sh.run(k, p.slice(1, 3), s.foot, s.top, [z, 99], col, { rise: G }); sh.run(k, p.slice(2), s.foot, s.top, [99, y], col, { rise: G }); sh.run(k, [p[3], p[0]], s.foot, s.top, [z, -99], col, { rise: G }); };
    sh.run('dark', [[-2.8, -0.25], [2.8, -0.25]], s.foot, s.top, [0, 9], '#1a1b1c', { rise: G });
    for (const z of [-0.875, 0.875]) { lift(z, 0.65, -0.2, 1.1, 'steel', '#9da0a0'); for (const e of [-0.25, 0.25]) lift(z + e, 0.08, 0.9, 0.08, 'dark', '#141516'); }
    for (const m of [1, -1]) { lift(2.56 * m, 0.52, -0.2, 1.1, 'steel', '#9da0a0'); lift(2.37 * m, 0.08, 0.9, 0.08, 'dark', '#141516'); lift(1.55 * m, 0.14, 3.55, 0.05, 'lamp', '#ffffff'); lift(1.55 * m, 0.22, 3.6, 0.06, 'dark', '#8a8983'); }
    for (const [x, d, y] of [[s.foot, -s.out, 0], [s.top, s.out, s.depth]] as [number, 1 | -1, number][]) for (const [z, w] of [[-0.875, 0.65], [0.875, 0.65], [2.56, 0.52], [-2.56, 0.52]]) sh.cross('steel', [[z - w / 2, -0.2], [z + w / 2, -0.2], [z + w / 2, 0.98], [z - w / 2, 0.98]], null, x, d, '#8d9090', y);
    const n = Math.floor((run - 6) / 3.2);
    for (let i = 0; i < n; i++) for (const m of [1, -1]) { const x = s.foot + s.out * (4 + i * 3.2), w = 0.64, q = (i * 5 + (m > 0 ? 2 : 0)) % 6, P = (px: number, y: number, z: number): [number, number, number] => [px, y + G(px), z * m], e = x + w * s.out, u: V2 = m * s.out > 0 ? [(q + 1) / 6, q / 6] : [q / 6, (q + 1) / 6]; sh.quad('poster', P(x, 1.4, 2.9), P(e, 1.4, 2.9), P(e, 2.32, 2.66), P(x, 2.32, 2.66), [x, G(x) + 1.5, 0], '#ffffff', [[u[0], 0], [u[1], 0], [u[1], 1], [u[0], 1]]); sh.quad('steel', P(x - 0.05 * s.out, 1.35, 2.93), P(e + 0.05 * s.out, 1.35, 2.93), P(e + 0.05 * s.out, 2.37, 2.67), P(x - 0.05 * s.out, 2.37, 2.67), [x, G(x) + 1.5, 0], '#b9bcbc', [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    for (const l of s.lanes) {
      const g = steps(run, s.out, LANE * 2 - 0.02), o = new THREE.Mesh(g, std({ roughness: 0.5, metalness: 0.4 })); o.position.set(s.foot, 0, l.z); object.add(o); belts.push({ mesh: o, s, dir: l.dir * s.out, x: s.foot });
      for (const [x, e] of [[s.foot, 0.55], [s.top, -0.95]]) { const f = x + e * s.out; sh.quad('steel', [x, G(x) + 0.006, l.z - LANE], [x, G(x) + 0.006, l.z + LANE], [f, G(f) + 0.13, l.z + LANE], [f, G(f) + 0.13, l.z - LANE], [x, 99, l.z], '#a7aaaa', [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    }
    // Hala pod ulicą: kasowniki, plan linii i schody ku światłu dziennemu.
    const D = s.depth, far = s.top + s.out * HALL, ha = Math.min(s.top, far), hb = Math.max(s.top, far), hc = (ha + hb) / 2, box: V2[] = [[-5, 0], [5, 0], [5, 4.3], [-5, 4.3]], up = () => D;
    sh.run('floor', [[-5, 0], [5, 0]], ha, hb, [0, 9], '#c9bfae', { u: 2.4, v: 2.4, rise: up }); for (const m of [1, -1]) sh.run('stone', [[5 * m, 0], [5 * m, 4.3]], ha, hb, [0, 1], L.stone, { u: 2.4, v: 2.4, rise: up }); sh.run('slat', [[-5, 4.3], [5, 4.3]], ha, hb, [0, 0], '#b9b5aa', { u: 1, v: 1, rise: up });
    sh.cross('stone', box, mouth.map(([z, y]): V2 => [z, Math.max(0.005, y)]), s.top, s.out, L.stone, D); sh.cross('stone', box, [[-1.8, 0.005], [1.8, 0.005], [1.8, 2.9], [-1.8, 2.9]], far, s.out > 0 ? -1 : 1, L.stone, D);
    for (const z of [-3.4, 0, 3.4]) { sh.box('lamp', [hc, D + 4.27, z], [HALL - 2, 0.03, 0.16], '#ffffff'); }
    for (const z of [-3.6, -1.75, 1.75, 3.6]) { const x = s.top + s.out * 4.2; sh.box('dark', [x, D + 0.5, z + (Math.abs(z) > 2 ? 0 : z > 0 ? 0.62 : -0.62)], [0.16, 1.0, 0.2], '#e0a81a'); sh.box('dark', [x, D + 1.06, z + (Math.abs(z) > 2 ? 0 : z > 0 ? 0.62 : -0.62)], [0.2, 0.3, 0.26], '#33393c'); }
    const slope = (x: number) => D + Math.max(0, (x - far) * s.out) * STAIR; for (let i = 0; i < 24; i++) { const x = far + s.out * i * 0.3, y = D + (i + 0.5) * 0.3 * STAIR; sh.box('floor', [x + s.out * 0.15, y - 0.3, 0], [0.3, 0.6, 3.6], i % 2 ? '#c4bbab' : '#b8af9f', 2.4); }
    for (const m of [1, -1]) sh.run('stone', [[1.8 * m, -0.7], [1.8 * m, 3.1]], far, far + s.out * 7.2, [0, 1], L.stone, { u: 2.4, v: 2.4, rise: slope }); sh.run('white', [[-1.8, 2.9], [1.8, 2.9]], far, far + s.out * 7.2, [0, 0], '#c9c5b8', { rise: slope }); sh.cross('sky', [[-1.8, -0.4], [1.8, -0.4], [1.8, 3.2], [-1.8, 3.2]], null, far + s.out * 7.15, s.out > 0 ? -1 : 1, '#ffffff', slope(far + s.out * 7.15));
    const exit = plate(2.4, 0.42, 200, (g, w, h) => { g.fillStyle = '#16466f'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${h * 0.6}px Arial, sans-serif`; g.fillText('Výstup', w / 2, h * 0.54); }, 0.9).mesh; exit.position.set(far - s.out * 0.08, D + 3.35, 0); exit.rotation.y = (-s.out * Math.PI) / 2; object.add(exit);
    const down = plate(3.2, 0.5, 200, (g, w, h) => { g.fillStyle = '#0a8a4f'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${h * 0.56}px Arial, sans-serif`; g.fillText(`A  ${s.name}`, w / 2, h * 0.54); }, 0.9).mesh; down.position.set(s.top + s.out * 1.6, D + 3.75, 0); down.rotation.y = (s.out * Math.PI) / 2; object.add(down);
  }
  // Tunel szlakowy z żebrami, szyny, podkłady i rzadkie lampki.
  const [A, B] = STATIONS, spans: V2[] = [[B.x - 440, B.x - PLATFORM], [B.x + PLATFORM, A.x - PLATFORM], [A.x + PLATFORM, A.x + 440]];
  for (const m of [1, -1]) {
    const ring = arc(TRACK, 0.9, 2.62, 2.62, -49.8, 229.8, 28).map(([z, y]): V2 => [z * m, y]);
    for (const [a, b] of spans) { sh.run('white', ring, a, b, [TRACK * m, 0.9], '#7f7b72', { u: 1 }); sh.run('dark', [ring[0], ring[ring.length - 1]], a, b, [TRACK * m, 9], '#2c2a28'); for (let x = a + 9; x < b; x += 18) sh.box('lamp', [x, 2.1, (TRACK + 2.28) * m], [0.32, 0.07, 0.05], '#ffffff'); for (const y of [0.1, 0.35, 0.6]) sh.box('dark', [(a + b) / 2, y, (TRACK + 2.42) * m], [b - a, 0.05, 0.05], '#1b1b1a'); }
    const lo = B.x - 440, hi = A.x + 440; for (const z of [-0.76, 0.76]) sh.box('steel', [(lo + hi) / 2, BED + 0.24, (TRACK + z) * m], [hi - lo, 0.14, 0.07], '#8e9091'); sh.box('dark', [(lo + hi) / 2, BED + 0.34, (TRACK + 1.42) * m], [hi - lo, 0.1, 0.14], '#a39a7c');
    for (const s of STATIONS) for (let x = s.x - 58; x < s.x + 58; x += 0.65) sh.box('dark', [x, BED + 0.09, TRACK * m], [0.24, 0.16, 2.3], '#4a4139');
  }
  for (const m of sh.meshes(mat)) { m.frustumCulled = false; object.add(m); }
  return { object, belts, boards, sky };
}

/** Sześć wymyślonych plakatów, bez prawdziwych marek. */
function posters(): THREE.CanvasTexture {
  const W = 192, H = 276, c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = W * 6; c.height = H;
  const list: [string, string, string, string][] = [['Vltava', 'letní plavby', '#1f5f8b', '#f2c14e'], ['Jazz', 've sklepě', '#7a1f2b', '#f4e3c1'], ['Kampa', 'výstava skla', '#2f6b4f', '#e8efe0'], ['Kavárna', 'u tří koček', '#c98a2b', '#2b1a10'], ['Loutky', 'divadlo', '#4a2c6d', '#f0b7a4'], ['Petřín', 'rozkvetlé sady', '#d7e3c0', '#8c2f39']];
  list.forEach(([a, b, bg, fg], i) => { g.save(); g.translate(i * W, 0); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; g.globalAlpha = 0.85; if (i % 3 === 0) for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(W / 2, 150 + k * 22, 90, 12, 0, 0, Math.PI); g.lineWidth = 6; g.strokeStyle = fg; g.stroke(); } else if (i % 3 === 1) { g.beginPath(); g.arc(W / 2, 175, 58, 0, 7); g.fill(); g.fillStyle = bg; g.beginPath(); g.arc(W / 2 + 18, 160, 44, 0, 7); g.fill(); } else for (let k = 0; k < 6; k++) { g.save(); g.translate(W / 2, 175); g.rotate((k * Math.PI) / 3); g.beginPath(); g.ellipse(0, -36, 13, 32, 0, 0, 7); g.fill(); g.restore(); } g.globalAlpha = 1; g.fillStyle = fg; g.textAlign = 'center'; g.font = '700 42px Georgia, serif'; g.fillText(a, W / 2, 58, W - 16); g.font = '400 19px Georgia, serif'; g.fillText(b, W / 2, 84, W - 16); g.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export { EDGE };
