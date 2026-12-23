# Plan artystyczny

**Podstawa:** kod, dane mapy i zrzuty','docs/research/art-direction.md','# Plan artystyczny\n\n')
def sub(f,*prs):
  s=open(f).read()
  for a,b in prs:
      assert s.count(a)==1,(f,s.count(a),a[:90]); s=s.replace(a,b)
  open(f,'w').write(s)
sub('src/story/stories.ts',("at: [-505, -150], r: 17","at: [-490, -156], r: 17"))
sub('index.html',('      <div class="clock"','      <div class="tale" id="tale"></div>\n      <div class="sr" id="voice" aria-live="polite"></div>\n      <div class="clock"'))
sub('src/ui/menu.ts',
("import type { Place } from './places.ts';","import type { Place } from './places.ts';\nimport type { Story } from '../story/stories.ts';"),
("resume(): void; auto(): void;","resume(): void; auto(): void; stories: readonly Story[]; known(id: string): boolean; goStory(s: Story): void;"),
("['T', 'spacer bez sterowania']","['H', 'historia miejsca'], ['T', 'spacer bez sterowania']"),
("private live: (() => void)[] = [];","private live: (() => void)[] = []; private tab: 'miejsca' | 'historie' = 'miejsca';"),
("title = el('h3', '', 'Dokąd teraz?'), places = [...PLACES].sort((a, b) => a.at[0] - b.at[0]);","tales = this.tab === 'historie', places = [...(tales ? c.stories : PLACES)].sort((a, b) => a.at[0] - b.at[0]);"),
(" title.id = 'dokąd'; list.setAttribute('aria-labelledby', 'dokąd');"," list.setAttribute('aria-label', tales ? 'Historie, od zachodu na wschód' : 'Miejsca, od zachodu na wschód');"),
("if (i >= 0) c.go(places[i]); };","if (i >= 0) (list.children[i].querySelector('button') as HTMLButtonElement).click(); };"),
("places.forEach((p, i) => { const li = el('li'), b = button('', '', () => c.go(p)), cs = el('span', 'cs', p.name); cs.lang = 'cs';","places.forEach((p, i) => { const li = el('li'), story = 'text' in p ? p : null, b = button('', '', () => (story ? unfold(li, b, story) : c.go(p as Place))), cs = el('span', 'cs', story ? story.cs : (p as Place).name); cs.lang = 'cs'; if (story) b.setAttribute('aria-expanded', 'false');"),
("b.append(el('i', 'number', String(i + 1)), el('b', '', p.pl), cs);","b.append(el('i', 'number', String(i + 1)), el('b', '', p.pl), cs); if (story && c.known(story.id)) b.append(el('span', 'seen', 'już znasz'));"),
("right.append(title, list);","right.append(this.tabs(), list);"),
("    let lit = -1;","    const unfold = (li: HTMLElement, b: HTMLButtonElement, s: Story) => {\n      const was = li.querySelector('.told'); list.querySelectorAll('.told').forEach((o) => o.remove()); list.querySelectorAll('[aria-expanded]').forEach((o) => o.setAttribute('aria-expanded', 'false')); if (was) return;\n      const d = el('div', 'told'), src = el('p', 'sources', 'Źródła: '); s.sources.forEach(([t, u], k) => { const a = el('a', '', t); a.href = u; a.target = '_blank'; a.rel = 'noreferrer'; if (k) src.append(', '); src.append(a); });\n      const go = button('link', 'Idę tam', () => c.goStory(s)); go.setAttribute('aria-label', `Idę tam: ${s.pl}`); d.append(el('p', '', s.text), go, src); li.append(d); b.setAttribute('aria-expanded', 'true'); li.scrollIntoView({ block: 'nearest' });\n    };\n    let lit = -1;"),
("  private draw(m: HTMLCanvasElement, places: Place[],","""  private tabs(): HTMLElement {
  const f = el('fieldset', 'tabs'), name = `lista-${++ids}`; f.append(el('legend', 'sr', 'Dokąd teraz?'));
  for (const [v, t] of [['miejsca', 'Miejsca'], ['historie', 'Historie']] as const) { const l = el('label'), i = el('input'); i.type = 'radio'; i.name = name; i.checked = v === this.tab; i.onchange = () => { this.tab = v; this.fill(); this.host.querySelector<HTMLElement>('.tabs input:checked')?.focus(); }; l.append(i, el('span', '', t)); f.append(l); }
  return f;
}
private draw(m: HTMLCanvasElement, places: readonly (Place | Story)[],"""),
)
sub('src/ui/smalt.css',
(".dayhead, .board h3 {",".dayhead {"),
(".hud { position: fixed;",""".tabs { display: flex; gap: 24px; margin: 0 0 8px; padding: 0; border: 0; } .tabs label { cursor: pointer; } .tabs input { position: absolute; opacity: 0; } .tabs span { display: block; padding: 2px 0; font: 600 20px/28px var(--signs); color: var(--grey); } .tabs input:checked + span { color: var(--ink); box-shadow: 0 3px 0 var(--blue); } .tabs label:hover span { color: var(--ink); } .tabs input:focus-visible + span { outline: 3px solid var(--ink); outline-offset: 4px; }
.board { max-height: 100%; } .places { max-height: 352px; overflow: auto; } .places .seen { grid-column: 2; color: var(--grey); font-size: 13px; line-height: 16px; } .told { padding: 2px 8px 12px 40px; line-height: 23px; } .told p { margin: 0 0 6px; } .told .sources { color: var(--grey); font-size: 13px; line-height: 18px; } .told a { color: var(--blue); }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

/* Historia miejsca: zaproszenie i karta nad czerwoną tabliczką. */
.tale { position: absolute; left: 28px; bottom: 118px; max-width: calc(100vw - 56px); } .tale > * { pointer-events: auto; background: var(--enamel); border-radius: 3px; box-shadow: var(--contact); animation: put .16s; }
.tale .offer { min-height: 42px; padding: 8px 18px; font-weight: 600; } .tale .offer:hover { text-decoration: underline; text-decoration-color: var(--blue); text-underline-offset: 4px; } .tale kbd { margin: 0 10px 0 0; }
.tale .card { width: min(400px, calc(100vw - 24px)); max-height: calc(100vh - 150px); overflow: auto; padding: 18px 22px; } .card h2 { margin: 0; font: 600 22px/28px var(--signs); } .card .cs { color: var(--grey); font-size: 14px; line-height: 18px; } .card .where { margin: 8px 0 0; color: var(--blue); font-weight: 600; } .card .text { margin: 10px 0 14px; font-size: 18px; line-height: 27px; } .card button { min-height: 32px; padding: 0; font-weight: 600; }

.hud { position: fixed;"""),
("@media (max-width: 700px) {","@media (max-width: 1100px), (max-height: 520px) { .tale { left: 12px; top: 12px; bottom: auto; } }\n@media (max-width: 700px) {"),
)
m='src/main.ts'
sub(m,
("import { WalkGraph }","import { Gaze, Guide } from './story/guide.ts';\nimport type { Target } from './story/guide.ts';\nimport { whereIs } from './story/guide.ts';\nimport { STORIES } from './story/stories.ts';\nimport type { Story } from './story/stories.ts';\nimport { Tale } from './ui/tale.ts';\nimport { WalkGraph }"),
("const look = (dx: number, dy: number) => { const k","const look = (dx: number, dy: number) => { if (dx || dy) gaze.cancel(); const k"),
("if (/^(Key[WASD]|Arrow)/.test(e.code)) { auto.stop(); auto.lost = false;","if (/^(Key[WASD]|Arrow)/.test(e.code)) { auto.stop(); auto.lost = false; onward = false; gaze.cancel();"),
("    if (e.code === 'KeyC') behind","    if (e.code === 'KeyH') tell();\n    if (e.code === 'KeyC') behind"),
("const teleport = (p: (typeof PLACES)[number]) => { if (bike)","const teleport = (p: (typeof PLACES)[number]) => { gaze.cancel(); onward = false; if (bike)"),
("  const showStrip =","""  // Historie miejsc: karta tylko na życzenie, a wzrok obraca się raz, gdy gość o nią poprosi.
let onward = false; const calm = matchMedia('(prefers-reduced-motion: reduce)'), gaze = new Gaze(), known = new Set<string>();
try { for (const s of (localStorage.getItem('praga-historie') ?? '').split(',')) if (s) known.add(s); } catch { /* jw. */ }
const guide = new Guide(STORIES, known), target = (s: Story): Target => [s.look[0], s.look[1], terrain.heightAt(...s.look) + s.up], guest = () => ({ x: player.x, z: player.z, speed: player.speed, bike: !!bike, aboard: voyage.active || tram.active });
const tell = () => {
  const had = guide.card, s = guide.toggle();
  if (s) { try { localStorage.setItem('praga-historie', [...known].join()); } catch { /* jw. */ } if (auto.active) { auto.stop(); onward = true; } if (!calm.matches && player.speed < 2 && !bike) gaze.to(player, target(s)); }
  else if (had && onward) { onward = false; auto.start(player); }
  tale.show(guide.offer, guide.card, s ? whereIs(player, target(s)) : null);
};
const tale = new Tale($('tale'), $('voice'), () => { tell(); canvas.focus(); });
const goStory = (s: Story) => { teleport({ name: s.cs, pl: s.pl, at: s.at, r: s.r, look: s.look }, world.groundAt(s.at[0], s.at[1], 1e9)); guide.card = null; guide.update(0.1, guest()); if (guide.near) tell(); };
const showStrip ="""),
("go: teleport,","go: (p) => teleport(p), stories: STORIES, known: (id) => known.has(id), goStory,"),
("    } else player.yaw += Math.sin(total * 0.12)","      if (menu.hidden) gaze.step(dt, player);\n    } else player.yaw += Math.sin(total * 0.12)"),
("mapT = 0.066; map.draw(","mapT = 0.066; if (menu.hidden) { guide.update(0.066, guest()); if (!guide.card) onward = false; tale.show(guide.offer, guide.card, guide.card ? whereIs(player, target(guide.card)) : null); } map.draw("),
)
s=open(m).read()
s=s.replace("import { Gaze, Guide } from './story/guide.ts';\nimport type { Target } from './story/guide.ts';\nimport { whereIs } from './story/guide.ts';","import { Gaze, Guide, whereIs } from './story/guide.ts';\nimport type { Target } from './story/guide.ts';")
s=s.replace("const teleport = (p: (typeof PLACES)[number]) =>","const teleport = (p: (typeof PLACES)[number], ground?: number) =>").replace("const y = p.name === 'Karlův most' ?","const y = ground ?? (p.name === 'Karlův most' ?")
a=": world.groundAt(p.at[0], p.at[1], -1e9), s = world.freeSpot(p.at"; assert s.count(a)==1; s=s.replace(a,": world.groundAt(p.at[0], p.at[1], -1e9)), s = world.freeSpot(p.at")
a="Object.assign(window, { P: { crowd,"; assert s.count(a)==1; s=s.replace(a,"Object.assign(window, { P: { guide, tell, goStory, crowd,")
open(m,'w').write(s)
E
cat > src/ui/tale.ts <<'E'
import type { Story } from '../story/stories.ts';

