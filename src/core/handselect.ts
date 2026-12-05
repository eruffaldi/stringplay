// Scelta delle mani e rilevamento del tracking congelato (SSR-TRK-*), puro e testabile
import type { LM } from './gestures';

export interface RawHand { label: string; lm: LM[] }

/** area del riquadro della mano: più grande = più vicina alla camera */
export function handArea(lm: LM[]): number {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of lm) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  return Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
}

/**
 * SSR-TRK-5: con più persone davanti alla camera si rilevano fino a 4 mani e si usano le 2 più vicine
 * (più grandi). Etichette duplicate vengono rese uniche ('Right', 'Right2').
 */
export function selectHands(hands: RawHand[], max = 2): RawHand[] {
  const chosen = hands.length > max ? [...hands].sort((a, b) => handArea(b.lm) - handArea(a.lm)).slice(0, max) : [...hands];
  const seen = new Map<string, number>();
  return chosen.map(h => {
    const n = (seen.get(h.label) ?? 0) + 1;
    seen.set(h.label, n);
    return n === 1 ? h : { label: h.label + n, lm: h.lm };
  });
}

/**
 * SSR-TRK-6: tracking congelato. Una mano vera trema sempre un po'; se i landmark restano identici per
 * `frames` fotogrammi consecutivi (mano «fantasma» rimasta agganciata dopo che una persona se n'è andata),
 * il tracker va azzerato.
 */
export class FreezeDetector {
  private prev: LM[][] = [];
  private still = 0;
  constructor(public frames = 45, public eps = 2e-5) {}

  update(hands: LM[][]): boolean {
    if (hands.length === 0) { this.prev = []; this.still = 0; return false; }
    let frozen = hands.length === this.prev.length;
    if (frozen) {
      outer: for (let i = 0; i < hands.length; i++) {
        const a = hands[i], b = this.prev[i];
        for (let j = 0; j < a.length; j += 4) {
          if (Math.abs(a[j].x - b[j].x) > this.eps || Math.abs(a[j].y - b[j].y) > this.eps) { frozen = false; break outer; }
        }
      }
    }
    this.prev = hands.map(h => h.map(p => ({ x: p.x, y: p.y })));
    this.still = frozen ? this.still + 1 : 0;
    if (this.still >= this.frames) { this.still = 0; return true; }
    return false;
  }

  reset(): void { this.prev = []; this.still = 0; }
}
