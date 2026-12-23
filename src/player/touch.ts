import type { Intent } from './controller.ts';

const RADIUS = 56, DEAD = 7;
/** Dwa kciuki: lewa część ekranu chodzi, prawa się rozgląda. Gałka pojawia się tam, gdzie spadł palec. */
export class Touch {
  /** Środek gałki i położenie palca, do narysowania. */
  stick: { id: number; x0: number; y0: number; x: number; y: number } | null = null;
  private eye: { id: number; x: number; y: number } | null = null;
  down(id: number, x: number, y: number, width: number, _height: number) { if (!this.stick && x < width * 0.45) this.stick = { id, x0: x, y0: y, x, y }; else if (!this.eye) this.eye = { id, x, y }; }
  /** Zwraca przesunięcie wzroku albo `null`, gdy to nie palec od rozglądania. */
  move(id: number, x: number, y: number): [number, number] | null {
    if (this.stick?.id === id) { this.stick.x = x; this.stick.y = y; return null; }
    if (this.eye?.id !== id) return null; const d: [number, number] = [x - this.eye.x, y - this.eye.y]; this.eye.x = x; this.eye.y = y; return d;
  }
  up(id: number) { if (this.stick?.id === id) this.stick = null; if (this.eye?.id === id) this.eye = null; }
  clear() { this.stick = this.eye = null; }
  /** Bieg dopiero wtedy, gdy palec wyjdzie wyraźnie poza gałkę. */
  intent(): Intent | null {
    const s = this.stick; if (!s) return null; const dx = s.x - s.x0, dy = s.y - s.y0, d = Math.hypot(dx, dy); if (d <= DEAD) return { forward: 0, side: 0, fast: false };
    const k = Math.min(1, (d - DEAD) / (RADIUS - DEAD)) / d; return { forward: 0 - dy * k, side: dx * k, fast: d > RADIUS * 1.6 };
  }
}
