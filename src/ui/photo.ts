/** Licencja map wymaga podpisu także na zdjęciach, które ktoś wyśle dalej. */
export const CREDIT = '© autorzy OpenStreetMap, teren © ČÚZK';
export function caption(c: CanvasRenderingContext2D, w: number, h: number) {
  const size = Math.max(10, Math.min(w, h) * 0.018), gap = size * 0.9;
  c.font = `500 ${size.toFixed(1)}px Barlow, sans-serif`; c.textAlign = 'right'; c.textBaseline = 'bottom'; c.shadowColor = 'rgba(0, 0, 0, 0.75)'; c.shadowBlur = size * 0.5; c.fillStyle = 'rgba(255, 255, 255, 0.92)';
  c.fillText(CREDIT, w - gap, h - gap * 0.7);
}
/** Zapisuje bieżącą klatkę z podpisem. Wywołać zaraz po narysowaniu, zanim przeglądarka wyczyści obraz. */
export function savePhoto(view: HTMLCanvasElement) {
  const q = document.createElement('canvas'); q.width = view.width; q.height = view.height; const c = q.getContext('2d'); if (!c) return;
  c.drawImage(view, 0, 0); caption(c, q.width, q.height);
  q.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `praga-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, 'image/jpeg', 0.94);
}
