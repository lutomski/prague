import { MAP, clockText, onMap, periodAt, signLight } from './menuModel.ts';
import { PLACES } from './places.ts';
import type { Place } from './places.ts';
import type { Story } from '../story/stories.ts';

/** To, czym menu steruje; samo nie zna gry. */
export interface Controls {
  weathers: readonly string[]; weather(): string; setWeather(w: string): void; cover(): number;
  times: Readonly<Record<string, number>>; hour(): number; /** od razu, przy przeciąganiu */ scrub(h: number): void; /** z przewinięciem nieba */ sweepTo(h: number): void; flowing(): boolean; setFlowing(v: boolean): void; pragueHour(): number;
  muted(): boolean; toggleSound(): void; cars(): boolean; setCars(v: boolean): void; qualities: Readonly<Record<string, string>>; quality(): string; setQuality(q: string): void;
  here(): { x: number; z: number; name: string; pl: string }; go(p: Place): void; resume(): void; auto(): void; stories: readonly Story[]; known(id: string): boolean; goStory(s: Story): void; route: { name: string; stops: readonly Story[]; active(): boolean; toggle(): void }; city: HTMLCanvasElement; cityBox: { x: number; z: number; w: number; h: number };
}
const KEYS: [string, string][] = [['W A S D', 'ruch'], ['mysz', 'rozglądanie'], ['Shift', 'szybciej'], ['kółko', 'przybliżenie'], ['E', 'rower, tramwaj, statek, krzesło'], ['H', 'historia miejsca'], ['T', 'spacer bez sterowania'], ['C', 'widok zza pleców'], ['P', 'zdjęcie'], ['B', 'dzwonek roweru'], ['M', 'dźwięk'], ['Esc', 'mapa i ustawienia']];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
const button = (cls: string, text: string, f: () => void) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = f; return b; };
let ids = 0;

