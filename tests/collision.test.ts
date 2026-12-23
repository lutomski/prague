import { describe, expect, test } from 'vitest';
import { city } from './helpers.ts';
import { Terrain } from '../src/world/terrain.ts';
import { createDecks } from '../src/world/decks.ts';
import { CollisionWorld } from '../src/physics/collision.ts';

const terrain = new Terrain(city.terrain), decks = createDecks(city, terrain), world = new CollisionWorld(city, terrain, decks);
const flat = () => { const w = new CollisionWorld(null, terrain, []); w.addWall([740, -200], [740, 100], -50, 50); return w; };

describe('kolizje', () => {
  test('ruch w ścianę ślizga się wzdłuż niej', () => {
    const p = flat().move([739, -60], [742, -57], 0, 0.35);
    expect(p[0]).toBeLessThanOrEqual(739.66); expect(p[1]).toBeGreaterThan(-58);
  });
  test('sekundowa klatka przy 7 m/s nie przebija ściany', () => {
    expect(flat().move([738, -60], [745, -60], 0, 0.35)[0]).toBeLessThan(739.7);
  });
  test('prawdziwy budynek zatrzymuje', () => {
    // Kamienica przy wschodniej pierzei Rynku.
    const y = terrain.heightAt(770, -60), p = world.move([770, -60], [842, -60], y, 0.35);
    expect(p[0]).toBeLessThan(842 - 5); expect(world.blocked(p[0], p[1], y)).toBe(false);
  });
  test('rzeka jest nieprzekraczalna poza mostami', () => {
    let p: [number, number] = [190, 30];
    for (let i = 0; i < 400; i++) p = world.move(p, [p[0] - 1, p[1]], world.groundAt(p[0], p[1], terrain.heightAt(...p)), 0.35);
    expect(world.inRiver(p[0], p[1])).toBe(false); expect(p[0]).toBeGreaterThan(60);
  });
  test('na moście liczy się pomost, a pod nim teren', () => {
    const d = decks.find((q) => q.name === 'Karlův most')!, x = -190, z = -14, y = d.heightAt(x, z);
    expect(d.contains(x, z)).toBe(true);
    expect(y).toBeGreaterThan(terrain.heightAt(x, z) + 2.5);
    expect(world.groundAt(x, z, y)).toBeCloseTo(y);
    expect(world.groundAt(x, z, terrain.heightAt(x, z))).toBeCloseTo(terrain.heightAt(x, z));
  });
  test('z mostu nie da się wypaść do wody', () => {
    const d = decks.find((q) => q.name === 'Karlův most')!, y = d.heightAt(20, 35);
    const p = world.move([20, 35], [26, 5], y, 0.35);
    expect(d.contains(p[0], p[1])).toBe(true);
  });
  test('zsiadanie przy ścianie daje wolne miejsce', () => {
    for (const s of city.points.filter((p) => p.k === 'shop').slice(0, 60)) {
      const y = terrain.heightAt(s.x, s.z), p = world.freeSpot(s.x, s.z, y, 0.35);
      expect(world.blocked(p[0], p[1], y)).toBe(false);
    }
  });
  test('most Karola da się przejść w całości', () => {
    const route: [number, number][] = [[-303, -48], [-288, -46.5], [-275, -42], [-160, -4.5], [-128, 4.7], [181, 68], [212, 75], [225, 78]];
    let p = route[0], y = world.groundAt(p[0], p[1], terrain.heightAt(...p));
    for (const goal of route.slice(1)) for (let i = 0; i < 900 && Math.hypot(goal[0] - p[0], goal[1] - p[1]) > 1.2; i++) {
      const L = Math.hypot(goal[0] - p[0], goal[1] - p[1]);
      p = world.move(p, [p[0] + ((goal[0] - p[0]) / L) * 0.5, p[1] + ((goal[1] - p[1]) / L) * 0.5], y, 0.35); y = world.groundAt(p[0], p[1], y);
    }
    expect(Math.hypot(p[0] - 225, p[1] - 78)).toBeLessThan(3);
  });
});
