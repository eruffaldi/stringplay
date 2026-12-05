// Registrazione e riproduzione degli eventi di pizzico (SSR-REC-*)

export interface NoteEvent {
  /** ms dall'inizio della registrazione */
  t: number;
  stringId: number;
  freq: number;
  vel: number;
  pan: number;
  pos: number;
}

export class Recorder {
  events: NoteEvent[] = [];
  length = 0;
  recording = false;
  private t0 = 0;

  start(nowMs: number): void { this.events = []; this.length = 0; this.recording = true; this.t0 = nowMs; }

  record(e: Omit<NoteEvent, 't'>, nowMs: number): void {
    if (!this.recording) return;
    this.events.push({ ...e, t: nowMs - this.t0 });
  }

  /** la lunghezza del loop include una pausa minima di 250 ms dopo l'ultima nota */
  stop(nowMs: number): void {
    if (!this.recording) return;
    this.recording = false;
    const last = this.events.length ? this.events[this.events.length - 1].t : 0;
    this.length = Math.max(nowMs - this.t0, last + 250);
  }

  clear(): void { this.events = []; this.length = 0; this.recording = false; }

  load(d: { events: NoteEvent[]; length: number }): void {
    this.events = (d?.events ?? []).filter(e => isFinite(e.t) && isFinite(e.freq)).sort((a, b) => a.t - b.t);
    this.length = Math.max(d?.length ?? 0, this.events.length ? this.events[this.events.length - 1].t + 250 : 0);
  }
}

/**
 * SSR-REC-1: eventi da emettere nell'intervallo (from, to] di tempo di riproduzione.
 * Con loop il tempo si avvolge su `length`; restituisce anche l'indice di giro per evitare duplicati.
 */
export function eventsInWindow(events: NoteEvent[], length: number, from: number, to: number, loop: boolean): NoteEvent[] {
  if (to <= from || events.length === 0) return [];
  if (!loop) return events.filter(e => e.t > from && e.t <= to);
  if (length <= 0) return [];
  const out: NoteEvent[] = [];
  const startLap = Math.floor(from / length);
  const endLap = Math.floor(to / length);
  for (let lap = startLap; lap <= endLap; lap++) {
    const base = lap * length;
    for (const e of events) {
      const abs = base + e.t;
      if (abs > from && abs <= to) out.push(e);
    }
  }
  return out;
}

export class Player {
  static MAX_GAP_MS = 250;
  playing = false;
  loop = true;
  startMs = 0;
  private last = -1;

  start(nowMs: number): void { this.playing = true; this.startMs = nowMs; this.last = -1; }
  stop(): void { this.playing = false; }

  /** da chiamare a ogni frame; restituisce gli eventi da suonare e la posizione corrente */
  tick(rec: Recorder, nowMs: number): { due: NoteEvent[]; pos: number; ended: boolean } {
    if (!this.playing) return { due: [], pos: 0, ended: false };
    let t = nowMs - this.startMs;
    // SSR-REC-3: dopo una pausa lunga (scheda in background, telefono bloccato) non recupera le note perse:
    // riprende da dove era rimasto invece di suonarle tutte insieme
    if (this.last >= 0 && t - this.last > Player.MAX_GAP_MS) {
      this.startMs += t - this.last - 16;
      t = this.last + 16;
    }
    const due = eventsInWindow(rec.events, rec.length, this.last, t, this.loop);
    this.last = t;
    const ended = !this.loop && t > rec.length;
    if (ended) this.playing = false;
    return { due, pos: rec.length > 0 ? (this.loop ? t % rec.length : Math.min(t, rec.length)) : 0, ended };
  }
}