/** Zaproszenie „H Historia” i karta z historią. Nie zabiera kursora ani sterowania. */
export class Tale {
private readonly host: HTMLElement; private readonly voice: HTMLElement; private readonly toggle: () => void; private shown = ''; private where: HTMLElement | null = null;
constructor(host: HTMLElement, voice: HTMLElement, toggle: () => void) { this.host = host; this.voice = voice; this.toggle = toggle; }
show(offer: Story | null, card: Story | null, where: string | null) {
  const key = card ? `k:${card.id}` : offer ? `z:${offer.id}` : '';
  if (key !== this.shown) { this.shown = key; this.where = null; this.host.replaceChildren(...(card ? [this.card(card)] : offer ? [this.button('offer', `Historia: ${offer.pl}`)] : [])); if (key) this.voice.textContent = card ? `${card.pl}. ${card.text}` : `Historia: ${offer!.pl}. Klawisz H.`; }
  if (this.where && this.where.textContent !== (where ?? '')) { this.where.textContent = where ?? ''; this.where.hidden = !where; }
}
private button(cls: string, text: string): HTMLButtonElement { const b = document.createElement('button'), k = document.createElement('kbd'); b.type = 'button'; b.className = cls; k.textContent = 'H'; b.append(k, text); b.onclick = this.toggle; return b; }
private card(s: Story): HTMLElement {
  const c = document.createElement('article'), h = document.createElement('h2'), cs = document.createElement('div'), w = (this.where = document.createElement('p')), t = document.createElement('p');
  c.className = 'card'; h.textContent = s.pl; cs.className = 'cs'; cs.lang = 'cs'; cs.textContent = s.cs; w.className = 'where'; w.hidden = true; t.className = 'text'; t.textContent = s.text; c.append(h, cs, w, t, this.button('', 'Zamykam')); return c;
}
}
E
npx tsc --noEmit | head; npx vitest run story menu places 2>&1 | grep -E "×|Assertion|Tests" | cut -c1-200
cat > $S/ux/st.js <<'E'
const s=(ms)=>new Promise(r=>setTimeout(r,ms)); for(let i=0;i<200&&!window.P;i++) await s(200); if(!window.P) return document.body.innerText.slice(0,300); await document.fonts.ready; localStorage.clear();
const q=(x)=>document.querySelector(x), key=(c)=>dispatchEvent(new KeyboardEvent('keydown',{code:c}));
E
mk(){ cat $S/ux/st.js - > $S/ux/$1.js; }
mk s1 <<'E'
P.go(698,-9,2.6,0); P.begin(false); await s(1500); const o=q('.tale')?.innerText; const y=P.player.yaw; key('KeyH'); await s(4000); return {o,card:q('.card')?.innerText,yaw:[y,P.player.yaw,P.player.pitch]};
E
mk s2 <<'E'
P.begin(false); await s(300); key('Escape'); await s(300); document.querySelectorAll('.tabs input')[1].click(); await s(200); q('.places button').click(); await s(600); return {h:q('.menu').scrollHeight-q('.menu').clientHeight, places:q('.places').scrollHeight};
E
for i in 0 1 2 3 4 5; do mk g$i <<E
P.begin(false); await s(300); key('Escape'); await s(200); P.goStory((await import('/src/story/stories.ts')).STORIES[$i]); await s(5200); return {card:q('.card h2')?.innerText,where:q('.where')?.innerText,at:[P.player.x|0,P.player.z|0]};
E
done
for p in "s1 s2" "g1 g2" "g3 g4" "g5"; do for i in $p; do SIZE=1280,807 node $S/cdp/shot2.mjs $S/ux/$i.js $S/ux/$i.jpg 100 & done; wait; done
