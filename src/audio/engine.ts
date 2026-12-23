import { fade, loudness } from './mix.ts';

/** Cały dźwięk powstaje na żywo w Web Audio: szumy, dzwony, kroki i spokojna muzyka. */
export interface Hear { crowd: number; river: number; trees: number; tram: number; busker: number; moving: number; bike: boolean; travelled: number; rain: number; snow: number; night: number }
export class Sound {
  muted = false;
  private ctx: AudioContext | null = null; private master!: GainNode; private wet!: ConvolverNode;
  private readonly bed: Record<string, GainNode> = {}; private noise!: AudioBuffer;
  private nextNote = 0; private nextBird = 0; private nextCricket = 0; private step = 0; private bar = 0; private nextBusk = 0; private buskI = 0;

  /** Brak dźwięku nie może zatrzymać spaceru: po awarii gra jest po prostu cicha. */
  start() {
    if (this.ctx) { this.ctx.resume().catch(() => {}); return; }
    try { this.build(); } catch (e) { console.warn('Dźwięk nie wystartował', e); const c = this.ctx as AudioContext | null; this.ctx = null; c?.close().catch(() => {}); }
  }
  private build() {
    const c = (this.ctx = new AudioContext());
    this.master = c.createGain(); this.master.gain.value = 0; this.master.gain.linearRampToValueAtTime(this.muted ? 0 : 0.8, c.currentTime + 2.5);
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -12; this.master.connect(lim).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate); const d = this.noise.getChannelData(0); let b = 0;
    for (let i = 0; i < d.length; i++) { b = b * 0.96 + (Math.random() * 2 - 1) * 0.12; d[i] = b; }
    // Szew pętli wygładzony, żeby nie było trzasku.
    for (let i = 0; i < 4000; i++) { const k = i / 4000; d[d.length - 4000 + i] = d[d.length - 4000 + i] * (1 - k) + d[i] * k; }
    const ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.exp((-i / c.sampleRate) * 2.8) * 0.35; }
    this.wet = c.createConvolver(); this.wet.buffer = ir; this.wet.connect(this.master);
    this.layer('river', 480, 0.6, 1); this.layer('trees', 3200, 0.4, 1.4); this.layer('air', 220, 0.5, 0.5); this.bed.air.gain.value = 0.08; this.layer('tram', 140, 1.2, 0.8); this.layer('wheel', 1500, 0.8, 1.2); this.layer('rain', 2300, 0.35, 1.7); this.layer('drops', 5200, 0.9, 2);
    // Gwar: kilka pasm o częstotliwościach mowy, każde faluje w innym rytmie.
    const crowd = c.createGain(); crowd.gain.value = 0; crowd.connect(this.master); crowd.connect(this.wet); this.bed.crowd = crowd;
    for (let i = 0; i < 9; i++) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = 0.8 + i * 0.09; f.type = 'bandpass'; f.frequency.value = 240 + i * 170; f.Q.value = 7; g.gain.value = 0.32; l.frequency.value = 1.7 + i * 0.61; lg.gain.value = 0.28; l.connect(lg).connect(g.gain); s.connect(f).connect(g).connect(crowd); s.start(0, i * 0.4); l.start(); }
    this.nextNote = this.nextBird = this.nextBusk = c.currentTime + 1.5;
  }
  private layer(name: string, freq: number, q: number, rate: number) { const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = rate; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f).connect(g).connect(this.master); s.start(); this.bed[name] = g; }
  toggle(): boolean { this.muted = !this.muted; if (this.ctx) fade(this.master.gain, this.muted ? 0 : 0.8, this.ctx.currentTime); return this.muted; }
  pause(p: boolean) { if (this.ctx) void (p ? this.ctx.suspend() : this.ctx.resume()); }

  private tone(f: number, t: number, len: number, vol: number, type: OscillatorType, wet = 0.5, attack = 0.01) { const c = this.ctx!, o = c.createOscillator(), g = c.createGain(), w = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len); w.gain.value = wet; o.connect(g); g.connect(this.master); g.connect(w).connect(this.wet); o.start(t); o.stop(t + len + 0.05); }
  private tick(freq: number, vol: number, len = 0.05) { const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.1; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(this.master); s.start(t, Math.random() * 3, len + 0.02); }
  bell(f = 164, vol = 0.12, at = 0) { if (!this.ctx) return; const t = this.ctx.currentTime + at; for (const [k, v, l] of [[0.5, 0.7, 6], [1, 1, 4.5], [1.19, 0.6, 3.5], [1.5, 0.45, 2.6], [2, 0.6, 2.2], [2.74, 0.25, 1.3], [3.76, 0.15, 0.8]]) this.tone(f * k, t, l, vol * v, 'sine', 1, 0.004); }
  /** Dzwonek Śmierci, kogut i dzwon wieży ratusza; głośność zależy od odległości od Orloja. */
  orloj(cue: 'śmierć' | 'kogut' | 'godzina', d: number) {
    const near = loudness(d, 75), far = loudness(d, 420), c = this.ctx; if (!c) return;
    if (cue === 'godzina') { if (far > 0.002) this.bell(147, 0.02 + 0.13 * far); return; } if (near < 0.002) return; const t = c.currentTime;
    if (cue === 'śmierć') { for (const [f, v] of [[1240, 0.035], [2510, 0.014], [3390, 0.007]]) this.tone(f, t, 0.9, v * near, 'sine', 0.5, 0.002); return; }
    // Mechaniczny kogut: miech wydmuchuje trzy chrapliwe dźwięki, ostatni opada.
    for (const [q, f, to, l] of [[0, 520, 640, 0.22], [0.27, 700, 760, 0.2], [0.52, 860, 430, 0.95]]) for (const [m, v] of [[1, 0.05], [1.51, 0.022], [2.02, 0.016]]) { const o = c.createOscillator(), g = c.createGain(), w = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * m, t + q); o.frequency.exponentialRampToValueAtTime(to * m, t + q + l); g.gain.setValueAtTime(0, t + q); g.gain.linearRampToValueAtTime(v * near, t + q + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + q + l); w.gain.value = 0.4; o.connect(g); g.connect(this.master); g.connect(w).connect(this.wet); o.start(t + q); o.stop(t + q + l + 0.05); }
  }
  tramBell(d: number) { const v = loudness(d, 90); if (!this.ctx || !v) return; const t = this.ctx.currentTime; for (const q of [0, 0.16]) for (const f of [1870, 2790]) this.tone(f, t + q, 0.5, 0.05 * v, 'sine', 0.5, 0.002); }
  bicycleBell() { if (!this.ctx) return; const t = this.ctx.currentTime; for (const q of [0, 0.09, 0.34, 0.43]) this.tone(2650 + q * 60, t + q, 0.45, 0.05, 'sine', 0.4, 0.002); }
  /** Dzwonek drzwi tramwaju. */
  chime() { if (!this.ctx) return; const t = this.ctx.currentTime; for (const [q, f] of [[0, 880], [0.18, 659]]) this.tone(f, t + q, 0.45, 0.04, 'sine', 0.35, 0.004); }
  /** Brzęk filiżanki o spodek. */
  cup() { if (!this.ctx) return; const t = this.ctx.currentTime + 0.7; for (const [q, f, v] of [[0, 3150, 0.03], [0.07, 4300, 0.018], [0.34, 2900, 0.014]]) this.tone(f, t + q, 0.28, v, 'sine', 0.35, 0.001); }
  flutter() { if (this.ctx) for (let i = 0; i < 7; i++) setTimeout(() => this.ctx && this.tick(900 + Math.random() * 500, 0.22, 0.06), i * 55); }

  update(h: Hear) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const t = c.currentTime, set = (n: string, v: number) => this.bed[n].gain.setTargetAtTime(v, t, 0.4);
    set('crowd', 0.05 + h.crowd * 0.5); set('river', h.river * 0.5); set('trees', h.trees * 0.16); set('tram', loudness(h.tram, 70) * 1.3); set('wheel', h.bike ? Math.min(1, h.moving / 7) * 0.14 : 0);
    set('rain', h.rain * 0.3); set('drops', h.rain * 0.16);
    // Kroki na bruku co 0.72 m, na rowerze cykanie piasty.
    const every = h.bike ? 0.55 : 0.72, s = Math.floor(h.travelled / every);
    if (s !== this.step) { this.step = s; if (h.moving > 0.3) { if (h.bike) this.tick(3400, 0.035, 0.012); else if (h.snow > 0.5) { this.tick(900 + Math.random() * 250, 0.3, 0.13); this.tick(2600 + Math.random() * 500, 0.07, 0.1); } else { this.tick(210 + Math.random() * 60, 0.75, 0.07); this.tick(1900 + Math.random() * 500, 0.1, 0.035); } } }
    if (t > this.nextBird) { this.nextBird = t + 1.2 + Math.random() * 5; const v = (0.008 + h.trees * 0.03) * (1 - h.rain * 0.9) * (1 - h.night) * (1 - h.snow * 0.6) + 0.0001, f = 2600 + Math.random() * 1500; for (let i = 0, n = 2 + Math.floor(Math.random() * 5); i < n; i++) this.tone(f * (1 + Math.sin(i * 2.1) * 0.13), t + i * 0.11, 0.09, v, 'sine', 0.7, 0.015); }
    // Nocą zamiast ptaków cykają świerszcze, tylko w zieleni i bez deszczu.
    if (h.night > 0.5 && h.rain + h.snow < 0.2 && t > this.nextCricket) { this.nextCricket = t + 0.7 + Math.random() * 0.8; const v = h.trees * 0.011 * h.night; if (v > 0.002) for (let i = 0; i < 4; i++) this.tone(4350 + (i % 2) * 40, t + i * 0.055, 0.045, v, 'sine', 0.3, 0.008); }
    // Muzyka w tle: rozłożone akordy fortepianowe, dużo ciszy.
    if (t > this.nextNote) {
      const ch = [[0, 4, 7, 11, 14], [-3, 0, 4, 7, 12], [-7, -3, 0, 4, 9], [-5, -1, 2, 5, 9]][Math.floor(this.bar / 2) % 4], base = 261.63;
      this.nextNote = t + 4.2; this.bar++; this.tone(base * 2 ** ((ch[0] - 24) / 12), t, 5.5, 0.05, 'sine', 0.6, 0.05);
      ch.forEach((n, i) => { if (Math.random() < 0.82) this.tone(base * 2 ** (n / 12), t + i * 0.42 + Math.random() * 0.03, 3.6, 0.026, 'triangle', 0.9, 0.012); });
      if (Math.random() < 0.45) this.tone(base * 2 ** ((ch[2 + Math.floor(Math.random() * 3)] + 12) / 12), t + 2.5, 3, 0.02, 'triangle', 1, 0.015);
    }
    // Akordeonista na moście gra własnego walca.
    const v = loudness(h.busker, 55);
    if (t > this.nextBusk) { const mel = [9, 12, 16, 14, 12, 11, 12, 9, 4, 5, 9, 12, 11, 9, 8, 9, 4, 0, 2, 5, 9, 8, 11, 9], b = 0.36; if (v > 0.002) { const n = mel[this.buskI % mel.length], f = 261.63 * 2 ** (n / 12); for (const k of [1, 1.006]) this.tone(f * k, t, b * 1.5, 0.045 * v, 'sawtooth', 0.5, 0.05); if (this.buskI % 3 === 0) this.tone(130.8 * 2 ** ([-3, 2, 4, -3][Math.floor(this.buskI / 6) % 4] / 12), t, b * 1.2, 0.05 * v, 'triangle', 0.4, 0.03); } this.buskI++; this.nextBusk = t + b; }
  }
}
