/** Wciśnięte klawisze; utrata fokusu zeruje wszystko, żeby postać nie szła sama. */
export class Keys {
  private readonly set = new Set<string>();
  press(c: string) { this.set.add(c); }
  release(c: string) { this.set.delete(c); }
  down(...c: string[]) { return c.some((k) => this.set.has(k)); }
  clear() { this.set.clear(); }
  listen(target: Window) {
    target.addEventListener('keydown', (e) => { if (!e.metaKey && !e.ctrlKey) this.press(e.code); });
    target.addEventListener('keyup', (e) => this.release(e.code));
    target.addEventListener('blur', () => this.clear());
    target.document.addEventListener('visibilitychange', () => this.clear());
  }
}
