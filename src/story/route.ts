import { STORIES } from './stories.ts';
import type { Story } from './stories.ts';

/** Trasa: przystanki po kolei. Pamięta, dokąd idziemy, także gdy gość zboczy z drogi. */
export class Route {
  readonly stops: readonly Story[]; private i = -1;
  constructor(stops: readonly Story[]) { this.stops = stops; }
  get active(): boolean { return this.i >= 0; }
  /** Dokąd iść teraz: ten sam przystanek, dopóki gość do niego nie dotrze. */
  get goal(): Story | null { return this.stops[this.i] ?? null; }
  begin() { this.i = 0; }
  end() { this.i = -1; }
  /** Gość stoi na przystanku. Po ostatnim trasa się kończy. */
  arrive(): Story | null { const s = this.goal; if (s) this.i = this.i + 1 < this.stops.length ? this.i + 1 : -1; return s; }
}
export const ROUTE = {
  name: 'Od Orloja pod Ścianę Lennona', from: [745, -40] as [number, number],
  stops: ['týn', 'południk', 'krzyże', 'skrzydło', 'orloj', 'wieża-mostowa', 'wieże-malostrańskie', 'lennon'].map((id) => STORIES.find((s) => s.id === id)!),
};