export class Menu {
  private readonly c: Controls; private readonly strip: HTMLElement; private readonly host: HTMLElement; private open: { name: string; plate: HTMLElement; from: HTMLButtonElement } | null = null;
  private readonly values: (() => void)[] = []; private live: (() => void)[] = []; private tab: 'miejsca' | 'historie' = 'miejsca';
  constructor(c: Controls, strip: HTMLElement, host: HTMLElement) {
    this.c = c; this.strip = strip; this.host = host;
    const row = el('div', 'settings'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Ustawienia');
    row.append(this.setting('Pogoda', () => c.weather(), () => this.radios('Pogoda', c.weathers.map((w) => [w, w]), () => c.weather(), (w) => c.setWeather(w))),
      this.setting('Pora dnia', () => `${clockText(c.hour())}, ${periodAt(c.hour())}`, () => this.dayLine()),
      button('setting', '', () => { c.toggleSound(); this.refresh(); }), button('setting', '', () => { c.setCars(!c.cars()); this.refresh(); }), this.setting('Obraz', () => c.qualities[c.quality()], () => this.radios('Jakość obrazu', Object.entries(c.qualities), () => c.quality(), (q) => c.setQuality(q))),
      this.setting('Klawisze', () => 'pokaż', () => this.keyList()));
    row.lastElementChild!.classList.add('keys'); const sound = row.children[2] as HTMLButtonElement, label = el('span', 'name', 'Dźwięk'), value = el('span', 'value'); sound.append(label, value); this.values.push(() => { value.textContent = c.muted() ? 'wyłączony' : 'włączony'; });
    const road = row.children[3] as HTMLButtonElement, state = el('span', 'value'); road.append(el('span', 'name', 'Samochody'), state); this.values.push(() => { state.textContent = c.cars() ? 'jeżdżą' : 'wyłączone'; road.setAttribute('aria-pressed', String(c.cars())); });
    strip.prepend(row); this.refresh();
    addEventListener('pointerdown', (e) => { if (this.open && !this.open.plate.contains(e.target as Node) && !this.open.from.contains(e.target as Node)) this.closePlate(false); });
  }

  /** Pozycja paska: nazwa, bieżąca wartość i tabliczka z wyborem nad nią. */
  private setting(name: string, value: () => string, fill: () => HTMLElement): HTMLButtonElement {
    const b = button('setting', '', () => { const was = this.open?.name === name; this.closePlate(false); if (was) return;
      const plate = el('div', 'plate white popover'); plate.id = b.getAttribute('aria-controls')!; plate.append(fill()); this.strip.append(plate); const r = b.getBoundingClientRect(), w = plate.offsetWidth; plate.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, r.left))}px`;
      b.setAttribute('aria-expanded', 'true'); this.open = { name, plate, from: b }; (plate.querySelector<HTMLElement>('input:checked') ?? plate.querySelector<HTMLElement>('input, button'))?.focus(); });
    b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', `tabliczka-${++ids}`); const v = el('span', 'value'); b.append(el('span', 'name', name), v); this.values.push(() => { const t = value(); if (v.textContent !== t) v.textContent = t; }); return b;
  }
  /** Zamyka otwartą tabliczkę; zwraca, czy było co zamykać. */
  closePlate(focus = true): boolean { const o = this.open; if (!o) return false; this.open = null; this.live = []; o.plate.remove(); o.from.setAttribute('aria-expanded', 'false'); if (focus) o.from.focus(); return true; }

  private radios(title: string, items: [string, string][], now: () => string, pick: (v: string) => void): HTMLElement {
    const f = el('fieldset', 'choices'), name = `wybór-${++ids}`; f.append(el('legend', '', title));
    for (const [v, t] of items) { const l = el('label'), i = el('input'); i.type = 'radio'; i.name = name; i.value = v; i.checked = v === now(); i.onchange = () => { pick(v); this.refresh(); }; l.append(i, el('span', '', t)); f.append(l); }
    return f;
  }
  private dayLine(): HTMLElement {
    const c = this.c, box = el('div', 'day'), id = `doba-${++ids}`, head = el('label', 'dayhead', 'Pora dnia'), now = el('output', 'hour'), line = el('input', 'line'), marks = el('div', 'marks'); head.htmlFor = id; line.id = id; line.type = 'range'; line.min = '0'; line.max = '23.75'; line.step = '0.25';
    let held = false, resume = false; const release = () => { if (held) { held = false; if (resume) c.setFlowing(true); } };
    line.oninput = () => { if (!held) { held = true; resume = c.flowing(); c.setFlowing(false); } c.scrub(+line.value); this.refresh(); }; line.onchange = release; line.onblur = release;
    const mark = (t: string, h: number) => { const b = button('', t, () => { c.sweepTo(h); this.refresh(); }); b.style.left = `${(h / 24) * 100}%`; return b; }; marks.append(...Object.entries(c.times).map(([t, h]) => mark(t, h)));
    const foot = el('div', 'dayfoot'), flow = el('label'), check = el('input'); check.type = 'checkbox'; check.checked = c.flowing(); check.onchange = () => c.setFlowing(check.checked); flow.append(check, el('span', '', 'Czas płynie, cała doba w 40 minut'));
    const real = button('link', '', () => { c.sweepTo(c.pragueHour()); this.refresh(); }); foot.append(real, flow); box.append(head, now, line, marks, foot);
    const show = () => { const h = c.hour(), p = c.pragueHour(), same = Math.abs(h - p) < 0.1; now.textContent = `${clockText(h)}, ${periodAt(h)}`; if (!held) line.value = String(Math.min(23.75, h)); line.setAttribute('aria-valuetext', now.textContent); real.textContent = `Teraz w Pradze: ${clockText(p)}`; real.setAttribute('aria-pressed', String(same)); if (!held) check.checked = c.flowing(); };
    this.live.push(show); show(); return box;
  }
  private keyList(): HTMLElement { const d = el('dl', 'keylist'); for (const [k, t] of KEYS) d.append(el('dt', '', k), el('dd', '', t)); return d; }

  /** Mapa i lista miejsc od zachodu na wschód. */
  fill() {
    const c = this.c, here = c.here(), sign = el('header', 'plate red sign small'), h = el('h2', '', here.name || 'Praha'); h.lang = 'cs'; sign.append(h, el('p', '', here.pl || 'Tu jesteś'));
    const board = el('div', 'plate white board'), left = el('div', 'left'), map = el('canvas', 'city'), acts = el('div', 'acts'), list = el('ol', 'places'), tales = this.tab === 'historie', places = [...(tales ? c.stories : PLACES)].sort((a, b) => a.at[0] - b.at[0]); map.setAttribute('aria-hidden', 'true'); list.setAttribute('aria-label', tales ? 'Historie, od zachodu na wschód' : 'Miejsca, od zachodu na wschód');
    const unfold = (li: HTMLElement, b: HTMLButtonElement, s: Story) => {
      const was = li.querySelector('.told'); list.querySelectorAll('.told').forEach((o) => o.remove()); list.querySelectorAll('[aria-expanded]').forEach((o) => o.setAttribute('aria-expanded', 'false')); if (was) return;
      const d = el('div', 'told'), src = el('p', 'sources', 'Źródła: '); s.sources.forEach(([t, u], k) => { const a = el('a', '', t); a.href = u; a.target = '_blank'; a.rel = 'noreferrer'; if (k) src.append(', '); src.append(a); });
      const go = button('link', 'Idę tam', () => c.goStory(s)); go.setAttribute('aria-label', `Idę tam: ${s.pl}`); d.append(el('p', '', s.text), go, src); li.append(d); b.setAttribute('aria-expanded', 'true'); li.scrollIntoView({ block: 'nearest' });
    };
    let lit = -1; const draw = () => this.draw(map, places, lit, here), light = (i: number) => { if (i !== lit) { lit = i; [...list.children].forEach((o, k) => o.classList.toggle('lit', k === i)); draw(); } };
    const near = (e: PointerEvent) => { const r = map.getBoundingClientRect(); let best = -1, d = 22; places.forEach((p, i) => { const [u, v] = onMap(p.at), q = Math.hypot(u * r.width - (e.clientX - r.left), v * r.height - (e.clientY - r.top)); if (q < d) { d = q; best = i; } }); return best; };
    map.onpointermove = (e) => { const i = near(e); map.style.cursor = i < 0 ? '' : 'pointer'; light(i); }; map.onpointerleave = () => light(-1); map.onclick = (e) => { const i = near(e as PointerEvent); if (i >= 0) (list.children[i].querySelector('button') as HTMLButtonElement).click(); };
    places.forEach((p, i) => { const li = el('li'), story = 'text' in p ? p : null, b = button('', '', () => (story ? unfold(li, b, story) : c.go(p as Place))), cs = el('span', 'cs', story ? story.cs : (p as Place).name); cs.lang = 'cs'; if (story) b.setAttribute('aria-expanded', 'false'); b.append(el('i', 'number', String(i + 1)), el('b', '', p.pl), cs); if (story && c.known(story.id)) b.append(el('span', 'seen', 'już znasz')); b.onpointerenter = b.onfocus = () => light(i); b.onpointerleave = b.onblur = () => light(-1); li.append(b); list.append(li); });
    const back = button('plate blue', 'Wracam na spacer', () => c.resume()); back.append(el('kbd', '', 'Esc')); const drift = button('link', 'Spacer bez sterowania', () => c.auto()); drift.append(el('kbd', '', 'T')); acts.append(back, drift);
    left.append(map, acts); const right = el('section'); right.append(this.tabs());
    if (tales) { const r = el('div', 'route'), on = c.route.active(), b = button('link', on ? 'Kończę trasę' : 'Prowadź mnie', () => c.route.toggle()); r.append(el('b', '', c.route.name), el('p', '', `${c.route.stops.length} przystanków, około 25 minut. Spacer prowadzi sam, a na każdym czeka historia.`), b); right.append(r); } right.append(list); board.append(left, right); this.host.replaceChildren(sign, board); draw(); this.light();
  }
  private tabs(): HTMLElement {
    const f = el('fieldset', 'tabs'), name = `lista-${++ids}`; f.append(el('legend', 'sr', 'Dokąd teraz?'));
    for (const [v, t] of [['miejsca', 'Miejsca'], ['historie', 'Historie']] as const) { const l = el('label'), i = el('input'); i.type = 'radio'; i.name = name; i.checked = v === this.tab; i.onchange = () => { this.tab = v; this.fill(); this.host.querySelector<HTMLElement>('.tabs input:checked')?.focus(); }; l.append(i, el('span', '', t)); f.append(l); }
    return f;
  }
  private draw(m: HTMLCanvasElement, places: readonly (Place | Story)[], lit: number, here: { x: number; z: number }) {
    const w = m.clientWidth || 600, h = (w * MAP.h) / MAP.w, d = Math.min(2, devicePixelRatio), g = m.getContext('2d')!, c = this.c, k = c.city.width / c.cityBox.w; m.width = w * d; m.height = h * d; g.scale(d, d);
    g.filter = 'saturate(.35) brightness(1.1)'; g.drawImage(c.city, (MAP.x - c.cityBox.x) * k, (MAP.z - c.cityBox.z) * k, MAP.w * k, MAP.h * k, 0, 0, w, h); g.filter = 'none'; g.textAlign = 'center'; g.textBaseline = 'middle';
    // Znaczniki, które by się nakryły, rozsuwają się, także od kropki „tu jesteś”; cienka kreska prowadzi do właściwego punktu.
    const at = places.map((p) => { const [u, v] = onMap(p.at); return [u * w, v * h, u * w, v * h]; }); const [mu, mv] = onMap([here.x, here.z]), me = [mu * w, mv * h];
    for (let q = 0; q < 40; q++) { for (const a of at) { const x = a[0] - me[0], y = a[1] - me[1], L = Math.hypot(x, y), s = 21 - L; if (s > 0) { a[0] += (L ? x / L : 1) * s; a[1] += (L ? y / L : 0) * s; } } for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) { const x = at[j][0] - at[i][0], y = at[j][1] - at[i][1], L = Math.hypot(x, y) || 1, s = (25 - L) / 2; if (s > 0) { at[i][0] -= (x / L) * s; at[i][1] -= (y / L) * s; at[j][0] += (x / L) * s; at[j][1] += (y / L) * s; } } }
    at.forEach(([x, y, u, v]) => { g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.strokeStyle = '#123f8c'; g.lineWidth = 1.5; g.stroke(); });
    at.forEach(([x, y], i) => { const r = i === lit ? 14 : 11; g.fillStyle = i === lit ? '#b3171d' : '#123f8c'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.roundRect(x - r, y - r, r * 2, r * 2, 3); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = `600 ${i === lit ? 17 : 14}px "Barlow Semi Condensed", sans-serif`; g.fillText(String(i + 1), x, y + 1); });
    g.beginPath(); g.arc(me[0], me[1], 6, 0, 7); g.fillStyle = '#b3171d'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke();
  }

  refresh() { for (const f of this.values) f(); for (const f of this.live) f(); this.light(); }
  private light() { const l = signLight(this.c.hour(), this.c.cover()); for (const s of document.querySelectorAll<HTMLElement>('.sign')) { s.style.setProperty('--sun', `${(l.x * 200 - 100).toFixed(1)}%`); s.style.setProperty('--shine', l.strength.toFixed(3)); } }
}
