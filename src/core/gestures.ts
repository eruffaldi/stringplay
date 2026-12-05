// Riconoscimento gesti di mano e espressioni del viso da landmark MediaPipe (SSR-GES-*, SSR-FACE-*)
import { Vec, dist } from './geometry';

export interface LM { x: number; y: number; z?: number }

// indici landmark MediaPipe Hands
export const H = { WRIST: 0, THUMB_TIP: 4, INDEX_PIP: 6, INDEX_TIP: 8, MIDDLE_MCP: 9, MIDDLE_PIP: 10, MIDDLE_TIP: 12, RING_PIP: 14, RING_TIP: 16, PINKY_PIP: 18, PINKY_TIP: 20 } as const;

export const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

const d2 = (a: LM, b: LM) => Math.hypot(a.x - b.x, a.y - b.y);

/** dimensione della mano: polso → nocca del medio (invariante alla distanza dalla camera) */
export const handSize = (lm: LM[]): number => Math.max(1e-6, d2(lm[H.WRIST], lm[H.MIDDLE_MCP]));

/** SSR-GES-1: dito esteso se la punta è più lontana dal polso della falange */
export function extendedFingers(lm: LM[]): boolean[] {
  const w = lm[H.WRIST];
  const pairs: [number, number][] = [[H.INDEX_TIP, H.INDEX_PIP], [H.MIDDLE_TIP, H.MIDDLE_PIP], [H.RING_TIP, H.RING_PIP], [H.PINKY_TIP, H.PINKY_PIP]];
  return pairs.map(([tip, pip]) => d2(lm[tip], w) > d2(lm[pip], w) * 1.12);
}

export const pinchRatio = (lm: LM[]): number => d2(lm[H.THUMB_TIP], lm[H.INDEX_TIP]) / handSize(lm);

export type Pose = 'none' | 'point' | 'pinch' | 'open' | 'fist';

export interface HandFrame {
  pose: Pose;
  pinching: boolean;
  pinchStarted: boolean;
  pinchEnded: boolean;
  /** pose stabile da almeno `holdMs` */
  heldMs: number;
}

/**
 * SSR-GES-2: classificatore con isteresi e filtro di stabilità.
 * sensitivity 0..1: più alta → pinch riconosciuto a distanza maggiore.
 */
export class HandGesture {
  private pinching = false;
  private pose: Pose = 'none';
  private candidate: Pose = 'none';
  private candidateSince = 0;
  private poseSince = 0;
  constructor(public sensitivity = 0.5) {}

  update(lm: LM[], tMs: number): HandFrame {
    const on = 0.25 + 0.2 * this.sensitivity;
    const off = on + 0.15;
    const r = pinchRatio(lm);
    const was = this.pinching;
    this.pinching = was ? r < off : r < on;
    const ext = extendedFingers(lm);
    const n = ext.filter(Boolean).length;
    let raw: Pose;
    if (this.pinching) raw = 'pinch';
    else if (n === 0) raw = 'fist';
    else if (n === 4) raw = 'open';
    else if (ext[0]) raw = 'point';
    else raw = 'none';
    // pinch immediato, le altre pose richiedono 120 ms di stabilità
    if (raw !== this.candidate) { this.candidate = raw; this.candidateSince = tMs; }
    const immediate = raw === 'pinch' || this.pose === 'pinch';
    if (raw !== this.pose && (immediate || tMs - this.candidateSince >= 120)) { this.pose = raw; this.poseSince = tMs; }
    return {
      pose: this.pose,
      pinching: this.pinching,
      pinchStarted: this.pinching && !was,
      pinchEnded: !this.pinching && was,
      heldMs: tMs - this.poseSince,
    };
  }

  reset(): void { this.pinching = false; this.pose = 'none'; this.candidate = 'none'; }
}

/**
 * SSR-GES-3: palmo rivolto verso la camera.
 * Prodotto vettoriale (polso→nocca indice) × (polso→nocca mignolo) nel piano immagine (y verso il basso):
 * per la mano sinistra reale con il palmo verso la camera è positivo, per la destra negativo.
 * `isLeft` è la mano reale dell'utente. Margine normalizzato per evitare commutazioni con la mano di taglio.
 */
export function palmFacing(lm: LM[], isLeft: boolean, margin = 0.12): boolean {
  const w = lm[H.WRIST], a = lm[5], b = lm[17];
  const cross = (a.x - w.x) * (b.y - w.y) - (a.y - w.y) * (b.x - w.x);
  const s = handSize(lm);
  return (isLeft ? cross : -cross) / (s * s) > margin;
}

/**
 * SSR-GES-4: mano reale dell'utente dall'etichetta MediaPipe (verificato sul campo: con la camera frontale
 * l'etichetta corrisponde alla mano reale).
 */
export const isUserLeft = (label: string): boolean => label.startsWith('Left');

/**
 * Chiralità da usare per il verso del palmo nel fotogramma grezzo: con la camera frontale l'immagine della mano
 * sinistra ha la geometria di una destra vista di fronte, quindi va invertita.
 */
export const imageChiralityLeft = (label: string, frontCamera: boolean): boolean => (frontCamera ? !isUserLeft(label) : isUserLeft(label));

/** filtro esponenziale semplice per ridurre il tremolio dei landmark */
export class Smoother {
  private p: Vec | null = null;
  constructor(public alpha = 0.55) {}
  next(q: Vec): Vec {
    if (!this.p) this.p = { ...q };
    else { this.p.x += (q.x - this.p.x) * this.alpha; this.p.y += (q.y - this.p.y) * this.alpha; }
    return { ...this.p };
  }
  reset(): void { this.p = null; }
}

// ---- viso (MediaPipe Face Landmarker, 478 punti) ----
export const F = { LIP_TOP: 13, LIP_BOTTOM: 14, FOREHEAD: 10, CHIN: 152, EYE_R_OUT: 33, EYE_L_OUT: 263 } as const;
export const FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10];
export const LIPS_OUTER = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146, 61];

/** SSR-FACE-1: apertura bocca normalizzata 0..1 */
export function mouthOpen(lm: LM[]): number {
  const h = Math.max(1e-6, d2(lm[F.FOREHEAD], lm[F.CHIN]));
  const r = d2(lm[F.LIP_TOP], lm[F.LIP_BOTTOM]) / h;
  return Math.min(1, Math.max(0, (r - 0.015) / 0.13));
}

/** SSR-FACE-2: inclinazione laterale della testa in radianti (positivo = verso destra nell'immagine) */
export function headRoll(lm: LM[]): number {
  const a = lm[F.EYE_R_OUT], b = lm[F.EYE_L_OUT];
  return Math.atan2(b.y - a.y, b.x - a.x);
}

export { dist };
