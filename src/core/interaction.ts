// Logica di interazione comune a touch e mani (SSR-INT-*), indipendente dal DOM
import { Vec, dist, segIntersect, pointSegDist } from './geometry';
import { Corda, StringStore } from './strings';

export type Tool = 'play' | 'draw' | 'move' | 'erase' | 'group';

export type Op =
  | { kind: 'draw'; start: Vec; end: Vec; t0: number; pairOnly?: boolean }
  | { kind: 'move'; id: number; last: Vec }
  | { kind: 'stretch'; id: number; end: 'a' | 'b' }
  | { kind: 'erase'; last: Vec }
  | { kind: 'lasso'; pts: Vec[] }
  | { kind: 'pair'; other: string; pos: Vec; leader: boolean; commitMs: number; frozenAt?: number };

export interface InteractionEvents {
  pluck(c: Corda, pos: number, vel: number, pointer: string): void;
  changed(reason: 'add' | 'remove' | 'move' | 'group' | 'cancel' | 'arrange'): void;
}

export const MIN_LEN = 30;

export class Interaction {
  tool: Tool = 'play';
  grabRadius = 28;
  ops = new Map<string, Op>();
  private track = new Map<string, { p: Vec; t: number }>();
  private cooldown = new Map<string, number>();

  constructor(public store: StringStore, public ev: InteractionEvents) {}

  // ---------- pizzico per attraversamento (SSR-INT-1) ----------
  /** aggiorna la traccia del puntatore e pizzica le corde attraversate; `armed=false` aggiorna solo la posizione */
  pluckTrack(id: string, p: Vec, tMs: number, armed = true): number {
    const prev = this.track.get(id);
    this.track.set(id, { p: { ...p }, t: tMs });
    if (!prev || !armed) return 0;
    const dt = Math.max(1, tMs - prev.t);
    const moved = dist(prev.p, p);
    if (moved < 0.5 || moved > 400) return 0; // salti enormi = perdita di tracking
    const speed = moved / dt; // px/ms
    let n = 0;
    for (const s of this.store.strings) {
      const hit = segIntersect(prev.p, p, s.a, s.b);
      if (!hit || hit.u < 0.02 || hit.u > 0.98) continue;
      const key = id + ':' + s.id;
      if (tMs - (this.cooldown.get(key) ?? -1e9) < 70) continue;
      this.cooldown.set(key, tMs);
      const vel = Math.min(1, Math.max(0.15, speed / 2.2));
      this.ev.pluck(s, hit.u, vel, id);
      n++;
    }
    return n;
  }

  forget(id: string): void { this.track.delete(id); }

  // ---------- operazioni di manipolazione (SSR-INT-2) ----------
  /** `pairOnly`: il disegno diventa corda solo se un secondo puntatore si aggancia (default per le mani) */
  begin(id: string, p: Vec, tMs: number, tool: Tool = this.tool, pairOnly = false, commitMs = 0): Op | null {
    // un puntatore che ha già rilasciato una corda in conferma non ne apre un'altra
    const cur = this.ops.get(id);
    if (cur?.kind === 'pair' && cur.frozenAt != null) return null;
    let op: Op | null = null;
    switch (tool) {
      case 'draw': {
        // un secondo puntatore che disegna mentre un altro sta disegnando → corda tra i due
        const otherId = [...this.ops.entries()].find(([k, o]) => k !== id && o.kind === 'draw')?.[0];
        if (otherId) {
          const o = this.ops.get(otherId) as Extract<Op, { kind: 'draw' }>;
          this.ops.set(otherId, { kind: 'pair', other: id, pos: { ...o.end }, leader: true, commitMs });
          op = { kind: 'pair', other: otherId, pos: { ...p }, leader: false, commitMs };
        } else op = { kind: 'draw', start: { ...p }, end: { ...p }, t0: tMs, pairOnly };
        break;
      }
      case 'play':
      case 'move': {
        op = this.grabAt(p);
        break;
      }
      case 'erase':
        op = { kind: 'erase', last: { ...p } };
        this.eraseAt(p, 10);
        break;
      case 'group':
        op = { kind: 'lasso', pts: [{ ...p }] };
        break;
    }
    if (op) this.ops.set(id, op);
    return op;
  }

