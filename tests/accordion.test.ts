import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import * as THREE from 'three';
import { Accordion, BEAT, bassSide } from '../src/life/accordion.ts';

const man = (JSON.parse(readFileSync('public/people/people.json', 'utf8')).people as { name: string; clips: Record<string, number[]>; hands?: number[][] }[]).find((p) => p.name === 'Male_Adult_08')!;
test('akordeonista gra: prawa dłoń leży na klawiszach, lewa prowadzi miech', () => {
  expect(man.clips.play?.[1]).toBe(BEAT); expect(man.hands).toHaveLength(BEAT);
  const left: number[] = [], a = new Accordion();
  man.hands!.forEach(([rx, ry, rz, lx, ly, lz], f) => {
    a.set(f); a.object.updateMatrixWorld(true); const keys = new THREE.Box3().setFromObject(a.keys), bass = new THREE.Box3().setFromObject(a.bass);
    expect(keys.distanceToPoint(new THREE.Vector3(rx, ry, rz)), `prawa ${f}`).toBeLessThan(0.07); expect(bass.distanceToPoint(new THREE.Vector3(lx, ly, lz)), `lewa ${f}`).toBeLessThan(0.07);
    left.push(lx);
  });
  expect(Math.max(...left) - Math.min(...left)).toBeGreaterThan(0.1);
});
test('miech wraca do początku bez skoku', () => { expect(bassSide(BEAT)).toBeCloseTo(bassSide(0), 6); });
