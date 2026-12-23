import { expect, test, vi } from 'vitest';
import { Sound } from '../src/audio/engine.ts';
import { Kit } from '../src/landmarks/details.ts';
import { lit, sash } from '../src/landmarks/eastSide.ts';
import { LooseBikes } from '../src/life/bike.ts';
import { Keys } from '../src/player/input.ts';
import { CREDIT, caption } from '../src/ui/photo.ts';

const page = () => Object.assign(new EventTarget(), { document: new EventTarget() });
const key = (type: string, code: string, metaKey = false) => Object.assign(new Event(type), { code, metaKey, ctrlKey: false });
test('klawisz puszczony przy wciśniętym Cmd nie zostawia gracza w marszu', () => {
  // macOS nie wysyła keyup liter, dopóki trzymany jest Cmd.
  const k = new Keys(), w = page(); k.listen(w as unknown as Window);
  w.dispatchEvent(key('keydown', 'KeyW')); expect(k.down('KeyW')).toBe(true);
  w.dispatchEvent(key('keydown', 'MetaLeft', true)); w.dispatchEvent(key('keyup', 'MetaLeft')); expect(k.down('KeyW')).toBe(false);
});
test('zsiadanie z roweru w kółko nie tworzy nowych rowerów', () => {
  const l = new LooseBikes(), at = { x: 1, y: 2, z: 3, yaw: 0.5 }; let made = 0; const count = () => { let n = 0; l.object.traverse(() => n++); return n; };
  const a = l.leave(at); made = count(); a.hide(true); for (let i = 0; i < 20; i++) l.leave({ ...at, x: i }).hide(true); expect(count()).toBe(made);
  const b = l.leave(at), c = l.leave({ ...at, x: 9 }); expect(l.object.children.filter((o) => o.visible).map((o) => o.position.x).sort()).toEqual([1, 9]); b.hide(true); c.hide(true); expect(l.object.children.some((o) => o.visible)).toBe(false);
});
test('podpis na zdjęciu wymienia źródła map i mieści się w kadrze', () => {
  expect(CREDIT).toContain('OpenStreetMap'); expect(CREDIT).toContain('ČÚZK');
  for (const [w, h] of [[1500, 820], [640, 360], [3840, 2160], [390, 844]]) {
    const said: { t: string; x: number; y: number; size: number }[] = [], c = { font: '', fillStyle: '', textAlign: '', textBaseline: '', shadowColor: '', shadowBlur: 0, measureText: (t: string) => ({ width: t.length * parseFloat(/([\d.]+)px/.exec(c.font)![1]) * 0.5 }), fillText: (t: string, x: number, y: number) => said.push({ t, x, y, size: parseFloat(/([\d.]+)px/.exec(c.font)![1]) }) };
    caption(c as unknown as CanvasRenderingContext2D, w, h); expect(said).toHaveLength(1); const [s] = said; expect(s.t).toBe(CREDIT); expect(s.size).toBeGreaterThanOrEqual(10); expect(s.x - s.t.length * s.size * 0.5).toBeGreaterThan(0); expect(s.x).toBeLessThan(w); expect(s.y).toBeLessThan(h);
  }
});
test('awaria dźwięku nie blokuje startu ani klatek', () => {
  const quiet = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubGlobal('AudioContext', class { state = 'running'; close() { return Promise.resolve(); } createGain() { throw new Error('brak urządzenia'); } });
  const s = new Sound(); expect(() => s.start()).not.toThrow(); expect(() => { s.update({ crowd: 1, river: 1, trees: 1, tram: 9, car: 9, busker: 9, moving: 1, bike: false, travelled: 3, rain: 0, snow: 0, night: 0 }); s.toggle(); s.orloj('godzina', 0); s.pause(true); }).not.toThrow();
  vi.unstubAllGlobals(); quiet.mockRestore();
});
test('nocą świeci część okien wschodniej strony Rynku, każde o swojej godzinie', () => {
  const k = new Kit(); for (let i = 0; i < 40; i++) sash(k, i * 3, 2, 1.2, 2); expect(k.glow).toHaveLength(40);
  const own = k.glow.map((g) => { const uv = g.getAttribute('uv'), v = Array.from({ length: uv.count }, (_, i) => uv.getX(i)); expect(new Set(v).size).toBe(1); return v[0]; });
  const on = (share: number) => own.filter((v) => lit(share, v) > 0.5).length; expect(on(0)).toBe(0); expect(on(0.5)).toBeGreaterThan(8); expect(on(0.5)).toBeLessThan(32); expect(on(0.08)).toBeLessThan(on(0.5));
});