  /** afferra un estremo (per allungare/accordare) oppure il corpo (per spostare il gruppo) */
  grabAt(p: Vec): Op | null {
    let best: Op | null = null, bd = this.grabRadius;
    for (const s of this.store.strings) {
      const da = dist(p, s.a), db = dist(p, s.b);
      if (da < bd) { bd = da; best = { kind: 'stretch', id: s.id, end: 'a' }; }
      if (db < bd) { bd = db; best = { kind: 'stretch', id: s.id, end: 'b' }; }
    }
    if (best) return best;
    const h = this.store.hit(p, this.grabRadius);
    return h ? { kind: 'move', id: h.corda.id, last: { ...p } } : null;
  }

  /** SSR-INT-4: il pugno raccoglie le corde vicine in un gruppo e le trascina */
  beginGather(id: string, p: Vec, radius: number): Op | null {
    const near = this.store.within(p, radius);
    if (near.length === 0) return null;
    if (near.length > 1) { this.store.group(near.map(s => s.id)); this.ev.changed('group'); }
    const op: Op = { kind: 'move', id: near[0].id, last: { ...p } };
    this.ops.set(id, op);
    return op;
  }

  update(id: string, p: Vec): void {
    const op = this.ops.get(id);
    if (!op) return;
    switch (op.kind) {
      case 'draw': op.end = { ...p }; break;
      case 'pair': if (op.frozenAt == null) op.pos = { ...p }; break;
      case 'move':
        this.store.moveBy(op.id, p.x - op.last.x, p.y - op.last.y);
        op.last = { ...p };
        this.ev.changed('move');
        break;
      case 'stretch': {
        const s = this.store.get(op.id);
        if (!s) break;
        const a = op.end === 'a' ? p : s.a, b = op.end === 'b' ? p : s.b;
        if (dist(a, b) >= MIN_LEN) this.store.setEndpoints(s.id, a, b, op.end === 'a' ? 'b' : 'a');
        this.ev.changed('move');
        break;
      }
      case 'erase':
        this.eraseSegment(op.last, p);
        op.last = { ...p };
        break;
      case 'lasso': {
        const last = op.pts[op.pts.length - 1];
        if (dist(last, p) > 4) op.pts.push({ ...p });
        break;
      }
    }
  }

  end(id: string, tMs = 0): Corda | null {
    const op = this.ops.get(id);
    this.ops.delete(id);
    if (!op) return null;
    switch (op.kind) {
      case 'draw':
        if (!op.pairOnly && dist(op.start, op.end) >= MIN_LEN) { const c = this.store.add(op.start, op.end); this.ev.changed('add'); return c; }
        return null;
      case 'pair': {
        const other = this.ops.get(op.other);
        if (other && other.kind === 'pair' && op.commitMs > 0) {
          // SSR-INT-6: con le mani la prima apertura avvia il conto alla rovescia, la seconda entro il tempo annulla
          if (other.frozenAt != null) { this.ops.delete(op.other); this.ev.changed('cancel'); return null; }
          op.frozenAt = tMs;
          this.ops.set(id, op);
          return null;
        }
        this.ops.delete(op.other);
        if (other && other.kind === 'pair') return this.commitPair(op, other);
        return null;
      }
      case 'lasso': {
        const sel = op.pts.length >= 3 ? this.store.inLasso(op.pts) : [];
        if (sel.length >= 2) { this.store.group(sel.map(s => s.id)); this.ev.changed('group'); }
        else {
          const h = sel[0] ?? this.store.hit(op.pts[0], this.grabRadius)?.corda;
          if (h && h.group != null) { this.store.ungroup(h.id); this.ev.changed('group'); }
        }
        return null;
      }
      default: return null;
    }
  }

