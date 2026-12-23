/** Trasy linii autobusowych z OSM: ten sam pas co auta, prawdziwe przystanki po prawej stronie. */
import type { P2 } from '../src/data/geo.ts';
import { lay, WIDTH } from './drives.ts';

interface El { type: string; id: number; tags?: Record<string, string>; nodes?: number[]; members?: { type: string; ref: number; role: string }[]; geometry?: { lat: number; lon: number }[]; lat?: number; lon?: number }
export interface BusLine { ref: string; to: string; p: number[]; v: number[]; stops: { n: string; s: number }[] }

export function makeBuses(raw: El[], project: (lat: number, lon: number) => P2, near: (p: P2) => boolean, homes: P2[][]): BusLine[] {
  const ways = new Map(raw.filter((e) => e.type === 'way').map((e) => [e.id, e])), nodes = new Map(raw.filter((e) => e.type === 'node').map((e) => [e.id, e])), gap = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]), out: BusLine[] = [];
  for (const r of raw) {
    if (r.type !== 'relation' || r.tags?.route !== 'bus') continue;
    const list = r.members!.filter((m) => m.type === 'way' && m.role === '').map((m) => { const w = ways.get(m.ref); return w?.geometry ? { p: w.geometry.map((g) => project(g.lat, g.lon)), t: w.tags ?? {} } : null; }), parts: { p: P2[]; off: number; v: number }[][] = []; let cur: (typeof parts)[number] = [];
    const cut = () => { if (cur.length) parts.push(cur); cur = []; };
    list.forEach((w, i) => {
      if (!w) return cut(); let p = w.p; const e = cur.length ? cur[cur.length - 1].p.at(-1)! : null, next = list[i + 1]?.p;
      if (e) { if (gap(e, p[p.length - 1]) < gap(e, p[0])) p = [...p].reverse(); if (gap(e, p[0]) > 3) cut(); } else if (next && Math.min(gap(p[0], next[0]), gap(p[0], next.at(-1)!)) < Math.min(gap(p.at(-1)!, next[0]), gap(p.at(-1)!, next.at(-1)!))) p = [...p].reverse();
      const one = w.t.oneway === 'yes' || w.t.junction === 'roundabout' || w.t.oneway === '-1', W = parseFloat(w.t.width) || WIDTH[w.t.highway] || 5.5, v = Math.min(12.5, (parseFloat(w.t.maxspeed) || (w.t.highway === 'living_street' ? 20 : 40)) / 3.6);
      cur.push({ p, off: one ? 0 : Math.max(1.35, Math.min(2.3, W / 4)), v });
    });
    cut();
    // Tylko odcinki w okolicy spaceru.
    for (const part of parts) { let run: typeof part = []; const flush = () => { if (run.length) add(run); run = []; }; for (const a of part) { let keep: P2[] = []; for (const q of a.p) { if (near(q)) keep.push(q); else { if (keep.length > 1) run.push({ ...a, p: keep }); keep = []; flush(); } } if (keep.length > 1) run.push({ ...a, p: keep }); } flush(); }
    function add(run: { p: P2[]; off: number; v: number }[]) {
      const laid = lay(run), v = laid.v; let l: P2[] = []; for (let i = 0; i < laid.p.length; i += 2) l.push([laid.p[i] / 10, laid.p[i + 1] / 10]);
      // Szeroki autobus odsuwa się od ścian w ciasnych uliczkach.
      const walls = l.map((q) => homes.flatMap((h) => h.map((a, i): [P2, P2] => [a, h[(i + 1) % h.length]])).filter(([a, b]) => Math.min(a[0], b[0]) < q[0] + 6 && Math.max(a[0], b[0]) > q[0] - 6 && Math.min(a[1], b[1]) < q[1] + 6 && Math.max(a[1], b[1]) > q[1] - 6));
      for (let k = 0; k < 60; k++) { l = l.map((q, i) => { let [x, z] = q; for (const [a, b] of walls[i]) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, d = Math.hypot(ex, ez); if (d < 2.15 && d > 0.01) { x += (ex / d) * (2.15 - d) * 0.5; z += (ez / d) * (2.15 - d) * 0.5; } } return [x, z]; }); if (k < 56) l = l.map((q, i) => (i && i < l.length - 1 ? [(l[i - 1][0] + 6 * q[0] + l[i + 1][0]) / 8, (l[i - 1][1] + 6 * q[1] + l[i + 1][1]) / 8] : q)); }
      const p = l.flatMap(([x, z]) => [Math.round(x * 10), Math.round(z * 10)]); const acc = [0]; for (let i = 1; i < l.length; i++) acc.push(acc[i - 1] + gap(l[i], l[i - 1])); if (acc.at(-1)! < 250) return; const stops: BusLine['stops'] = [];
      for (const m of r.members!) {
        const nd = m.type === 'node' && /stop|platform/.test(m.role) ? nodes.get(m.ref) : null; if (!nd?.tags?.name) continue; const q = project(nd.lat!, nd.lon!); let best = 20, s = -1;
        for (let i = 0; i + 1 < l.length; i++) { const dx = l[i + 1][0] - l[i][0], dz = l[i + 1][1] - l[i][1], L = Math.hypot(dx, dz) || 1, ex = q[0] - l[i][0], ez = q[1] - l[i][1], t = Math.max(0, Math.min(1, (ex * dx + ez * dz) / (L * L))), d = Math.hypot(ex - dx * t, ez - dz * t); if (((-dz * ex + dx * ez) / L > 0 || d < 3) && d < best) { best = d; s = acc[i] + L * t; } }
        // Czoło staje metr za słupkiem, więc pierwsze drzwi wypadają przy nim.
        s += 1.2; if (best < 20 && s > 14 && s < acc.at(-1)! - 1 && !stops.some((o) => Math.abs(o.s - s) < 30)) stops.push({ n: nd.tags.name, s: +s.toFixed(1) });
      }
      if (stops.length) out.push({ ref: r.tags!.ref, to: r.tags!.to ?? '', p, v, stops: stops.sort((a, b) => a.s - b.s) });
    }
  }
  return out;
}
