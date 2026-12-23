import type { Story } from './stories.ts';

/** Punkt do obejrzenia: x, z i wysokość bezwzględna. */
export type Target = [number, number, number];
interface Eye { x: number; z: number; y: number; yaw: number; pitch: number }
export interface Guest { x: number; z: number; speed: number; bike: boolean; aboard: boolean }
const EYE = 1.68, NEARLY = (12 * Math.PI) / 180, INVITE = 8, PAUSE = 2, LEAVE = 15;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const aim = (p: Eye, t: Target) => ({ yaw: wrap(Math.atan2(p.x - t[0], p.z - t[1]) - p.yaw), pitch: Math.max(-1.2, Math.min(1.2, Math.atan2(t[2] - p.y - EYE, Math.hypot(t[0] - p.x, t[1] - p.z)))) });

/** Gdzie szukać opisywanej rzeczy; null, gdy gość już na nią patrzy. */
export function whereIs(p: Eye, t: Target): string | null {
  const a = aim(p, t); if (Math.abs(a.yaw) < 0.42 && Math.abs(a.pitch - p.pitch) < 0.4) return null;
  const side = Math.abs(a.yaw) < 0.6 ? 'Przed tobą' : Math.abs(a.yaw) > 2.4 ? 'Za tobą' : a.yaw > 0 ? 'Po lewej' : 'Po prawej';
  return side + (a.pitch > 0.35 ? ', wysoko' : a.pitch < -0.25 ? ', nisko' : '');
}

/** Jeden łagodny obrót wzroku. Każdy ruch myszy albo kierunku go kończy. */
export class Gaze {
  private k = 1; private from = [0, 0]; private far = [0, 0];
  get active(): boolean { return this.k < 1; }
  to(p: Eye, t: Target) { const a = aim(p, t), up = a.pitch - p.pitch; if (Math.hypot(a.yaw, up) < NEARLY) return; this.k = 0; this.from = [p.yaw, p.pitch]; this.far = [a.yaw, up]; }
  cancel() { this.k = 1; }
  step(dt: number, p: Eye) { if (this.k >= 1) return; this.k = Math.min(1, this.k + dt / Math.max(1.2, Math.abs(this.far[0]) * 0.75)); const e = this.k * this.k * (3 - 2 * this.k); p.yaw = this.from[0] + this.far[0] * e; p.pitch = this.from[1] + this.far[1] * e; }
}

/** Miasto milczy, dopóki gość nie poprosi: krótkie zaproszenie w pobliżu, karta tylko na życzenie. */
export class Guide {
  near: Story | null = null; offer: Story | null = null; card: Story | null = null;
  readonly known: Set<string>; private readonly all: Story[]; private inside = 0; private still = 0;
  constructor(all: Story[], known = new Set<string>()) { this.all = all; this.known = known; }
  update(dt: number, g: Guest) {
    if (g.aboard) { this.near = this.offer = this.card = null; return; }
    const far = (s: Story) => Math.hypot(s.at[0] - g.x, s.at[1] - g.z);
    if (this.card && far(this.card) > this.card.r + LEAVE) this.card = null;
    const was = this.near; this.near = this.all.filter((s) => far(s) < s.r).sort((a, b) => far(a) + (this.known.has(a.id) ? 5 : 0) - far(b) - (this.known.has(b.id) ? 5 : 0))[0] ?? null;
    if (this.near !== was) this.inside = 0; else this.inside += dt; this.still = g.speed < (g.bike ? 0.6 : 0.2) ? this.still + dt : 0;
    const fresh = !!this.near && !this.known.has(this.near.id) && this.inside < INVITE;
    this.offer = this.near && this.near !== this.card && !this.card && (g.bike ? this.still > 0.3 : fresh || this.still > PAUSE) ? this.near : null;
  }
  /** `H`: otwiera historię z okolicy albo zamyka otwartą. Zwraca świeżo otwartą. */
  toggle(): Story | null { if (this.card) { this.card = null; return null; } return this.near && this.open(this.near); }
  open(s: Story): Story { this.card = s; this.offer = null; this.known.add(s.id); return s; }
}