  private commitPair(op: Extract<Op, { kind: 'pair' }>, other: Extract<Op, { kind: 'pair' }>): Corda | null {
    if (dist(op.pos, other.pos) < MIN_LEN) return null;
    const [a, b] = op.leader ? [op.pos, other.pos] : [other.pos, op.pos];
    const c = this.store.add(a, b); this.ev.changed('add'); return c;
  }

  /** da chiamare a ogni frame: conferma le corde il cui conto alla rovescia è scaduto */
  tick(tMs: number): Corda[] {
    const out: Corda[] = [];
    for (const [id, op] of [...this.ops.entries()]) {
      if (op.kind !== 'pair' || op.frozenAt == null || tMs - op.frozenAt < op.commitMs) continue;
      const other = this.ops.get(op.other);
      this.ops.delete(id); this.ops.delete(op.other);
      if (other && other.kind === 'pair') { const c = this.commitPair(op, other); if (c) out.push(c); }
    }
    return out;
  }

  /** corde in attesa di conferma: punto rilasciato e avanzamento 0..1 */
  committing(tMs: number): { p: Vec; progress: number }[] {
    return [...this.ops.values()].filter((o): o is Extract<Op, { kind: 'pair' }> => o.kind === 'pair' && o.frozenAt != null)
      .map(o => ({ p: o.pos, progress: Math.min(1, (tMs - o.frozenAt!) / o.commitMs) }));
  }

  cancelAll(): void { this.ops.clear(); }

  cancel(id: string): void {
    const op = this.ops.get(id);
    if (op?.kind === 'pair') this.ops.delete(op.other);
    this.ops.delete(id);
  }

  // ---------- cancellazione (SSR-INT-3) ----------
  eraseSegment(p: Vec, q: Vec): number {
    const gone = this.store.strings.filter(s => segIntersect(p, q, s.a, s.b) || pointSegDist(q, s.a, s.b).d < 6);
    for (const s of gone) this.store.remove(s.id);
    if (gone.length) this.ev.changed('remove');
    return gone.length;
  }

  eraseAt(p: Vec, r: number): number {
    const gone = this.store.within(p, r);
    for (const s of gone) this.store.remove(s.id);
    if (gone.length) this.ev.changed('remove');
    return gone.length;
  }

  removeString(id: number): void { this.store.remove(id); this.ev.changed('remove'); }

  /** segmenti di anteprima da disegnare (corde in costruzione) */
  previews(): { a: Vec; b: Vec }[] {
    const out: { a: Vec; b: Vec }[] = [];
    for (const op of this.ops.values()) {
      if (op.kind === 'draw' && !op.pairOnly) out.push({ a: op.start, b: op.end });
      if (op.kind === 'pair' && op.leader) {
        const o = this.ops.get(op.other);
        if (o && o.kind === 'pair') out.push({ a: op.pos, b: o.pos });
      }
    }
    return out;
  }

  /** pinch in attesa della seconda mano */
  pending(): Vec[] {
    return [...this.ops.values()].filter((o): o is Extract<Op, { kind: 'draw' }> => o.kind === 'draw' && !!o.pairOnly).map(o => o.end);
  }

  hasPending(exceptId: string): boolean {
    return [...this.ops.entries()].some(([k, o]) => k !== exceptId && o.kind === 'draw');
  }

  lassos(): Vec[][] {
    return [...this.ops.values()].filter((o): o is Extract<Op, { kind: 'lasso' }> => o.kind === 'lasso').map(o => o.pts);
  }

  /** id delle corde attualmente afferrate (per evidenziarle) */
  grabbed(): Set<number> {
    const s = new Set<number>();
    for (const op of this.ops.values()) {
      if (op.kind === 'move') for (const m of this.store.members(op.id)) s.add(m.id);
      if (op.kind === 'stretch') s.add(op.id);
    }
    return s;
  }
}
