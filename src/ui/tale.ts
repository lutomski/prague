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
