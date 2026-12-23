/** Głośność źródła 0..1 zależnie od odległości; poza zasięgiem dokładnie zero. */
export function loudness(d: number, range: number): number { const k = Math.max(0, 1 - d / range); return k * k; }
/** Płynne przejście do nowej głośności. Najpierw kasuje wcześniejsze plany, bo inaczej rampa startowa cofa wyciszenie. */
export function fade(g: AudioParam, to: number, t: number) { const v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); g.setTargetAtTime(to, t, 0.15); }
