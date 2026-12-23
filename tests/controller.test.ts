import { expect, test } from 'vitest';
import { Terrain } from '../src/world/terrain.ts';
import { city } from './helpers.ts';
import { CollisionWorld } from '../src/physics/collision.ts';
import { Keys } from '../src/player/input.ts';
import { Player } from '../src/player/controller.ts';

const make = () => { const t = new Terrain(city.terrain), w = new CollisionWorld(null, t, []); return { w, p: new Player(w, 745, -30) }; };
test('utrata fokusu zatrzymuje chodzenie', () => {
  const k = new Keys(); k.press('KeyW'); expect(k.down('KeyW')).toBe(true); k.clear(); expect(k.down('KeyW')).toBe(false);
});
test('pieszo 1.5 m/s, z Shift 3.2 m/s', () => {
  const { p } = make(), from = p.z;
  for (let i = 0; i < 240; i++) p.update(1 / 60, { forward: 1, side: 0, fast: false });
  expect(p.speed).toBeCloseTo(1.5, 1); expect(Math.abs(p.z - from)).toBeGreaterThan(5);
  for (let i = 0; i < 240; i++) p.update(1 / 60, { forward: 1, side: 0, fast: true });
  expect(p.speed).toBeCloseTo(3.2, 1);
});
test('rower rozpędza się do 7 m/s, toczy się i nie przekracza limitu', () => {
  const { p } = make(); p.mount();
  let max = 0;
  for (let i = 0; i < 900; i++) { p.update(1 / 60, { forward: 1, side: 0, fast: false }); max = Math.max(max, p.speed); }
  expect(max).toBeGreaterThan(6.5); expect(max).toBeLessThanOrEqual(7.01);
  for (let i = 0; i < 60; i++) p.update(1 / 60, { forward: 0, side: 0, fast: false });
  expect(p.speed).toBeGreaterThan(4); expect(p.speed).toBeLessThan(max);
});
test('długa klatka po powrocie do karty nie przenosi przez ścianę', () => {
  const { w, p } = make(); w.addWall([700, -40], [800, -40], -50, 50); p.yaw = 0; p.mount(); p.speed = 7;
  p.update(5, { forward: 1, side: 0, fast: false });
  expect(p.z).toBeGreaterThan(-40);
});
test('zsiadanie przy ścianie stawia gracza w wolnym miejscu, a rower obok', () => {
  const { w, p } = make(); w.addWall([700, -30.5], [800, -30.5], -50, 50); p.mount();
  const bike = p.dismount();
  expect(w.blocked(p.x, p.z, p.y)).toBe(false); expect(Math.hypot(bike.x - p.x, bike.z - p.z)).toBeLessThan(2); expect(p.mode).toBe('walk');
});
test('zsiadanie przy ścianie po lewej nie przenosi na jej drugą stronę', () => {
  // Jazda na północ, mur 0,55 m na lewo od roweru: miejsce 0,8 m w lewo leży już za murem.
  const { w, p } = make(); w.addWall([p.x - 0.55, -80], [p.x - 0.55, 20], -50, 50); const side = p.x - 0.55; p.mount();
  p.dismount();
  expect(p.x).toBeGreaterThan(side);
});
