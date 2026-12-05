import { describe, it, expect } from 'vitest';
import { segIntersect, pointSegDist, pointInPolygon, mapCover } from '../core/geometry';
import { StringStore, freqForLength, quantize, freqToMidi, noteName, Tuning, snapEndpoints, arrangeLayout } from '../core/strings';
import { karplusStrong, mulberry32 } from '../core/synth';
import { HandGesture, extendedFingers, mouthOpen, headRoll, palmFacing, isUserLeft, imageChiralityLeft, LM } from '../core/gestures';
import { selectHands, FreezeDetector, handArea } from '../core/handselect';
import { PalmMenu, layoutFan, layoutRings, layoutSide } from '../core/palmmenu';
import { Recorder, Player, eventsInWindow, NoteEvent } from '../core/recorder';
import { Interaction } from '../core/interaction';
import { encodePayload, decodePayload } from '../core/payload';
import { detectLang, t, missingKeys } from '../i18n';
import { readFileSync } from 'node:fs';

const T: Tuning = { refLength: 300, baseFreq: 220, scale: 'libera', root: 0 };

describe('Geometria', () => {
  it('SSR-GEO-1 intersezione segmenti incrociati e paralleli', () => {
    const r = segIntersect({ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 10, y: 0 });
    expect(r).not.toBeNull();
    expect(r!.t).toBeCloseTo(0.5); expect(r!.u).toBeCloseTo(0.5);
    expect(segIntersect({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 1 }, { x: 10, y: 1 })).toBeNull();
    expect(segIntersect({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 5, y: -1 }, { x: 5, y: 1 })).toBeNull();
  });
  it('SSR-GEO-2 distanza punto-segmento con clamp agli estremi', () => {
    expect(pointSegDist({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toEqual({ d: 3, t: 0.5 });
    expect(pointSegDist({ x: -4, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 }).d).toBeCloseTo(5);
  });
  it('SSR-GEO-3 punto nel lazo', () => {
    const sq = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
    expect(pointInPolygon({ x: 5, y: 5 }, sq)).toBe(true);
    expect(pointInPolygon({ x: 15, y: 5 }, sq)).toBe(false);
  });
  it('SSR-GEO-4 mapping object-fit cover con specchio', () => {
    // video 4:3 in vista 16:9 → scala sulla larghezza, ritaglio verticale
    const c = mapCover(0.5, 0.5, 640, 480, 1600, 900, false);
    expect(c.x).toBeCloseTo(800); expect(c.y).toBeCloseTo(450);
    const l = mapCover(0, 0, 640, 480, 1600, 900, false);
    expect(l.x).toBeCloseTo(0); expect(l.y).toBeCloseTo(-150);
    const m = mapCover(0, 0, 640, 480, 1600, 900, true);
    expect(m.x).toBeCloseTo(1600);
  });
});

describe('Corde e intonazione', () => {
  it('SSR-STR-1 metà lunghezza = ottava sopra', () => {
    const f1 = freqForLength(300, T), f2 = freqForLength(150, T);
    expect(f1).toBeCloseTo(220); expect(f2 / f1).toBeCloseTo(2);
    expect(freqForLength(1, T)).toBeLessThanOrEqual(1760);
    expect(freqForLength(1e6, T)).toBeGreaterThanOrEqual(55);
  });
  it('SSR-STR-2 quantizzazione in scala', () => {
    const f = quantize(450, 'pentatonica', 0); // vicino a La4 (pc 9) che è in pentatonica di Do
    expect(Math.round(freqToMidi(f))).toBe(69);
    const g = quantize(370, 'maggiore', 0); // Fa#4 non in Do maggiore → Fa o Sol
    expect([65, 67]).toContain(Math.round(freqToMidi(g)));
    expect(Number.isInteger(Math.round(freqToMidi(g) * 1000) / 1000)).toBe(true);
    expect(noteName(440)).toBe('La4');
  });
  it('SSR-STR-3 lo spostamento trascina il gruppo', () => {
    const s = new StringStore(T);
    const a = s.add({ x: 0, y: 0 }, { x: 100, y: 0 });
    const b = s.add({ x: 0, y: 50 }, { x: 100, y: 50 });
    const c = s.add({ x: 0, y: 99 }, { x: 100, y: 99 });
    s.group([a.id, b.id]);
    s.moveBy(a.id, 10, 5);
    expect(s.get(b.id)!.a).toEqual({ x: 10, y: 55 });
    expect(s.get(c.id)!.a).toEqual({ x: 0, y: 99 });
  });
  it('SSR-STR-4 gruppo/separazione e serializzazione', () => {
    const s = new StringStore(T);
    const a = s.add({ x: 0, y: 0 }, { x: 100, y: 0 });
    const b = s.add({ x: 0, y: 50 }, { x: 100, y: 50 });
    s.group([a.id, b.id]);
    expect(s.members(a.id).length).toBe(2);
    s.ungroup(b.id);
    expect(s.members(a.id).length).toBe(1);
    const s2 = new StringStore(T); s2.load(JSON.parse(JSON.stringify(s.toJSON())));
    expect(s2.strings.length).toBe(2);
    expect(s2.add({ x: 0, y: 0 }, { x: 50, y: 0 }).id).toBeGreaterThan(b.id);
    expect(() => s2.load({} as never)).toThrow();
  });
});

describe('Sintesi Karplus-Strong', () => {
  it('SSR-AUD-1 durata, ampiezza limitata e decadimento', () => {
    const buf = karplusStrong(220, 44100, { pluckPos: 0.2, brightness: 0.7, sustain: 1.5 }, mulberry32(1));
    expect(buf.length).toBeGreaterThan(44100);
    let peak = 0; for (const x of buf) { expect(Number.isFinite(x)).toBe(true); peak = Math.max(peak, Math.abs(x)); }
    expect(peak).toBeLessThanOrEqual(1.0001);
    const rms = (a: number, b: number) => { let s = 0; for (let i = a; i < b; i++) s += buf[i] * buf[i]; return Math.sqrt(s / (b - a)); };
    expect(rms(0, 4410)).toBeGreaterThan(rms(44100, 48510) * 5);
  });
  it('SSR-AUD-2 la periodicità corrisponde alla frequenza', () => {
    const f = 330, sr = 44100;
    const buf = karplusStrong(f, sr, { pluckPos: 0.3, brightness: 0.5, sustain: 2 }, mulberry32(7));
    // autocorrelazione: picco al periodo atteso (±1.5%)
    const start = 2000, n = 4000;
    let bestLag = 0, best = -Infinity;
    for (let lag = 60; lag < 250; lag++) {
      let s = 0; for (let i = start; i < start + n; i++) s += buf[i] * buf[i + lag];
      if (s > best) { best = s; bestLag = lag; }
    }
    expect(Math.abs(sr / bestLag - f) / f).toBeLessThan(0.015);
  });
});

// mano sintetica: polso in basso, dita verso l'alto
function hand(opts: { pinch?: boolean; fist?: boolean }): LM[] {
  const lm: LM[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
  lm[0] = { x: 0.5, y: 0.8 }; lm[9] = { x: 0.5, y: 0.6 };
  const fingers = [[5, 6, 7, 8, 0.44], [9, 10, 11, 12, 0.5], [13, 14, 15, 16, 0.56], [17, 18, 19, 20, 0.62]] as const;
  for (const [mcp, pip, dip, tip, x] of fingers) {
    lm[mcp] = { x, y: 0.6 }; lm[pip] = { x, y: 0.5 };
    if (opts.fist) { lm[dip] = { x, y: 0.58 }; lm[tip] = { x, y: 0.66 }; }
    else { lm[dip] = { x, y: 0.43 }; lm[tip] = { x, y: 0.36 }; }
  }
  lm[1] = { x: 0.42, y: 0.75 }; lm[2] = { x: 0.38, y: 0.68 }; lm[3] = { x: 0.36, y: 0.6 };
  lm[4] = opts.pinch ? { x: 0.445, y: 0.37 } : { x: 0.3, y: 0.55 };
  return lm;
}

describe('Gesti', () => {
  it('SSR-GES-1 dita estese vs pugno', () => {
    expect(extendedFingers(hand({}))).toEqual([true, true, true, true]);
    expect(extendedFingers(hand({ fist: true }))).toEqual([false, false, false, false]);
  });
  it('SSR-GES-2 pinch con isteresi e pose stabili', () => {
    const g = new HandGesture(0.5);
    let f = g.update(hand({}), 0);
    expect(f.pinching).toBe(false);
    f = g.update(hand({}), 200);
    expect(f.pose).toBe('open');
    f = g.update(hand({ pinch: true }), 230);
    expect(f.pinchStarted).toBe(true); expect(f.pose).toBe('pinch');
    f = g.update(hand({ pinch: true }), 260);
    expect(f.pinchStarted).toBe(false);
    f = g.update(hand({}), 290);
    expect(f.pinchEnded).toBe(true);
    g.update(hand({ fist: true }), 300);
    f = g.update(hand({ fist: true }), 450);
    expect(f.pose).toBe('fist');
  });
  it('SSR-FACE-1/2 bocca e inclinazione', () => {
    const lm: LM[] = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
    lm[10] = { x: 0.5, y: 0.2 }; lm[152] = { x: 0.5, y: 0.8 };
    lm[13] = { x: 0.5, y: 0.6 }; lm[14] = { x: 0.5, y: 0.6 };
    expect(mouthOpen(lm)).toBe(0);
    lm[14] = { x: 0.5, y: 0.7 };
    expect(mouthOpen(lm)).toBeGreaterThan(0.9);
    lm[33] = { x: 0.4, y: 0.4 }; lm[263] = { x: 0.6, y: 0.4 };
    expect(headRoll(lm)).toBeCloseTo(0);
    lm[263] = { x: 0.6, y: 0.5 };
    expect(headRoll(lm)).toBeGreaterThan(0.3);
  });
});

describe('Registrazione e playback', () => {
  const ev = (t: number): NoteEvent => ({ t, stringId: 1, freq: 220, vel: 1, pan: 0, pos: 0.5 });
  it('SSR-REC-1 finestra di eventi con e senza loop', () => {
    const evs = [ev(0), ev(100), ev(400)];
    expect(eventsInWindow(evs, 500, -1, 150, false).length).toBe(2);
    expect(eventsInWindow(evs, 500, 450, 620, true).map(e => e.t)).toEqual([0, 100]);
    expect(eventsInWindow(evs, 500, 380, 1420, true).length).toBe(1 + 3 + 3); // 400 | 500,600,900 | 1000,1100,1400
  });
  it('SSR-REC-2 registrazione con tempi relativi e player che termina', () => {
    const r = new Recorder();
    r.record({ stringId: 1, freq: 1, vel: 1, pan: 0, pos: 0 }, 10); // ignorato: non in registrazione
    r.start(1000);
    r.record({ stringId: 1, freq: 220, vel: 1, pan: 0, pos: 0.5 }, 1100);
    r.record({ stringId: 2, freq: 330, vel: 1, pan: 0, pos: 0.5 }, 1300);
    r.stop(1350);
    expect(r.events.map(e => e.t)).toEqual([100, 300]);
    expect(r.length).toBe(550);
    const p = new Player(); p.loop = false; p.start(0);
    expect(p.tick(r, 150).due.length).toBe(1);
    expect(p.tick(r, 400).due.length).toBe(1);
    expect(p.tick(r, 600).ended).toBe(true);
    expect(p.playing).toBe(false);
  });
});

describe('Interazione', () => {
  const mk = () => {
    const store = new StringStore(T);
    const log: string[] = [];
    const it = new Interaction(store, { pluck: (c, pos, vel) => log.push(`pluck ${c.id} ${pos.toFixed(1)} ${vel > 0}`), changed: r => log.push(r) });
    return { store, log, it };
  };
  it('SSR-INT-1 attraversare una corda la pizzica una volta (cooldown)', () => {
    const { store, log, it } = mk();
    store.add({ x: 0, y: 100 }, { x: 200, y: 100 });
    it.pluckTrack('f', { x: 100, y: 80 }, 0);
    it.pluckTrack('f', { x: 100, y: 120 }, 16);
    it.pluckTrack('f', { x: 100, y: 80 }, 30); // ritorno entro il cooldown
    expect(log.filter(l => l.startsWith('pluck')).length).toBe(1);
    expect(log[0]).toBe('pluck 1 0.5 true');
    it.pluckTrack('f', { x: 100, y: 120 }, 200);
    expect(log.filter(l => l.startsWith('pluck')).length).toBe(2);
  });
  it('SSR-INT-2 disegno singolo, a due puntatori e minimo di lunghezza', () => {
    const { store, it } = mk();
    it.tool = 'draw';
    it.begin('a', { x: 0, y: 0 }, 0); it.update('a', { x: 10, y: 0 }); it.end('a');
    expect(store.strings.length).toBe(0);
    it.begin('a', { x: 0, y: 0 }, 0); it.update('a', { x: 100, y: 0 }); it.end('a');
    expect(store.strings.length).toBe(1);
    it.begin('a', { x: 0, y: 200 }, 0); it.begin('b', { x: 50, y: 200 }, 10);
    it.update('a', { x: 10, y: 300 }); it.update('b', { x: 300, y: 300 });
    expect(it.previews().length).toBe(1);
    it.end('b');
    expect(store.strings.length).toBe(2);
    expect(store.strings[1].a).toEqual({ x: 10, y: 300 });
    expect(it.ops.size).toBe(0);
  });
  it('SSR-INT-2 estremo afferrato riaccorda, corpo afferrato sposta', () => {
    const { store, it } = mk();
    const c = store.add({ x: 0, y: 0 }, { x: 300, y: 0 });
    const f0 = c.freq;
    it.begin('p', { x: 298, y: 2 }, 0, 'move'); it.update('p', { x: 150, y: 0 }); it.end('p');
    expect(store.get(c.id)!.freq).toBeCloseTo(f0 * 2);
    it.begin('p', { x: 75, y: 3 }, 0, 'move'); it.update('p', { x: 75, y: 103 }); it.end('p');
    expect(store.get(c.id)!.a.y).toBeCloseTo(100);
  });
  it('SSR-INT-3 gomma per attraversamento', () => {
    const { store, it } = mk();
    store.add({ x: 0, y: 100 }, { x: 200, y: 100 });
    store.add({ x: 0, y: 300 }, { x: 200, y: 300 });
    it.begin('e', { x: 100, y: 50 }, 0, 'erase'); it.update('e', { x: 100, y: 150 }); it.end('e');
    expect(store.strings.length).toBe(1);
  });
  it('SSR-INT-4 lazo raggruppa, pugno raccoglie', () => {
    const { store, it } = mk();
    const a = store.add({ x: 0, y: 100 }, { x: 100, y: 100 });
    const b = store.add({ x: 0, y: 120 }, { x: 100, y: 120 });
    const c = store.add({ x: 0, y: 400 }, { x: 100, y: 400 });
    it.begin('l', { x: -10, y: 80 }, 0, 'group');
    for (const p of [{ x: 120, y: 80 }, { x: 120, y: 140 }, { x: -10, y: 140 }]) it.update('l', p);
    it.end('l');
    expect(store.get(a.id)!.group).not.toBeNull();
    expect(store.get(a.id)!.group).toBe(store.get(b.id)!.group);
    expect(store.get(c.id)!.group).toBeNull();
    const d = store.add({ x: 300, y: 400 }, { x: 400, y: 400 });
    it.beginGather('fist', { x: 200, y: 400 }, 120);
    expect(store.get(c.id)!.group).toBe(store.get(d.id)!.group);
    it.update('fist', { x: 200, y: 450 });
    expect(store.get(d.id)!.a.y).toBe(450);
  });
});

describe('Payload', () => {
  it('SSR-PKG-1 codifica/decodifica base64 UTF-8', () => {
    const src = 'console.log("corde à é 🎸")';
    expect(decodePayload(encodePayload(src))).toBe(src);
  });
});

describe('Interfaccia bilingue', () => {
  it('SSR-I18N-1 lingua iniziale: preferenza salvata, poi browser', () => {
    expect(detectLang('en', ['it-IT'])).toBe('en');
    expect(detectLang(undefined, ['it-IT', 'en'])).toBe('it');
    expect(detectLang(undefined, ['de-DE', 'fr'])).toBe('en');
  });
  it('SSR-I18N-2 traduzioni complete e sostituzione variabili', () => {
    expect(missingKeys()).toEqual([]);
    expect(t('recorded', { n: 3 }, 'en')).toBe('Recorded 3 notes');
    expect(t('recorded', { n: 3 }, 'it')).toBe('Registrate 3 note');
  });
  it('SSR-I18N-3 ogni chiave usata nell\'HTML esiste nel dizionario', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const keys = [...html.matchAll(/data-i18n(?:-html|-title|-aria|-list)?="([^"]+)"/g)].map(m => m[1]);
    expect(keys.length).toBeGreaterThan(40);
    for (const k of keys) expect(t(k as never, {}, 'en'), k).not.toBe('');
  });
});

describe('Menu sul palmo e corda a due mani', () => {
  it('SSR-GES-3/4 palmo verso la camera e mano reale', () => {
    const lm = hand({});
    expect(palmFacing(lm, true)).toBe(true);   // sinistra, palmo avanti
    expect(palmFacing(lm, false)).toBe(false); // stessa forma = dorso della destra
    const mirrored = lm.map(p => ({ x: 1 - p.x, y: p.y }));
    expect(palmFacing(mirrored, false)).toBe(true);
    // mano di taglio: nocche allineate col polso → nessuna decisione
    const edge = lm.map(p => ({ x: 0.5 + (p.x - 0.5) * 0.05, y: p.y }));
    expect(palmFacing(edge, true)).toBe(false);
    expect(isUserLeft('Left')).toBe(true);
    expect(isUserLeft('Right')).toBe(false);
    // con la camera frontale la geometria dell'immagine è invertita rispetto all'etichetta
    expect(imageChiralityLeft('Left', true)).toBe(false);
    expect(imageChiralityLeft('Left', false)).toBe(true);
  });
  it('SSR-MENU-1 ventaglio sopra il palmo, dentro lo schermo', () => {
    const pos = layoutFan({ x: 20, y: 60 }, 7, 140, { w: 400, h: 800 }, 30);
    expect(pos.length).toBe(7);
    for (const p of pos) { expect(p.x).toBeGreaterThanOrEqual(34); expect(p.y).toBeGreaterThanOrEqual(34); }
    const free = layoutFan({ x: 500, y: 500 }, 7, 140, { w: 1000, h: 1000 }, 30);
    for (const p of free) expect(p.y).toBeLessThan(500);
  });
  it('SSR-MENU-2 apertura ritardata, scelta per permanenza o pinch, chiusura con tolleranza', () => {
    const m = new PalmMenu(7, 30);
    const view = { w: 1000, h: 800 };
    const palm = { x: 300, y: 500 };
    expect(m.update({ palm, handPx: 80, pointer: null, pinchStarted: false }, view, 0)).toBeNull();
    expect(m.open).toBe(false);
    m.update({ palm, handPx: 80, pointer: null, pinchStarted: false }, view, 300);
    expect(m.open).toBe(true);
    const target = m.slots[2];
    expect(m.update({ palm, handPx: 80, pointer: target, pinchStarted: false }, view, 600)).toBeNull();
    expect(m.update({ palm, handPx: 80, pointer: target, pinchStarted: false }, view, 1200)).toBe(2);
    // subito dopo: pausa anti-ripetizione
    expect(m.update({ palm, handPx: 80, pointer: m.slots[4], pinchStarted: true }, view, 1300)).toBeNull();
    expect(m.update({ palm, handPx: 80, pointer: m.slots[4], pinchStarted: true }, view, 2000)).toBe(4);
    // il palmo sparisce per poco: resta aperto; per più di 350 ms: si chiude
    m.update({ palm: null, handPx: 80, pointer: null, pinchStarted: false }, view, 2100);
    expect(m.open).toBe(true);
    m.update({ palm: null, handPx: 80, pointer: null, pinchStarted: false }, view, 2500);
    expect(m.open).toBe(false);
  });
  it('SSR-INT-5 pinch singolo in attesa non crea corde, il secondo pinch sì', () => {
    const store = new StringStore(T);
    const it2 = new Interaction(store, { pluck: () => {}, changed: () => {} });
    it2.begin('L', { x: 0, y: 0 }, 0, 'draw', true);
    it2.update('L', { x: 200, y: 0 });
    expect(it2.previews().length).toBe(0);
    expect(it2.pending().length).toBe(1);
    it2.end('L');
    expect(store.strings.length).toBe(0);
    it2.begin('L', { x: 0, y: 0 }, 0, 'draw', true);
    expect(it2.hasPending('R')).toBe(true);
    it2.begin('R', { x: 300, y: 0 }, 10, 'draw', true);
    it2.update('L', { x: 10, y: 50 }); it2.update('R', { x: 310, y: 50 });
    it2.end('R');
    expect(store.strings.length).toBe(1);
    expect(store.strings[0].a).toEqual({ x: 10, y: 50 });
  });
});

describe('v0.4: conferma, riordino, note standard', () => {
  const mkHands = () => {
    const store = new StringStore(T);
    const log: string[] = [];
    const it = new Interaction(store, { pluck: () => {}, changed: r => log.push(r) });
    it.begin('L', { x: 0, y: 0 }, 0, 'draw', true, 700);
    it.begin('R', { x: 300, y: 0 }, 0, 'draw', true, 700);
    it.update('L', { x: 0, y: 100 }); it.update('R', { x: 300, y: 100 });
    return { store, log, it };
  };
  it('SSR-INT-6 aprire una mano avvia il conto alla rovescia, poi la corda si fissa', () => {
    const { store, it } = mkHands();
    it.end('L', 1000);
    expect(store.strings.length).toBe(0);
    it.update('L', { x: 50, y: 500 }); // la mano aperta si muove: il capo resta fermo
    it.update('R', { x: 320, y: 120 }); // l'altra mano continua a tendere
    expect(it.committing(1350)[0].progress).toBeCloseTo(0.5);
    expect(it.tick(1600).length).toBe(0);
    const made = it.tick(1700);
    expect(made.length).toBe(1);
    expect(store.strings[0].a).toEqual({ x: 0, y: 100 });
    expect(store.strings[0].b).toEqual({ x: 320, y: 120 });
    expect(it.ops.size).toBe(0);
    it.end('R', 1800); // rilascio tardivo: nessun effetto
    expect(store.strings.length).toBe(1);
  });
  it('SSR-INT-6 aprire anche la seconda mano entro il tempo annulla', () => {
    const { store, log, it } = mkHands();
    it.end('R', 1000);
    it.end('L', 1300);
    expect(it.tick(5000).length).toBe(0);
    expect(store.strings.length).toBe(0);
    expect(log).toContain('cancel');
    expect(it.begin('R', { x: 0, y: 0 }, 6000, 'draw', true, 700)).not.toBeNull();
  });
  it('SSR-STR-5 note standard: lunghezza agganciata alla nota', () => {
    const t: Tuning = { ...T, scale: 'libera', snap: true };
    const { a, b } = snapEndpoints({ x: 0, y: 0 }, { x: 0, y: 290 }, t);
    expect(a).toEqual({ x: 0, y: 0 });
    const f = freqForLength(b.y, t);
    expect(Math.abs(freqToMidi(f) - Math.round(freqToMidi(f)))).toBeLessThan(1e-6);
    expect(b.y).toBeCloseTo((t.refLength * t.baseFreq) / f, 6);
    const s = new StringStore(t);
    const c = s.add({ x: 0, y: 0 }, { x: 290, y: 0 });
    expect(c.b.x).toBeCloseTo(b.y, 6);
    // accordatura chitarra: solo Mi La Re Sol Si
    const g = freqForLength(300, { ...T, scale: 'chitarra', root: 5 });
    expect([2, 4, 7, 9, 11]).toContain(((Math.round(freqToMidi(g)) % 12) + 12) % 12);
  });
  it('SSR-STR-6 riordino: dal grave all\'acuto, lunghezze invariate, dentro lo schermo', () => {
    const s = new StringStore(T);
    s.add({ x: 10, y: 10 }, { x: 200, y: 300 });
    s.add({ x: 500, y: 500 }, { x: 600, y: 520 });
    s.add({ x: 50, y: 400 }, { x: 300, y: 380 });
    const L = new Map(s.strings.map(c => [c.id, Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y)]));
    const out = arrangeLayout(s.strings, { w: 1200, h: 800 });
    const placed = [...out.entries()].sort((p, q) => p[1].a.x - q[1].a.x);
    const freqs = placed.map(([id]) => s.get(id)!.freq);
    expect([...freqs].sort((x, y) => x - y)).toEqual(freqs);
    for (const [id, e] of out) {
      expect(Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y)).toBeCloseTo(L.get(id)!, 6);
      expect(e.a.x).toBe(e.b.x); // verticali
      expect(e.a.y).toBeGreaterThanOrEqual(80);
    }
  });
  it('SSR-MENU-3 due archi e voce lenta per l\'azione distruttiva', () => {
    const pos = layoutRings({ x: 500, y: 600 }, [5, 4], 150, 92, { w: 1000, h: 900 }, 30);
    expect(pos.length).toBe(9);
    const r = (p: { x: number; y: number }) => Math.hypot(p.x - 500, p.y - 600);
    expect(r(pos[0])).toBeCloseTo(150); expect(r(pos[6])).toBeCloseTo(242);
    const m = new PalmMenu(9, 30, 250, 350, 550, [5, 4]);
    m.slow.add(8);
    const view = { w: 1000, h: 900 }, palm = { x: 500, y: 600 };
    m.update({ palm, handPx: 60, pointer: null, pinchStarted: false }, view, 0);
    m.update({ palm, handPx: 60, pointer: null, pinchStarted: false }, view, 300);
    const target = m.slots[8];
    expect(m.update({ palm, handPx: 60, pointer: target, pinchStarted: true }, view, 600)).toBeNull(); // il pinch non basta
    expect(m.update({ palm, handPx: 60, pointer: target, pinchStarted: false }, view, 1300)).toBeNull();
    expect(m.update({ palm, handPx: 60, pointer: target, pinchStarted: false }, view, 2100)).toBe(8);
  });
});

describe('v0.5: menu sul lato opposto', () => {
  it('SSR-MENU-4 colonne sul lato opposto alla mano, dentro lo schermo, strumenti verso il centro', () => {
    const view = { w: 1280, h: 720 };
    const pos = layoutSide('right', [5, 4], view, 28);
    expect(pos.length).toBe(9);
    for (const p of pos) { expect(p.x).toBeGreaterThan(640); expect(p.x).toBeLessThanOrEqual(1280 - 28); expect(p.y).toBeGreaterThan(84); expect(p.y).toBeLessThan(720 - 112); }
    expect(pos[0].x).toBeLessThan(pos[5].x); // strumenti più interni dei comandi
    const left = layoutSide('left', [5, 4], view, 28);
    expect(Math.max(...left.map(p => p.x))).toBeLessThan(640);
    // telefono in verticale basso: le voci si compattano ma non si sovrappongono
    const small = layoutSide('right', [5, 4], { w: 390, h: 600 }, 28);
    const col = small.slice(0, 5).map(p => p.y);
    for (let i = 1; i < 5; i++) expect(col[i] - col[i - 1]).toBeGreaterThanOrEqual(56);
  });
  it('SSR-MENU-4 il lato si decide all\'apertura e non segue la mano', () => {
    const m = new PalmMenu(9, 28, 250, 350, 550, [5, 4]);
    const view = { w: 1000, h: 800 };
    m.update({ palm: { x: 200, y: 400 }, handPx: 80, pointer: null, pinchStarted: false }, view, 0);
    m.update({ palm: { x: 200, y: 400 }, handPx: 80, pointer: null, pinchStarted: false }, view, 300);
    expect(m.side).toBe('right');
    const before = m.slots.map(p => ({ ...p }));
    m.update({ palm: { x: 700, y: 300 }, handPx: 80, pointer: null, pinchStarted: false }, view, 400);
    expect(m.side).toBe('right');
    expect(m.slots).toEqual(before);
  });
});

describe('v0.5.1: robustezza', () => {
  it('SSR-REC-3 dopo una pausa lunga il loop non recupera le note perse', () => {
    const r = new Recorder();
    r.load({ events: Array.from({ length: 50 }, (_, i) => ({ t: i * 20, stringId: 1, freq: 220, vel: 1, pan: 0, pos: 0.5 })), length: 1000 });
    const p = new Player(); p.loop = true; p.start(0);
    expect(p.tick(r, 16).due.length).toBeGreaterThan(0);
    const gap = p.tick(r, 16 + 10 * 60 * 1000); // 10 minuti dopo
    expect(gap.due.length).toBeLessThanOrEqual(2);
    // il ritmo riprende normalmente
    let n = 0;
    for (let t = 16 + 10 * 60 * 1000 + 16; t < 16 + 10 * 60 * 1000 + 1016; t += 16) n += p.tick(r, t).due.length;
    expect(n).toBeGreaterThanOrEqual(48);
    expect(n).toBeLessThanOrEqual(52);
  });
});

describe('v0.5.2: più persone e tracking bloccato', () => {
  const scaled = (k: number, dx = 0) => hand({}).map(p => ({ x: 0.5 + (p.x - 0.5) * k + dx, y: 0.5 + (p.y - 0.5) * k }));
  it('SSR-TRK-5 con più di 2 mani si usano le 2 più vicine, etichette uniche', () => {
    const far = { label: 'Right', lm: scaled(0.5, -0.3) }, near1 = { label: 'Right', lm: scaled(1.2) }, near2 = { label: 'Left', lm: scaled(1.0, 0.2) }, far2 = { label: 'Left', lm: scaled(0.4, 0.3) };
    expect(handArea(near1.lm)).toBeGreaterThan(handArea(far.lm));
    const sel = selectHands([far, near1, far2, near2], 2);
    expect(sel.map(h => h.lm)).toEqual([near1.lm, near2.lm]);
    expect(selectHands([near1, far], 2).map(h => h.label)).toEqual(['Right', 'Right2']);
  });
  it('SSR-TRK-6 landmark identici per 45 fotogrammi = tracking congelato; il tremolio no', () => {
    const f = new FreezeDetector(45);
    const lm = hand({});
    let fired = 0;
    for (let i = 0; i < 46; i++) if (f.update([lm])) fired++;
    expect(fired).toBe(1);
    const g = new FreezeDetector(45);
    let n = 0;
    for (let i = 0; i < 200; i++) if (g.update([lm.map(p => ({ x: p.x + (i % 2) * 1e-3, y: p.y }))])) n++;
    expect(n).toBe(0);
    expect(g.update([])).toBe(false);
  });
});
