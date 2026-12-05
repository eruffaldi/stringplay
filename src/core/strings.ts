// Modello delle corde, intonazione e gruppi (SSR-STR-*)
import { Vec, dist, mid, pointSegDist, pointInPolygon } from './geometry';

export interface Corda {
  id: number;
  a: Vec;
  b: Vec;
  group: number | null;
  /** frequenza fondamentale in Hz, ricalcolata a ogni modifica di lunghezza */
  freq: number;
}

export const SCALES: Record<string, number[] | null> = {
  libera: null,
  cromatica: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  maggiore: [0, 2, 4, 5, 7, 9, 11],
  minore: [0, 2, 3, 5, 7, 8, 10],
  pentatonica: [0, 2, 4, 7, 9],
  blues: [0, 3, 5, 6, 7, 10],
  /** corde a vuoto della chitarra in accordatura standard: Mi La Re Sol Si (tonica ignorata) */
  chitarra: [4, 9, 2, 7, 11],
};

/** scale con note assolute: la tonica non le trasla */
export const ABSOLUTE_SCALES = new Set(['chitarra']);

export const NOTE_NAMES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];

export const freqToMidi = (f: number): number => 69 + 12 * Math.log2(f / 440);
export const midiToFreq = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

export function noteName(f: number, names: readonly string[] = NOTE_NAMES): string {
  const m = Math.round(freqToMidi(f));
  return names[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
}

export interface Tuning {
  /** lunghezza (px) che suona la frequenza base */
  refLength: number;
  baseFreq: number;
  scale: string;
  /** nota radice 0..11 (0 = Do) */
  root: number;
  /** forza note standard: almeno cromatica e lunghezza agganciata alla nota esatta */
  snap?: boolean;
}

export const effectiveScale = (t: Tuning): string => (t.snap && t.scale === 'libera' ? 'cromatica' : t.scale);

/** SSR-STR-1: corda più corta → più acuta (f ∝ 1/L), come una corda reale a tensione costante. */
export function freqForLength(len: number, t: Tuning): number {
  const raw = t.baseFreq * (t.refLength / Math.max(8, len));
  const f = Math.min(1760, Math.max(55, raw));
  return quantize(f, effectiveScale(t), ABSOLUTE_SCALES.has(t.scale) ? 0 : t.root);
}

/** SSR-STR-2: quantizzazione alla scala scelta (nota più vicina). */
export function quantize(f: number, scale: string, root: number): number {
  const steps = SCALES[scale];
  if (!steps) return f;
  const m = freqToMidi(f);
  let best = Math.round(m), bestD = Infinity;
  for (let base = Math.floor(m) - 12; base <= Math.ceil(m) + 12; base++) {
    const pc = (((base - root) % 12) + 12) % 12;
    if (!steps.includes(pc)) continue;
    const d = Math.abs(base - m);
    if (d < bestD) { bestD = d; best = base; }
  }
  return midiToFreq(best);
}

/**
 * SSR-STR-5: aggancia la lunghezza alla nota: tiene fermo `anchor` e sposta l'altro capo lungo la stessa direzione
 * così che la lunghezza disegnata corrisponda esattamente alla nota suonata.
 */
export function snapEndpoints(a: Vec, b: Vec, t: Tuning, anchor: 'a' | 'b' = 'a'): { a: Vec; b: Vec } {
  const len = dist(a, b);
  if (!t.snap || len < 1) return { a, b };
  const f = freqForLength(len, t);
  const ideal = (t.refLength * t.baseFreq) / f;
  const [p, q] = anchor === 'a' ? [a, b] : [b, a];
  const k = ideal / len;
  const moved = { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k };
  return anchor === 'a' ? { a: { ...a }, b: moved } : { a: moved, b: { ...b } };
}

/**
 * SSR-STR-6: riordino. Corde ordinate dalla più grave alla più acuta, parallele ed equidistanti,
 * centrate nello schermo, lunghezze (quindi note) invariate. Verticali se ci stanno, altrimenti orizzontali.
 */
export function arrangeLayout(strings: Corda[], view: { w: number; h: number }, margin = { top: 80, bottom: 120, side: 24 }): Map<number, { a: Vec; b: Vec }> {
  const out = new Map<number, { a: Vec; b: Vec }>();
  if (!strings.length) return out;
  const sorted = [...strings].sort((x, y) => x.freq - y.freq || dist(y.a, y.b) - dist(x.a, x.b));
  const availH = view.h - margin.top - margin.bottom, availW = view.w - 2 * margin.side;
  const maxLen = Math.max(...sorted.map(s => dist(s.a, s.b)));
  const n = sorted.length;
  const vertical = maxLen <= availH || availH >= availW;
  if (vertical) {
    const gap = Math.min(90, availW / n);
    const x0 = view.w / 2 - (gap * (n - 1)) / 2, cy = margin.top + availH / 2;
    sorted.forEach((s, i) => { const L = dist(s.a, s.b), x = x0 + gap * i; out.set(s.id, { a: { x, y: cy - L / 2 }, b: { x, y: cy + L / 2 } }); });
  } else {
    const gap = Math.min(70, availH / n);
    const y0 = margin.top + availH / 2 - (gap * (n - 1)) / 2, cx = view.w / 2;
    sorted.forEach((s, i) => { const L = dist(s.a, s.b), y = y0 + gap * i; out.set(s.id, { a: { x: cx - L / 2, y }, b: { x: cx + L / 2, y } }); });
  }
  return out;
}

export interface SceneData { strings: Corda[]; nextId: number; nextGroup: number }

export class StringStore {
  strings: Corda[] = [];
  private nextId = 1;
  private nextGroup = 1;
  constructor(public tuning: Tuning) {}

  add(a0: Vec, b0: Vec): Corda {
    const { a, b } = snapEndpoints(a0, b0, this.tuning);
    const c: Corda = { id: this.nextId++, a: { ...a }, b: { ...b }, group: null, freq: 0 };
    c.freq = freqForLength(dist(a, b), this.tuning);
    this.strings.push(c);
    return c;
  }

  get(id: number): Corda | undefined { return this.strings.find(s => s.id === id); }

  remove(id: number): void { this.strings = this.strings.filter(s => s.id !== id); }

  clear(): void { this.strings = []; }

  /** membri del gruppo della corda (o la corda sola) */
  members(id: number): Corda[] {
    const c = this.get(id);
    if (!c) return [];
    return c.group == null ? [c] : this.strings.filter(s => s.group === c.group);
  }

  /** SSR-STR-3: spostamento che trascina tutto il gruppo */
  moveBy(id: number, dx: number, dy: number): void {
    for (const s of this.members(id)) {
      s.a.x += dx; s.a.y += dy; s.b.x += dx; s.b.y += dy;
    }
  }

  setEndpoints(id: number, a0: Vec, b0: Vec, anchor: 'a' | 'b' = 'a'): void {
    const c = this.get(id);
    if (!c) return;
    const { a, b } = snapEndpoints(a0, b0, this.tuning, anchor);
    c.a = { ...a }; c.b = { ...b };
    c.freq = freqForLength(dist(a, b), this.tuning);
  }

  /** SSR-STR-4: raggruppa; se tutte erano già nello stesso gruppo resta quello */
  group(ids: number[]): number | null {
    if (ids.length === 0) return null;
    const g = this.nextGroup++;
    for (const id of ids) { const c = this.get(id); if (c) c.group = g; }
    return g;
  }

  ungroup(id: number): void {
    const c = this.get(id);
    if (!c || c.group == null) return;
    const g = c.group;
    for (const s of this.strings) if (s.group === g) s.group = null;
  }

  /** corda più vicina a p entro r */
  hit(p: Vec, r: number): { corda: Corda; t: number } | null {
    let best: { corda: Corda; t: number } | null = null, bd = r;
    for (const s of this.strings) {
      const { d, t } = pointSegDist(p, s.a, s.b);
      if (d <= bd) { bd = d; best = { corda: s, t }; }
    }
    return best;
  }

  within(p: Vec, r: number): Corda[] {
    return this.strings.filter(s => pointSegDist(p, s.a, s.b).d <= r);
  }

  inLasso(poly: Vec[]): Corda[] {
    return this.strings.filter(s => pointInPolygon(mid(s.a, s.b), poly));
  }

  retune(t: Tuning): void {
    this.tuning = t;
    for (const s of this.strings) s.freq = freqForLength(dist(s.a, s.b), t);
  }

  toJSON(): SceneData {
    return { strings: this.strings.map(s => ({ ...s, a: { ...s.a }, b: { ...s.b } })), nextId: this.nextId, nextGroup: this.nextGroup };
  }

  load(d: SceneData): void {
    if (!d || !Array.isArray(d.strings)) throw new Error('scena non valida');
    this.strings = d.strings
      .filter(s => s && s.a && s.b && isFinite(s.a.x) && isFinite(s.b.y))
      .map(s => ({ id: s.id, a: { x: s.a.x, y: s.a.y }, b: { x: s.b.x, y: s.b.y }, group: s.group ?? null, freq: 0 }));
    this.nextId = Math.max(d.nextId || 1, ...this.strings.map(s => s.id + 1));
    this.nextGroup = Math.max(d.nextGroup || 1, ...this.strings.map(s => (s.group ?? 0) + 1));
    this.retune(this.tuning);
  }
}
