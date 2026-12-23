import { BEDS, HITS, SLOT, STEPS, TRACKS, fade, levels, loudness, variant } from './mix.ts';
import type { Bed, Hear, Hit, Track } from './mix.ts';

const FULL = 1.35, EDGE = 0.3;
/** Dźwięk z nagrań w public/audio (powstają skryptem scripts/build-sounds.py). Wczytuje się po starcie, więc nie opóźnia spaceru. */
export class Sound {
  muted = false;
  private ctx: AudioContext | null = null; private master!: GainNode; private wet!: ConvolverNode;
  private readonly bed: Partial<Record<Bed | Track, GainNode>> = {}; private readonly shot = new Map<string, AudioBuffer>(); private readonly music: HTMLAudioElement[] = [];
  private step = 0; private lastStep = -1;

  /** Brak dźwięku nie może zatrzymać spaceru: po awarii gra jest po prostu cicha. */
  start() {
    if (this.ctx) { this.pause(false); return; }
    try { this.build(); } catch (e) { console.warn('Dźwięk nie wystartował', e); const c = this.ctx as AudioContext | null; this.ctx = null; c?.close().catch(() => {}); }
  }
  private build() {
    const c = (this.ctx = new AudioContext());
    this.master = c.createGain(); this.master.gain.value = 0; this.master.gain.linearRampToValueAtTime(this.muted ? 0 : FULL, c.currentTime + 2.5);
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -10; this.master.connect(lim).connect(c.destination);
    // Pogłos ulicy, tylko dla dzwonów i dzwonków.
    const ir = c.createBuffer(2, c.sampleRate * 1.8, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.exp((-i / c.sampleRate) * 3.4) * 0.3; }
    this.wet = c.createConvolver(); this.wet.buffer = ir; this.wet.connect(this.master);
    // Muzyka musi ruszyć w chwili kliknięcia, inaczej przeglądarka ją zablokuje.
    for (const n of TRACKS) { const a = new Audio(`./audio/${n}.mp3`); a.loop = true; c.createMediaElementSource(a).connect(this.gain(n)); this.music.push(a); a.play().catch(() => {}); }
    for (const n of Object.keys(BEDS) as Bed[]) void this.load(n, (b) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = EDGE; s.loopEnd = EDGE + BEDS[n]; s.connect(this.gain(n)); s.start(0, EDGE + Math.random() * BEDS[n] * 0.9); });
    for (const n of [...HITS, ...Object.keys(STEPS)]) void this.load(n, (b) => this.shot.set(n, b));
  }
  private gain(n: Bed | Track): GainNode { const g = this.ctx!.createGain(); g.gain.value = 0; g.connect(this.master); return (this.bed[n] = g); }
  private async load(n: string, ready: (b: AudioBuffer) => void) {
    const c = this.ctx!; try { const r = await fetch(`./audio/${n}.mp3`); if (!r.ok) throw new Error(String(r.status)); ready(await c.decodeAudioData(await r.arrayBuffer())); } catch (e) { console.warn(`Brak dźwięku: ${n}`, e); }
  }
  toggle(): boolean { this.muted = !this.muted; if (this.ctx) fade(this.master.gain, this.muted ? 0 : FULL, this.ctx.currentTime); return this.muted; }
  pause(p: boolean) { if (!this.ctx) return; (p ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); for (const a of this.music) if (p) a.pause(); else a.play().catch(() => {}); }

  /** Pojedyncze nagranie; `from` i `len` wycinają fragment, `wet` dodaje pogłos. */
  private play(n: Hit | keyof typeof STEPS, vol: number, { wet = 0, rate = 1, delay = 0, from = 0, len }: { wet?: number; rate?: number; delay?: number; from?: number; len?: number } = {}) {
    const c = this.ctx, b = this.shot.get(n); if (!c || !b || vol < 0.002) return;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(this.master); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w).connect(this.wet); } s.start(c.currentTime + delay, from, len);
  }
  /** Dzwonek Śmierci, kogut i dzwon wieży ratusza; głośność zależy od odległości od Orloja. */
  orloj(cue: 'śmierć' | 'kogut' | 'godzina', d: number) {
    const near = loudness(d, 75); if (cue === 'godzina') this.play('tower-bell', 0.75 * loudness(d, 420), { wet: 0.5 }); else if (cue === 'śmierć') this.play('death-bell', 0.4 * near, { wet: 0.3 }); else this.play('rooster', 0.45 * near, { wet: 0.4 });
  }
  tramBell(d: number) { this.play('tram-bell', 0.5 * loudness(d, 90), { wet: 0.3 }); }
  bicycleBell() { this.play('bike-bell', 0.35, { wet: 0.2 }); }
  /** Dzwonek i drzwi tramwaju. */
  chime() { this.play('doors', 0.4); }
  /** Brzęk filiżanki o spodek. */
  cup() { this.play('cup', 0.3, { delay: 0.7 }); }
  /** Drzwi i zapowiedzi metra, z pogłosem hali. */
  metro(cue: 'metro-doors' | 'metro-closing' | 'metro-next-malostranska' | 'metro-next-staromestska') { this.play(cue, cue === 'metro-doors' ? 0.4 : 0.34, { wet: 0.22 }); }
  flutter() { this.play('pigeons', 0.4, { rate: 0.94 + Math.random() * 0.12 }); }

  update(h: Hear) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const t = c.currentTime, v = levels(h); for (const n of Object.keys(v) as (Bed | Track)[]) this.bed[n]?.gain.setTargetAtTime(v[n], t, 0.4);
    // Krok co 0.72 m; na rowerze gra pętla opon.
    const s = Math.floor(h.travelled / 0.72);
    if (s !== this.step) { this.step = s; if (h.moving > 0.3 && !h.bike) { const n = h.snow > 0.5 ? 'snow-steps' : 'steps', i = (this.lastStep = variant(STEPS[n], this.lastStep < STEPS[n] ? this.lastStep : -1, Math.random())); this.play(n, (n === 'steps' ? 0.22 : 0.26) * (0.85 + Math.random() * 0.3), { from: i * SLOT, len: SLOT, rate: 0.96 + Math.random() * 0.08 }); } }
  }
}
