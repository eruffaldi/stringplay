// Menu sul palmo: la mano del menu mostra il palmo, l'altra mano sceglie (SSR-MENU-*)
import { Vec, dist } from './geometry';

/** SSR-MENU-1: posizioni a ventaglio sopra il palmo, tenute dentro lo schermo */
export function layoutFan(center: Vec, n: number, radius: number, view: { w: number; h: number }, itemR: number): Vec[] {
  const from = -165, to = -15; // gradi, semicerchio superiore
  const out: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((from + ((to - from) * i) / Math.max(1, n - 1)) * Math.PI) / 180;
    out.push({ x: center.x + Math.cos(a) * radius, y: center.y + Math.sin(a) * radius });
  }
  // sposta l'intero ventaglio (senza deformarlo) per farlo stare nello schermo; etichette sotto i cerchi
  const m = itemR + 4, below = itemR + 24;
  const minX = Math.min(...out.map(p => p.x)), maxX = Math.max(...out.map(p => p.x));
  const minY = Math.min(...out.map(p => p.y)), maxY = Math.max(...out.map(p => p.y));
  const dx = minX < m ? m - minX : maxX > view.w - m ? view.w - m - maxX : 0;
  const dy = minY < m ? m - minY : maxY > view.h - below ? view.h - below - maxY : 0;
  return out.map(p => ({ x: p.x + dx, y: p.y + dy }));
}

export interface MenuInput {
  /** palmo della mano del menu (null se non mostra il palmo) */
  palm: Vec | null;
  /** dimensione della mano in px, per scalare il ventaglio */
  handPx: number;
  /** punta dell'indice della mano che sceglie */
  pointer: Vec | null;
  pinchStarted: boolean;
}

export class PalmMenu {
  open = false;
  anchor: Vec = { x: 0, y: 0 };
  slots: Vec[] = [];
  hover = -1;
  /** 0..1 avanzamento della selezione per permanenza */
  dwell = 0;
  lastSelected = -1;
  lastSelectedAt = -1e9;
  private seenSince = -1;
  private lostSince = -1;
  private hoverSince = 0;
  private cooldownUntil = 0;

  constructor(public n: number, public itemR = 30, public openMs = 250, public closeMs = 350, public dwellMs = 550) {}

  /** SSR-MENU-2: apertura con isteresi temporale, scelta per permanenza o pinch, pausa dopo ogni scelta */
  update(inp: MenuInput, view: { w: number; h: number }, t: number): number | null {
    if (inp.palm) {
      if (this.seenSince < 0) this.seenSince = t;
      this.lostSince = -1;
      if (!this.open && t - this.seenSince >= this.openMs) { this.open = true; this.hover = -1; this.cooldownUntil = t + 200; }
      if (this.open) {
        this.anchor = inp.palm;
        this.slots = layoutFan(inp.palm, this.n, Math.max(165, inp.handPx * 2.6), view, this.itemR);
      }
    } else {
      this.seenSince = -1;
      if (this.open) {
        if (this.lostSince < 0) this.lostSince = t;
        if (t - this.lostSince >= this.closeMs) { this.open = false; this.hover = -1; this.dwell = 0; }
      }
    }
    if (!this.open || !inp.pointer) { this.hover = -1; this.dwell = 0; return null; }

    let h = -1, best = this.itemR * 1.35;
    this.slots.forEach((s, i) => { const d = dist(s, inp.pointer!); if (d < best) { best = d; h = i; } });
    if (h !== this.hover) { this.hover = h; this.hoverSince = t; }
    if (h < 0 || t < this.cooldownUntil) { this.dwell = 0; return null; }
    this.dwell = Math.min(1, (t - this.hoverSince) / this.dwellMs);
    if (inp.pinchStarted || this.dwell >= 1) {
      this.lastSelected = h; this.lastSelectedAt = t;
      this.cooldownUntil = t + 700;
      this.hoverSince = t + 700;
      this.dwell = 0;
      return h;
    }
    return null;
  }
}
