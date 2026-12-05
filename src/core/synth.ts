// Sintesi Karplus-Strong pura (SSR-AUD-1..2), senza dipendenze dal DOM

export interface PluckOpts {
  /** posizione del pizzico lungo la corda 0..1: vicino al ponte = suono più brillante */
  pluckPos: number;
  /** 0..1, dipende dalla velocità del gesto */
  brightness: number;
  /** tempo di decadimento indicativo in secondi */
  sustain: number;
}

/** PRNG deterministico per test ripetibili */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * SSR-AUD-1: genera un campione di corda pizzicata.
 * Linea di ritardo di lunghezza N = sr/f riempita di rumore filtrato,
 * filtro di media con perdita calcolata per raggiungere -60 dB in `sustain` secondi.
 */
export function karplusStrong(freq: number, sampleRate: number, opts: PluckOpts, rand: () => number = Math.random): Float32Array {
  const dur = Math.min(6, Math.max(0.4, opts.sustain * 1.15));
  const total = Math.floor(dur * sampleRate);
  const out = new Float32Array(total);
  const exact = sampleRate / freq;
  const N = Math.max(2, Math.floor(exact - 0.5));
  // all-pass frazionario per intonazione precisa
  const frac = exact - 0.5 - N;
  const apC = (1 - frac) / (1 + frac);

  // eccitazione: rumore, passa-basso in funzione della brillantezza
  const buf = new Float32Array(N);
  const lp = 0.15 + 0.8 * Math.min(1, Math.max(0, opts.brightness));
  let prev = 0;
  for (let i = 0; i < N; i++) {
    prev = prev + lp * ((rand() * 2 - 1) - prev);
    buf[i] = prev;
  }
  // filtro a pettine: annulla le armoniche multiple di 1/pluckPos
  const pos = Math.min(0.5, Math.max(0.05, Math.min(opts.pluckPos, 1 - opts.pluckPos)));
  const shift = Math.max(1, Math.round(pos * N));
  const comb = new Float32Array(N);
  for (let i = 0; i < N; i++) comb[i] = buf[i] - buf[(i - shift + N) % N];
  // rimuove la componente continua e normalizza
  let mean = 0;
  for (let i = 0; i < N; i++) mean += comb[i];
  mean /= N;
  let peak = 1e-9;
  for (let i = 0; i < N; i++) { comb[i] -= mean; peak = Math.max(peak, Math.abs(comb[i])); }
  for (let i = 0; i < N; i++) comb[i] /= peak;

  // perdita per periodo: g^(f*sustain) = 0.001
  const loss = Math.pow(0.001, 1 / (freq * Math.max(0.2, opts.sustain)));
  let idx = 0, apPrevIn = 0, apPrevOut = 0;
  for (let i = 0; i < total; i++) {
    const cur = comb[idx];
    const next = comb[(idx + 1) % N];
    const avg = loss * 0.5 * (cur + next);
    const ap = apC * avg + apPrevIn - apC * apPrevOut;
    apPrevIn = avg; apPrevOut = ap;
    out[i] = cur;
    comb[idx] = ap;
    idx = (idx + 1) % N;
  }
  // attacco morbido (2 ms) e coda in dissolvenza (50 ms) per evitare click
  const att = Math.floor(sampleRate * 0.002);
  for (let i = 0; i < att && i < total; i++) out[i] *= i / att;
  const rel = Math.floor(sampleRate * 0.05);
  for (let i = 0; i < rel && i < total; i++) out[total - 1 - i] *= i / rel;
  return out;
}
