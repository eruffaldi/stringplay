// Corde Aeree — Emanuele Ruffaldi
// Applicazione principale: rendering, input touch/mouse, tracking AR, registrazione.
import { Vec, mapCover, dist, lerp, mid } from './core/geometry';
import { StringStore, Tuning, noteName, freqToMidi, NOTE_NAMES, freqForLength, Corda, SCALES, arrangeLayout } from './core/strings';
import { Interaction, Tool } from './core/interaction';
import { HandGesture, HandFrame, Smoother, H, HAND_CONNECTIONS, FACE_OVAL, LIPS_OUTER, mouthOpen, headRoll, palmFacing, isUserLeft, imageChiralityLeft, LM, Pose } from './core/gestures';
import { PalmMenu } from './core/palmmenu';
import { Recorder, Player, NoteEvent } from './core/recorder';
import { AudioEngine } from './audio';
import { Tracker } from './tracking';
import { t as tr, applyDom, detectLang, setLang, getLang, Lang, NOTE_NAMES_EN } from './i18n';
const names = () => (getLang() === 'en' ? NOTE_NAMES_EN : NOTE_NAMES);

declare const __APP_VERSION__: string;
const VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
const AUTHOR = 'Emanuele Ruffaldi';
const LS_KEY = 'corde-aeree.v1';

// ---------------- opzioni ----------------
interface Options {
  scale: string; root: number; pitch: number; sustain: number; reverb: number; volume: number; notes: boolean;
  camera: 'user' | 'environment'; mirror: boolean; sens: number; hands: boolean; strum: boolean; palm: boolean; fist: boolean;
  face: boolean; faceMarks: boolean; lang?: Lang;
  palmMenu: boolean; menuHand: 'left' | 'right'; oneHandDraw: boolean; snap: boolean;
}
const DEFAULTS: Options = {
  scale: 'pentatonica', root: 0, pitch: 0, sustain: 2.2, reverb: 0.25, volume: 0.8, notes: true,
  camera: 'user', mirror: true, sens: 0.5, hands: true, strum: true, palm: true, fist: true, face: false, faceMarks: false,
  palmMenu: true, menuHand: 'left', oneHandDraw: false, snap: false,
};

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function safeLoad(): { opts?: Partial<Options>; scene?: unknown; rec?: unknown } {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch { return {}; }
}

const saved = safeLoad();
const opts: Options = { ...DEFAULTS, ...(saved.opts ?? {}) };
// migrazione v0.5: il viso diventa disattivato di default anche per chi aveva salvato le opzioni precedenti
if (((saved as { optsV?: number }).optsV ?? 0) < 5) { opts.face = false; opts.faceMarks = false; }

const tuning = (): Tuning => ({ refLength: 320, baseFreq: 196 * Math.pow(2, opts.pitch / 12), scale: opts.scale, root: opts.root, snap: opts.snap });

const store = new StringStore(tuning());
const audio = new AudioEngine();
audio.sustain = opts.sustain; audio.reverb = opts.reverb; audio.volume = opts.volume;
const recorder = new Recorder();
const player = new Player();

// stato di vibrazione per corda
interface Vib { amp: number; t0: number; pos: number; freq: number }
const vibs = new Map<number, Vib>();
const sparks: { p: Vec; t0: number; hue: number }[] = [];

const canvas = $<HTMLCanvasElement>('canvas');
const ctx = canvas.getContext('2d')!;
const video = $<HTMLVideoElement>('video');
const tracker = new Tracker(video);
// su telefono 2 mani (più leggero), su computer 4 così più persone possono alternarsi
tracker.detectHands = matchMedia('(pointer: coarse)').matches ? 2 : 4;
tracker.onEvent = e => { if (e === 'rebuild') toast(tr('trackRebuilt'), false, 3000); else if (e === 'rebuild-failed') toast(tr('trackFailed'), true, 6000); };
let W = 0, Hh = 0, DPR = 1;

const hueFor = (f: number) => ((freqToMidi(f) % 12) / 12) * 300 + 20;

const MAX_PLUCKS_PER_FRAME = 24;
function pluck(c: Corda, pos: number, vel: number, record = true): void {
  if (++plucksThisFrame > MAX_PLUCKS_PER_FRAME) return; // SR-020: niente valanghe di note in un fotogramma
  if (sparks.length > 64) sparks.splice(0, sparks.length - 64);
  audio.pluck(c.freq, vel, panFor(mid(c.a, c.b).x), pos);
  vibs.set(c.id, { amp: 6 + 16 * vel, t0: performance.now(), pos, freq: c.freq });
  sparks.push({ p: lerp(c.a, c.b, pos), t0: performance.now(), hue: hueFor(c.freq) });
  if (record) recorder.record({ stringId: c.id, freq: c.freq, vel, pan: panFor(mid(c.a, c.b).x), pos }, performance.now());
}
const panFor = (x: number) => (W ? (x / W) * 2 - 1 : 0) * 0.7;

const inter = new Interaction(store, {
  pluck: (c, pos, vel) => pluck(c, pos, vel),
  changed: r => { if (r === 'cancel') { toast(tr('cancelled')); navigator.vibrate?.([10, 40, 10]); } scheduleSave(); updateEmpty(); },
});

if (saved.scene) { try { store.load(saved.scene as never); } catch { /* scena corrotta: si riparte vuoti */ } }
if (saved.rec) { try { recorder.load(saved.rec as never); } catch { /* ignora */ } }

// ---------------- persistenza ----------------
let saveTimer = 0;
function scheduleSave(): void {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ optsV: 5, opts, scene: store.toJSON(), rec: { events: recorder.events, length: recorder.length } })); } catch { /* storage non disponibile */ }
  }, 300);
}

// ---------------- toast ----------------
let toastTimer = 0;
function toast(msg: string, err = false, ms = 2600): void {
  const t = $('toast');
  t.textContent = msg;
  t.classList.toggle('err', err);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove('show'), ms);
}

function updateEmpty(): void { $('empty').style.opacity = store.strings.length ? '0' : '1'; }

// ---------------- canvas ----------------
function resize(): void {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; Hh = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(Hh * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// ---------------- input touch / mouse (SR-TOUCH) ----------------
interface PState { start: Vec; last: Vec; t0: number; moved: boolean; longTimer: number; op: boolean }
const pstates = new Map<number, PState>();
let lastTap: { id: number; t: number } | null = null;

const posOf = (e: PointerEvent): Vec => ({ x: e.clientX, y: e.clientY });

canvas.addEventListener('pointerdown', e => {
  audio.ensure();
  canvas.setPointerCapture(e.pointerId);
  const p = posOf(e), t = performance.now();
  const pid = 'p' + e.pointerId;
  const st: PState = { start: p, last: p, t0: t, moved: false, longTimer: 0, op: false };
  pstates.set(e.pointerId, st);
  inter.pluckTrack(pid, p, t, false);
  if (inter.tool === 'play') {
    // pressione lunga su una corda → la afferra
    st.longTimer = window.setTimeout(() => {
      if (st.moved) return;
      const op = inter.begin(pid, st.last, performance.now(), 'move');
      if (op) { st.op = true; navigator.vibrate?.(12); }
    }, 380);
  } else {
    st.op = !!inter.begin(pid, p, t);
  }
});

canvas.addEventListener('pointermove', e => {
  const st = pstates.get(e.pointerId);
  const pid = 'p' + e.pointerId;
  const evs = (e.getCoalescedEvents?.() ?? []).length ? e.getCoalescedEvents() : [e];
  for (const ce of evs) {
    const p = posOf(ce), t = ce.timeStamp || performance.now();
    if (!st) { continue; }
    if (dist(p, st.start) > 10) st.moved = true;
    st.last = p;
    if (st.op) inter.update(pid, p);
    else if (inter.tool === 'play') inter.pluckTrack(pid, p, t, true);
  }
});

function pointerEnd(e: PointerEvent, cancelled: boolean): void {
  const st = pstates.get(e.pointerId);
  const pid = 'p' + e.pointerId;
  pstates.delete(e.pointerId);
  inter.forget(pid);
  if (!st) return;
  clearTimeout(st.longTimer);
  if (st.op) { if (cancelled) inter.cancel(pid); else inter.end(pid); }
  else if (inter.ops.has(pid)) inter.cancel(pid);
  // doppio tocco su una corda in «Suona» → cancella
  if (!cancelled && inter.tool === 'play' && !st.moved && performance.now() - st.t0 < 250) {
    const h = store.hit(st.start, 22);
    const now = performance.now();
    if (h) {
      if (lastTap && lastTap.id === h.corda.id && now - lastTap.t < 320) { inter.removeString(h.corda.id); lastTap = null; toast(tr('stringDeleted')); }
      else { lastTap = { id: h.corda.id, t: now }; pluck(h.corda, h.t, 0.45); }
    }
  }
}
canvas.addEventListener('pointerup', e => pointerEnd(e, false));
canvas.addEventListener('pointercancel', e => pointerEnd(e, true));
canvas.addEventListener('contextmenu', e => e.preventDefault());

// ---------------- mani (SR-HAND) ----------------
interface HandState {
  g: HandGesture; tip: Smoother; pinch: Smoother; palm: Smoother;
  pose: Pose; pinching: boolean; screen: Vec[]; tipP: Vec; pinchP: Vec; palmP: Vec; palmLast: Vec; palmStill: number;
  fistOp: boolean; lastSeen: number; tips: Vec[];
  lm: LM[]; f: HandFrame | null; userLeft: boolean; facing: boolean; px: number;
}
const hands = new Map<string, HandState>();
let faceScreen: Vec[] | null = null;
let faceMouth = 0, faceRoll = 0, exprGain = 1, exprVib = 0;

// menu sul palmo (SR-012): strumenti + registra + play
type MenuAction = Tool | 'rec' | 'playback' | 'arrange' | 'clear';
// arco interno: strumenti; arco esterno: comandi
const MENU_ITEMS: MenuAction[] = ['play', 'draw', 'move', 'erase', 'group', 'arrange', 'rec', 'playback', 'clear'];
const menu = new PalmMenu(MENU_ITEMS.length, 28, 250, 350, 550, [5, 4]);
menu.slow.add(MENU_ITEMS.indexOf('clear'));
const COMMIT_MS = 700;
let menuHandId: string | null = null;

function screenOf(l: LM): Vec {
  const { w, h } = tracker.videoSize;
  return mapCover(l.x, l.y, w, h, W, Hh, opts.mirror && opts.camera === 'user');
}

function runMenuAction(a: MenuAction): void {
  if (a === 'rec') toggleRec();
  else if (a === 'playback') togglePlay();
  else if (a === 'arrange') arrangeAll();
  else if (a === 'clear') clearAll();
  else { setTool(a); toast(tr(('tool_' + a) as 'tool_play'), false, 900); }
  navigator.vibrate?.(15);
}

function releaseHand(id: string, hs: HandState): void {
  inter.cancel(id); if (hs.fistOp) inter.end(id + 'F'); hs.fistOp = false;
}

function processHands(list: { label: string; lm: LM[] }[], t: number): void {
  const seen = new Set<string>();
  // 1) stato di ogni mano
  for (const { label, lm } of list) {
    const id = 'h' + label;
    seen.add(id);
    let hs = hands.get(id);
    if (!hs) {
      hs = { g: new HandGesture(opts.sens), tip: new Smoother(0.6), pinch: new Smoother(0.5), palm: new Smoother(0.4), pose: 'none', pinching: false,
        screen: [], tipP: { x: 0, y: 0 }, pinchP: { x: 0, y: 0 }, palmP: { x: 0, y: 0 }, palmLast: { x: 0, y: 0 }, palmStill: 0, fistOp: false, lastSeen: t, tips: [],
        lm, f: null, userLeft: false, facing: false, px: 100 };
      hands.set(id, hs);
    }
    hs.g.sensitivity = opts.sens;
    hs.lastSeen = t;
    hs.lm = lm;
    hs.screen = lm.map(screenOf);
    hs.f = hs.g.update(lm, t);
    hs.pose = hs.f.pose; hs.pinching = hs.f.pinching;
    hs.userLeft = isUserLeft(label);
    hs.facing = palmFacing(lm, imageChiralityLeft(label, opts.camera === 'user'));
    hs.px = dist(hs.screen[H.WRIST], hs.screen[H.MIDDLE_MCP]);
    hs.tipP = hs.tip.next(hs.screen[H.INDEX_TIP]);
    hs.pinchP = hs.pinch.next(mid(hs.screen[H.THUMB_TIP], hs.screen[H.INDEX_TIP]));
    const palmRaw = [0, 5, 9, 13, 17].map(i => hs!.screen[i]).reduce((a, b) => ({ x: a.x + b.x / 5, y: a.y + b.y / 5 }), { x: 0, y: 0 });
    hs.palmP = hs.palm.next(palmRaw);
  }

  // 2) menu: la mano scelta (sinistra di default) a palmo aperto verso la camera
  const live = [...hands.entries()].filter(([id]) => seen.has(id));
  const wantLeft = opts.menuHand === 'left';
  // durante la costruzione di una corda il menu non si apre (aprire la mano serve a confermare)
  const building = [...inter.ops.values()].some(o => o.kind === 'pair');
  const mh = opts.palmMenu && !building ? live.find(([, h]) => h.userLeft === wantLeft && h.pose === 'open' && h.facing) : undefined;
  const ptr = live.find(([id]) => id !== (mh?.[0] ?? menuHandId));
  if (mh) menuHandId = mh[0];
  const wasOpen = menu.open;
  const sel = menu.update({
    palm: mh ? mh[1].palmP : null,
    handPx: mh ? mh[1].px : 100,
    pointer: ptr ? ptr[1].tipP : null,
    pinchStarted: !!ptr?.[1].f?.pinchStarted,
  }, { w: W, h: Hh }, t);
  if (menu.open && !wasOpen) for (const [id, h] of live) releaseHand(id, h);
  if (sel != null) runMenuAction(MENU_ITEMS[sel]);
  if (!menu.open && !mh) menuHandId = null;

  // 3) azioni (sospese mentre il menu è aperto)
  for (const [id, hs] of live) {
    const f = hs.f!;
    const isMenuHand = id === menuHandId;
    if (menu.open) { inter.pluckTrack(id + 'i', hs.tipP, t, false); [0, 1, 2].forEach(k => inter.pluckTrack(id + 'f' + k, hs.screen[[12, 16, 20][k]], t, false)); continue; }

    const tool = inter.tool;
    // SR-014: in «Suona» le mani suonano soltanto (niente pinch, pugno o palmo)
    if (tool !== 'play') {
      if (f.pinchStarted) {
        if (tool === 'draw') inter.begin(id, hs.pinchP, t, 'draw', !opts.oneHandDraw || inter.hasPending(id), COMMIT_MS);
        else inter.begin(id, hs.pinchP, t, tool);
      } else if (f.pinching) inter.update(id, hs.pinchP);
      if (f.pinchEnded) inter.end(id, t);

      // pugno → raccoglie e trascina (Sposta, Gruppo)
      if (opts.fist && (tool === 'move' || tool === 'group') && f.pose === 'fist' && f.heldMs > 200 && !hs.fistOp && !f.pinching) {
        hs.fistOp = !!inter.beginGather(id + 'F', hs.palmP, 110);
        if (hs.fistOp) navigator.vibrate?.(10);
      }
    }
    if (hs.fistOp) {
      if (f.pose === 'fist' && tool !== 'play') inter.update(id + 'F', hs.palmP);
      else { inter.end(id + 'F'); hs.fistOp = false; }
    }

    // pizzico: indice teso, oppure tutte le punte a mano aperta
    const armed = !f.pinching && f.pose !== 'fist' && !hs.fistOp && (tool === 'play' || tool === 'draw' || tool === 'move');
    inter.pluckTrack(id + 'i', hs.tipP, t, armed && (f.pose === 'point' || f.pose === 'open' || f.pose === 'none'));
    const others = [H.MIDDLE_TIP, H.RING_TIP, H.PINKY_TIP];
    hs.tips = others.map(i => hs.screen[i]);
    others.forEach((idx, k) => inter.pluckTrack(id + 'f' + k, hs.screen[idx], t, armed && opts.strum && f.pose === 'open'));

    // palmo aperto fermo su una corda → cancella (solo in «Cancella»)
    const speed = dist(hs.palmP, hs.palmLast);
    hs.palmLast = hs.palmP;
    if (opts.palm && tool === 'erase' && !isMenuHand && f.pose === 'open' && speed < 6 && store.within(hs.palmP, 60).length) {
      hs.palmStill += 1;
      if (hs.palmStill > 24) { inter.eraseAt(hs.palmP, 60); hs.palmStill = 0; navigator.vibrate?.(20); }
    } else hs.palmStill = Math.max(0, hs.palmStill - 3);
  }

  // mani perse: chiude le operazioni aperte
  for (const [id, hs] of hands) {
    if (seen.has(id)) continue;
    if (t - hs.lastSeen > 250) {
      inter.end(id, t); inter.end(id + 'F');
      inter.forget(id + 'i'); [0, 1, 2].forEach(k => inter.forget(id + 'f' + k));
      hands.delete(id);
    }
  }
}

function processFace(lm: LM[] | null): void {
  if (!lm) { faceScreen = null; exprGain += (1 - exprGain) * 0.1; exprVib *= 0.9; audio.setExpression(exprGain, exprVib); return; }
  faceScreen = lm.map(screenOf);
  if (!opts.face) { audio.setExpression(1, 0); return; }
  faceMouth = mouthOpen(lm);
  faceRoll = headRoll(lm);
  const tilt = Math.max(0, Math.abs(faceRoll) - 0.1);
  exprGain = 0.55 + 0.95 * faceMouth;
  exprVib = Math.min(60, tilt * 160);
  audio.setExpression(exprGain, exprVib);
}

// ---------------- rendering ----------------
function drawBackground(t: number): void {
  ctx.clearRect(0, 0, W, Hh);
  if (tracker.active) { ctx.fillStyle = 'rgba(8,10,14,.25)'; ctx.fillRect(0, 0, W, Hh); return; }
  const g = ctx.createRadialGradient(W * 0.5, Hh * 0.45, 0, W * 0.5, Hh * 0.45, Math.max(W, Hh) * 0.75);
  g.addColorStop(0, '#161a23'); g.addColorStop(1, '#0a0b0f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hh);
  ctx.fillStyle = 'rgba(255,255,255,.05)';
  const step = 32, off = (t * 0.004) % step;
  for (let x = (W / 2) % step; x < W; x += step) for (let y = (Hh / 2 + off * 0) % step; y < Hh; y += step) ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
}

const GROUP_COLORS = ['#f2b544', '#4fd1a5', '#7aa7ff', '#ff7a9c', '#c792ff', '#5fd3e8'];

function drawString(s: Corda, t: number, grabbed: boolean): void {
  const vb = vibs.get(s.id);
  const len = dist(s.a, s.b);
  const nx = -(s.b.y - s.a.y) / (len || 1), ny = (s.b.x - s.a.x) / (len || 1);
  const hue = hueFor(s.freq);
  let amp = 0, phase = 0, pos = 0.5;
  if (vb) {
    const el = (t - vb.t0) / 1000;
    amp = vb.amp * Math.exp(-el * (2.2 / audio.sustain) * 1.6);
    if (amp < 0.15) { vibs.delete(s.id); amp = 0; }
    phase = Math.cos(el * Math.min(70, vb.freq / 6) * Math.PI * 2);
    pos = vb.pos;
  }
  if (s.group != null) {
    ctx.save();
    ctx.strokeStyle = GROUP_COLORS[s.group % GROUP_COLORS.length];
    ctx.globalAlpha = 0.35; ctx.lineWidth = 12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(s.a.x, s.a.y); ctx.lineTo(s.b.x, s.b.y); ctx.stroke();
    ctx.restore();
  }
  const lw = 2 + Math.min(3, 300 / Math.max(60, len)) * 0.6;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = `hsl(${hue} 85% ${grabbed ? 80 : 66}%)`;
  ctx.shadowColor = `hsl(${hue} 90% 60%)`;
  ctx.shadowBlur = 6 + amp * 1.2 + (grabbed ? 10 : 0);
  ctx.lineWidth = lw;
  ctx.beginPath();
  const N = 28;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    // forma triangolare smussata attorno al punto di pizzico + armonica base
    const tri = u < pos ? u / pos : (1 - u) / (1 - pos);
    const shape = 0.55 * Math.sin(Math.PI * u) + 0.45 * tri;
    const d = amp * phase * shape;
    const x = s.a.x + (s.b.x - s.a.x) * u + nx * d, y = s.a.y + (s.b.y - s.a.y) * u + ny * d;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
  // piroli
  for (const e of [s.a, s.b]) {
    ctx.fillStyle = '#d9b26a'; ctx.beginPath(); ctx.arc(e.x, e.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2c12'; ctx.beginPath(); ctx.arc(e.x, e.y, 2, 0, Math.PI * 2); ctx.fill();
  }
  if (opts.notes) {
    const m = mid(s.a, s.b);
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(238,240,244,.75)';
    ctx.textAlign = 'center';
    ctx.fillText(noteName(s.freq, names()), m.x + nx * 16, m.y + ny * 16 + 4);
  }
}

function drawPreview(a: Vec, b: Vec): void {
  const f = freqForLength(dist(a, b), store.tuning);
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = `hsl(${hueFor(f)} 80% 70%)`; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.setLineDash([]);
  const m = mid(a, b);
  ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(12,14,19,.8)';
  const label = dist(a, b) < 30 ? '…' : noteName(f, names());
  const tw = ctx.measureText(label).width + 14;
  ctx.fillRect(m.x - tw / 2, m.y - 28, tw, 20);
  ctx.fillStyle = '#fff'; ctx.fillText(label, m.x, m.y - 14);
  ctx.restore();
}

function drawHands(t: number): void {
  for (const hs of hands.values()) {
    if (t - hs.lastSeen > 120) continue;
    const pts = hs.screen;
    if (opts.hands) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (const [a, b] of HAND_CONNECTIONS) { ctx.moveTo(pts[a].x, pts[a].y); ctx.lineTo(pts[b].x, pts[b].y); }
      ctx.stroke();
      for (let i = 0; i < pts.length; i++) {
        const tip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
        ctx.fillStyle = tip ? '#f2b544' : '#cfd6e2';
        ctx.beginPath(); ctx.arc(pts[i].x, pts[i].y, tip ? 4.5 : 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    // indicatori di stato
    ctx.save();
    if (hs.pinching) {
      ctx.strokeStyle = '#f2b544'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(hs.pinchP.x, hs.pinchP.y, 14, 0, Math.PI * 2); ctx.stroke();
    } else if (hs.pose === 'fist' && opts.fist) {
      ctx.strokeStyle = hs.fistOp ? '#4fd1a5' : 'rgba(79,209,165,.5)'; ctx.setLineDash([5, 5]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(hs.palmP.x, hs.palmP.y, 110, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(242,181,68,.25)';
      ctx.beginPath(); ctx.arc(hs.tipP.x, hs.tipP.y, 12, 0, Math.PI * 2); ctx.fill();
    }
    if (hs.palmStill > 2 && opts.palm) {
      ctx.strokeStyle = '#ff4d5e'; ctx.lineWidth = 4; ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(hs.palmP.x, hs.palmP.y, 60, -Math.PI / 2, -Math.PI / 2 + (hs.palmStill / 24) * Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
}

function drawFace(): void {
  if (!faceScreen || !opts.faceMarks) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(122,167,255,.55)'; ctx.lineWidth = 1.5;
  for (const loop of [FACE_OVAL, LIPS_OUTER]) {
    ctx.beginPath();
    loop.forEach((i, k) => { const p = faceScreen![i]; if (!p) return; if (k === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(122,167,255,.7)';
  for (let i = 0; i < faceScreen.length; i += 9) { const p = faceScreen[i]; ctx.fillRect(p.x - 1, p.y - 1, 2, 2); }
  // indicatori espressione
  const top = faceScreen[10], x = top.x, y = top.y - 26;
  ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  if (opts.face) {
    ctx.fillStyle = 'rgba(12,14,19,.75)'; ctx.fillRect(x - 74, y - 14, 148, 20);
    ctx.fillStyle = '#cfe0ff';
    ctx.fillText(`vol ${Math.round(exprGain * 100)}% · vib ${Math.round(exprVib)}¢`, x, y);
  }
  ctx.restore();
}

function drawSparks(t: number): void {
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i], el = (t - s.t0) / 450;
    if (el > 1) { sparks.splice(i, 1); continue; }
    ctx.strokeStyle = `hsla(${s.hue} 90% 70% / ${1 - el})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(s.p.x, s.p.y, 6 + el * 26, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawLassos(): void {
  for (const pts of inter.lassos()) {
    if (pts.length < 2) continue;
    ctx.save();
    ctx.setLineDash([5, 5]); ctx.strokeStyle = '#4fd1a5'; ctx.fillStyle = 'rgba(79,209,165,.08)'; ctx.lineWidth = 2;
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}


// ---------------- menu sul palmo: disegno ----------------
const ICONS: Record<MenuAction, { d: string; fill?: boolean; dash?: boolean }> = {
  play: { d: 'M3 8c6 3 12 3 18 0M3 16c6-3 12-3 18 0M14 12a2 2 0 1 1-4 0a2 2 0 1 1 4 0' },
  draw: { d: 'M6.5 17.5 17.5 6.5M7 19a2 2 0 1 1-4 0a2 2 0 1 1 4 0M21 5a2 2 0 1 1-4 0a2 2 0 1 1 4 0' },
  move: { d: 'M12 3v18M3 12h18M12 3l-3 3m3-3 3 3M12 21l-3-3m3 3 3-3M3 12l3-3m-3 3 3 3M21 12l-3-3m3 3-3 3' },
  erase: { d: 'm16 3 5 5-11 11H5l-2-2 13-14ZM9 21h12M10 9l5 5' },
  group: { d: 'M8 4h8a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V9a5 5 0 0 1 5-5Z', dash: true },
  rec: { d: 'M19 12a7 7 0 1 1-14 0a7 7 0 1 1 14 0Z', fill: true },
  arrange: { d: 'M5 3v18M10 5v14M15 7v10M20 9v6' },
  clear: { d: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3' },
  playback: { d: 'M7 4.5v15l13-7.5z', fill: true },
};
const STOP_ICON = 'M6 6h12v12H6z';
const iconPaths = new Map<string, Path2D>();
const path2d = (d: string) => { let p = iconPaths.get(d); if (!p) { p = new Path2D(d); iconPaths.set(d, p); } return p; };

function menuLabel(a: MenuAction): string {
  if (a === 'rec') return recorder.recording ? tr('stop') : tr('rec');
  if (a === 'playback') return player.playing ? tr('stop') : tr('play');
  if (a === 'arrange') return tr('arrange');
  if (a === 'clear') return tr('clearAll');
  return tr(('tool_' + a) as 'tool_play');
}

function drawMenu(t: number): void {
  if (!menu.open) return;
  ctx.save();
  // alone sul palmo
  ctx.fillStyle = 'rgba(242,181,68,.12)';
  ctx.beginPath(); ctx.arc(menu.anchor.x, menu.anchor.y, 46, 0, Math.PI * 2); ctx.fill();
  // pannello dietro le colonne
  if (menu.slots.length) {
    const xs = menu.slots.map(p => p.x), ys = menu.slots.map(p => p.y), r = menu.itemR;
    const x0 = Math.min(...xs) - r - 16, x1 = Math.max(...xs) + r + 16, y0 = Math.min(...ys) - r - 14, y1 = Math.max(...ys) + r + 30;
    ctx.fillStyle = 'rgba(12,14,19,.55)';
    ctx.beginPath(); ctx.roundRect(x0, y0, x1 - x0, y1 - y0, 22); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1; ctx.stroke();
  }
  menu.slots.forEach((p, i) => {
    const a = MENU_ITEMS[i];
    const active = a === inter.tool || (a === 'rec' && recorder.recording) || (a === 'playback' && player.playing);
    const hover = i === menu.hover;
    const flash = i === menu.lastSelected && t - menu.lastSelectedAt < 300;
    const r = menu.itemR * (hover ? 1.12 : 1);
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 12;
    ctx.fillStyle = flash ? '#ffffff' : active ? (a === 'rec' ? '#ff4d5e' : '#f2b544') : 'rgba(18,21,28,.88)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = hover ? '#f2b544' : 'rgba(255,255,255,.18)'; ctx.lineWidth = hover ? 2.5 : 1;
    ctx.stroke();
    if (hover && menu.dwell > 0) {
      ctx.strokeStyle = '#f2b544'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y, r + 6, -Math.PI / 2, -Math.PI / 2 + menu.dwell * Math.PI * 2); ctx.stroke();
    }
    // icona 24×24 scalata
    const ic = ICONS[a];
    const d = a === 'playback' && player.playing ? STOP_ICON : ic.d;
    const col = active && a !== 'rec' ? '#1b1406' : active ? '#fff' : a === 'rec' || a === 'clear' ? '#ff4d5e' : '#eef0f4';
    ctx.save();
    ctx.translate(p.x - 13, p.y - 13); ctx.scale(26 / 24, 26 / 24);
    ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (ic.dash) ctx.setLineDash([3, 2.5]);
    if (ic.fill || (a === 'playback')) { ctx.fillStyle = col; ctx.fill(path2d(d)); } else { ctx.strokeStyle = col; ctx.stroke(path2d(d)); }
    ctx.restore();
    // etichetta
    ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    const lab = menuLabel(a), tw = ctx.measureText(lab).width + 10;
    ctx.fillStyle = 'rgba(12,14,19,.8)'; ctx.fillRect(p.x - tw / 2, p.y + r + 4, tw, 17);
    ctx.fillStyle = '#eef0f4'; ctx.fillText(lab, p.x, p.y + r + 17);
  });
  ctx.restore();
}

function drawCommitting(t: number): void {
  for (const c of inter.committing(t)) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(c.p.x, c.p.y, 22, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#4fd1a5';
    ctx.beginPath(); ctx.arc(c.p.x, c.p.y, 22, -Math.PI / 2, -Math.PI / 2 + c.progress * Math.PI * 2); ctx.stroke();
    ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    const lab = tr('commitHint'), tw = ctx.measureText(lab).width + 12;
    ctx.fillStyle = 'rgba(12,14,19,.8)'; ctx.fillRect(c.p.x - tw / 2, c.p.y - 58, tw, 20);
    ctx.fillStyle = '#fff'; ctx.fillText(lab, c.p.x, c.p.y - 44);
    ctx.restore();
  }
}

function drawPending(t: number): void {
  for (const p of inter.pending()) {
    const k = (Math.sin(t / 180) + 1) / 2;
    ctx.save();
    ctx.strokeStyle = `rgba(242,181,68,${0.5 + 0.5 * k})`; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(p.x, p.y, 18 + 6 * k, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    const lab = tr('pinchOther'), tw = ctx.measureText(lab).width + 12;
    ctx.fillStyle = 'rgba(12,14,19,.8)'; ctx.fillRect(p.x - tw / 2, p.y - 52, tw, 20);
    ctx.fillStyle = '#fff'; ctx.fillText(lab, p.x, p.y - 38);
    ctx.restore();
  }
}

// ---------------- trasporto (SR-REC) ----------------
const recBtn = $('recBtn'), playBtn = $<HTMLButtonElement>('playBtn'), loopBtn = $('loopBtn'), timeEl = $('time');

function refreshTransport(): void {
  recBtn.setAttribute('aria-pressed', String(recorder.recording));
  playBtn.setAttribute('aria-pressed', String(player.playing));
  playBtn.disabled = recorder.recording || recorder.events.length === 0;
  loopBtn.setAttribute('aria-pressed', String(player.loop));
  playBtn.querySelector('span')!.textContent = player.playing ? tr('stop') : tr('play');
}

function toggleRec(): void {
  audio.ensure();
  if (recorder.recording) { recorder.stop(performance.now()); toast(tr('recorded', { n: recorder.events.length })); scheduleSave(); }
  else { player.stop(); recorder.start(performance.now()); toast(tr('recStart')); }
  refreshTransport();
}
function togglePlay(): void {
  audio.ensure();
  if (player.playing) player.stop();
  else if (recorder.events.length) player.start(performance.now());
  refreshTransport();
}
recBtn.addEventListener('click', toggleRec);
playBtn.addEventListener('click', togglePlay);
loopBtn.addEventListener('click', () => { player.loop = !player.loop; refreshTransport(); });

function playEvent(e: NoteEvent): void {
  const c = store.get(e.stringId);
  if (c) pluck({ ...c, freq: e.freq } as Corda, e.pos, e.vel, false);
  else audio.pluck(e.freq, e.vel, e.pan, e.pos);
}

function updateTime(t: number): void {
  let cur = 0, tot = recorder.length;
  if (recorder.recording) tot = 0;
  const tick = player.tick(recorder, t);
  for (const e of tick.due) playEvent(e);
  if (tick.ended) refreshTransport();
  if (player.playing) cur = tick.pos;
  const b = timeEl.querySelector('b')!;
  b.textContent = recorder.recording ? '● ' + recorder.events.length : (cur / 1000).toFixed(1);
  timeEl.childNodes[1].textContent = recorder.recording ? ' ' + tr('notesUnit') : ` / ${(tot / 1000).toFixed(1)} s`;
  (timeEl.querySelector('i') as HTMLElement).style.setProperty('--p', tot ? `${(cur / tot) * 100}%` : '0%');
}

// ---------------- loop principale ----------------
let frameErrors = 0;
let lastResumeTry = 0;
let plucksThisFrame = 0;
/** SR-020: il ciclo si riprogramma per primo e un errore in un fotogramma non lo ferma mai */
function frame(): void {
  requestAnimationFrame(frame);
  plucksThisFrame = 0;
  try { frameBody(); } catch (err) {
    frameErrors++;
    console.error(err);
    if (frameErrors === 1) toast(tr('frameError'), true, 5000);
  }
}

function frameBody(): void {
  const t = performance.now();
  if (tracker.active) {
    try {
      const r = tracker.detect(t);
      if (r) { processHands(r.hands, t); processFace(r.face); }
    } catch (err) { console.warn(err); }
  }
  drawBackground(t);
  const grabbed = inter.grabbed();
  for (const s of store.strings) drawString(s, t, grabbed.has(s.id));
  stepArrange(t);
  inter.tick(t);
  for (const p of inter.previews()) drawPreview(p.a, p.b);
  drawCommitting(t);
  drawLassos();
  drawSparks(t);
  if (tracker.active) { drawFace(); drawHands(t); drawPending(t); drawMenu(t); }
  updateTime(t);

  // watchdog: camera ferma da 2 s con la pagina visibile → prova a riprenderla
  if (tracker.active && document.visibilityState === 'visible' && t - lastResumeTry > 1000 && (t - tracker.lastFrameAt > 2000 || tracker.stalled)) {
    lastResumeTry = t;
    void tracker.resume();
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (tracker.active) void tracker.resume();
  if (audio.ctx && audio.ctx.state !== 'running') void audio.ctx.resume().catch(() => {});
});

// ---------------- riordino e pulizia (SR-015, SR-016) ----------------
let arrangeAnim: { from: Map<number, { a: Vec; b: Vec }>; to: Map<number, { a: Vec; b: Vec }>; t0: number } | null = null;
function arrangeAll(): void {
  if (!store.strings.length) return;
  inter.cancelAll();
  const to = arrangeLayout(store.strings, { w: W, h: Hh }, { top: Math.min(90, Hh * 0.12), bottom: W < 640 ? 150 : 110, side: 24 });
  const from = new Map(store.strings.map(c => [c.id, { a: { ...c.a }, b: { ...c.b } }]));
  arrangeAnim = { from, to, t0: performance.now() };
  toast(tr('arranged'), false, 1200);
}
function stepArrange(t: number): void {
  if (!arrangeAnim) return;
  const k = Math.min(1, (t - arrangeAnim.t0) / 450), e = 1 - Math.pow(1 - k, 3);
  for (const c of store.strings) {
    const f = arrangeAnim.from.get(c.id), g = arrangeAnim.to.get(c.id);
    if (!f || !g) continue;
    c.a = lerp(f.a, g.a, e); c.b = lerp(f.b, g.b, e);
  }
  if (k >= 1) { arrangeAnim = null; scheduleSave(); }
}
function clearAll(): void {
  const n = store.strings.length;
  inter.cancelAll(); arrangeAnim = null;
  store.clear(); vibs.clear(); scheduleSave(); updateEmpty();
  toast(tr('clearedN', { n }));
  navigator.vibrate?.(30);
}
// pulsante «Pulisci»: secondo tocco entro 2,5 s per confermare
let clearArmed = 0;
$('dockClear').addEventListener('click', () => {
  const b = $('dockClear');
  if (clearArmed > 0 && performance.now() - clearArmed < 2500) { clearArmed = 0; b.classList.remove('armed'); b.querySelector('span')!.textContent = tr('clearAll'); clearAll(); return; }
  if (!store.strings.length) return;
  clearArmed = performance.now(); b.classList.add('armed'); b.querySelector('span')!.textContent = tr('sure');
  setTimeout(() => { if (clearArmed && performance.now() - clearArmed >= 2400) { clearArmed = 0; b.classList.remove('armed'); b.querySelector('span')!.textContent = tr('clearAll'); } }, 2600);
});
$('dockArrange').addEventListener('click', () => arrangeAll());

// ---------------- strumenti ----------------
function setTool(tool: Tool): void {
  for (const id of [...inter.ops.keys()]) inter.cancel(id);
  inter.tool = tool;
  document.querySelectorAll<HTMLButtonElement>('#tools .tool').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === tool)));
  canvas.style.cursor = tool === 'play' ? 'pointer' : tool === 'move' ? 'grab' : 'crosshair';
}
document.querySelectorAll<HTMLButtonElement>('#tools .tool').forEach(b => b.addEventListener('click', () => { setTool(b.dataset.tool as Tool); toast(tr(('tool_' + b.dataset.tool) as 'tool_play'), false, 900); }));

// ---------------- tracking ----------------
const trackBtn = $('trackBtn'), trackLbl = $('trackLbl');
let starting = false;
async function toggleTracking(): Promise<void> {
  audio.ensure();
  if (starting) return;
  if (tracker.active) {
    tracker.stop(); hands.clear(); faceScreen = null; audio.setExpression(1, 0);
    video.classList.remove('on'); trackBtn.classList.remove('live'); trackBtn.classList.add('primary');
    trackLbl.textContent = tr('trackOn');
    return;
  }
  starting = true; trackLbl.textContent = tr('trackStarting');
  try {
    tracker.useFace = opts.face || opts.faceMarks;
    await tracker.start(opts.camera, s => toast(s, false, 8000));
    video.classList.add('on'); applyMirror();
    trackBtn.classList.remove('primary'); trackBtn.classList.add('live');
    trackLbl.textContent = tr('trackLive');
    toast(tr('trackActive', { d: tracker.delegate }), false, 4000);
  } catch (err) {
    tracker.stop();
    const msg = err instanceof Error ? err.message : String(err);
    const nice = /Permission|NotAllowed/i.test(msg) ? tr('errPermission')
      : /not found|NotFound/i.test(msg) ? tr('errNoCamera')
      : /import|fetch|Failed to load/i.test(msg) ? tr('errCdn')
      : msg;
    toast(nice, true, 7000);
    trackLbl.textContent = tr('trackOn');
  } finally { starting = false; }
}
trackBtn.addEventListener('click', () => void toggleTracking());
function applyMirror(): void { video.classList.toggle('mirror', opts.mirror && opts.camera === 'user'); }

// ---------------- opzioni ----------------
const sheet = $('sheet');
$('optBtn').addEventListener('click', () => sheet.classList.toggle('open'));
$('closeOpt').addEventListener('click', () => sheet.classList.remove('open'));
const help = $('help');
$('helpBtn').addEventListener('click', () => help.classList.add('open'));
$('closeHelp').addEventListener('click', () => help.classList.remove('open'));
help.addEventListener('click', e => { if (e.target === help) help.classList.remove('open'); });

const rootSel = $<HTMLSelectElement>('oRoot');
function fillRoots(): void {
  rootSel.textContent = '';
  names().forEach((n, i) => { const o = document.createElement('option'); o.value = String(i); o.textContent = n; rootSel.appendChild(o); });
  rootSel.value = String(opts.root);
}
fillRoots();

type Fmt = (v: number) => string;
function bindRange(id: string, key: keyof Options, fmt: Fmt, apply: () => void): void {
  const el = $<HTMLInputElement>(id), out = $('v' + id.slice(1));
  el.value = String(opts[key]); out.textContent = fmt(Number(el.value));
  el.addEventListener('input', () => { (opts[key] as number) = Number(el.value); out.textContent = fmt(Number(el.value)); apply(); scheduleSave(); });
}
function bindCheck(id: string, key: keyof Options, apply: () => void = () => {}): void {
  const el = $<HTMLInputElement>(id);
  el.checked = opts[key] as boolean;
  el.addEventListener('change', () => { (opts[key] as boolean) = el.checked; apply(); scheduleSave(); });
}
function bindSelect(id: string, key: keyof Options, numeric: boolean, apply: () => void): void {
  const el = $<HTMLSelectElement>(id);
  el.value = String(opts[key]);
  el.addEventListener('change', () => { (opts as unknown as Record<string, unknown>)[key] = numeric ? Number(el.value) : el.value; apply(); scheduleSave(); });
}
const retune = () => store.retune(tuning());
bindSelect('oScale', 'scale', false, retune);
bindCheck('oSnap', 'snap', () => { retune(); if (opts.snap) { for (const c of store.strings) store.setEndpoints(c.id, c.a, c.b); scheduleSave(); } });
bindSelect('oRoot', 'root', true, retune);
bindRange('oPitch', 'pitch', v => (v > 0 ? '+' : '') + v + ' st', retune);
bindRange('oSustain', 'sustain', v => v.toFixed(1) + ' s', () => audio.setSustain(opts.sustain));
bindRange('oReverb', 'reverb', v => Math.round(v * 100) + '%', () => audio.setReverb(opts.reverb));
bindRange('oVolume', 'volume', v => Math.round(v * 100) + '%', () => audio.setVolume(opts.volume));
bindCheck('oNotes', 'notes');
bindSelect('oCamera', 'camera', false, () => { applyMirror(); if (tracker.active) { tracker.stop(); void toggleTracking(); } });
bindCheck('oMirror', 'mirror', applyMirror);
bindRange('oSens', 'sens', v => Math.round(v * 100) + '%', () => {});
bindCheck('oHands', 'hands');
bindCheck('oStrum', 'strum');
bindCheck('oPalm', 'palm');
bindCheck('oFist', 'fist');
bindCheck('oPalmMenu', 'palmMenu');
bindSelect('oMenuHand', 'menuHand', false, () => {});
bindCheck('oOneHand', 'oneHandDraw');
const faceChanged = () => { tracker.useFace = opts.face || opts.faceMarks; if (tracker.useFace) void tracker.ensureFace(st => toast(st, false, 4000)); else faceScreen = null; };
bindCheck('oFace', 'face', () => { faceChanged(); if (!opts.face) audio.setExpression(1, 0); });
bindCheck('oFaceMarks', 'faceMarks', faceChanged);

/** arpa di 7 corde: lunghezze calcolate per suonare gradi successivi della scala attiva */
function demoHarp(): void {
  const n = 7, tu = store.tuning, cx = W / 2, span = Math.min(W * 0.8, 560);
  const steps = SCALES[tu.scale] ?? [0, 2, 4, 5, 7, 9, 11];
  const freqs: number[] = [];
  for (let m = Math.round(freqToMidi(tu.baseFreq)); freqs.length < n; m++) {
    if (steps.includes((((m - tu.root) % 12) + 12) % 12)) freqs.push(440 * Math.pow(2, (m - 69) / 12));
  }
  const maxLen = (tu.refLength * tu.baseFreq) / freqs[0];
  const scale = Math.min(1, (Hh * 0.6) / maxLen);
  const cy = Hh * 0.47;
  for (let i = 0; i < n; i++) {
    const x = cx - span / 2 + (span / (n - 1)) * i;
    // se lo schermo è piccolo l'arpa intera si rimpicciolisce: si sposta tutto di ottava
    const len = ((tu.refLength * tu.baseFreq) / freqs[i]) * (scale < 1 ? 0.5 : 1) / 1.0005;
    store.add({ x, y: cy - len / 2 }, { x: x + len * 0.06, y: cy + len / 2 });
  }
  const ids = store.strings.slice(-n).map(s => s.id);
  store.group(ids);
  scheduleSave(); updateEmpty();
}
$('demoBtn').addEventListener('click', () => { demoHarp(); sheet.classList.remove('open'); toast(tr('harpAdded')); });
$('clearBtn').addEventListener('click', () => { store.clear(); vibs.clear(); scheduleSave(); updateEmpty(); toast(tr('stringsCleared')); });
$('clearRecBtn').addEventListener('click', () => { player.stop(); recorder.clear(); refreshTransport(); scheduleSave(); toast(tr('recCleared')); });
$('exportBtn').addEventListener('click', () => {
  const data = JSON.stringify({ app: 'corde-aeree', version: VERSION, author: AUTHOR, scene: store.toJSON(), rec: { events: recorder.events, length: recorder.length }, opts }, null, 2);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = `corde-aeree-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});
$('importBtn').addEventListener('click', () => $<HTMLInputElement>('importFile').click());
$<HTMLInputElement>('importFile').addEventListener('change', async e => {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    store.load(d.scene);
    if (d.rec) recorder.load(d.rec);
    refreshTransport(); scheduleSave(); updateEmpty();
    toast(tr('imported', { n: store.strings.length }));
  } catch (err) { toast(tr('badFile', { e: err instanceof Error ? err.message : String(err) }), true); }
  (e.target as HTMLInputElement).value = '';
});

// ---------------- lingua (SR-011) ----------------
function applyLang(): void {
  const l = getLang();
  document.documentElement.lang = l;
  applyDom();
  $('langBtn').textContent = l === 'it' ? 'EN' : 'IT';
  fillRoots();
  $<HTMLSelectElement>('oLang').value = l;
  $('about').textContent = tr('about', { v: VERSION, a: AUTHOR });
  document.title = `${tr('appName')} · v${VERSION}`;
  if (!starting) trackLbl.textContent = tracker.active ? tr('trackLive') : tr('trackOn');
  refreshTransport();
}
function switchLang(l: Lang): void { setLang(l); opts.lang = l; applyLang(); scheduleSave(); }
$('langBtn').addEventListener('click', () => switchLang(getLang() === 'it' ? 'en' : 'it'));
$<HTMLSelectElement>('oLang').addEventListener('change', e => switchLang((e.target as HTMLSelectElement).value as Lang));

// ---------------- tastiera ----------------
window.addEventListener('keydown', e => {
  if ((e.target as HTMLElement).closest('select, input')) return;
  const tools: Tool[] = ['play', 'draw', 'move', 'erase', 'group'];
  if (e.key >= '1' && e.key <= '5') setTool(tools[Number(e.key) - 1]);
  else if (e.key === 'r' || e.key === 'R') toggleRec();
  else if (e.key === 'a' || e.key === 'A') arrangeAll();
  else if (e.key === ' ') { e.preventDefault(); togglePlay(); }
  else if (e.key === 't' || e.key === 'T') void toggleTracking();
  else if (e.key === 'l' || e.key === 'L') switchLang(getLang() === 'it' ? 'en' : 'it');
  else if (e.key === '?') help.classList.toggle('open');
  else if (e.key === 'Escape') { help.classList.remove('open'); sheet.classList.remove('open'); }
});

// ---------------- avvio ----------------
$('byline').textContent = `${AUTHOR} · v${VERSION}`;
setLang(detectLang(opts.lang, navigator.languages ?? [navigator.language]));
applyLang();
setTool('play');
refreshTransport();
updateEmpty();
try { if (!localStorage.getItem(LS_KEY + '.seen')) { help.classList.add('open'); localStorage.setItem(LS_KEY + '.seen', '1'); } } catch { help.classList.add('open'); }
requestAnimationFrame(frame);

// aggancio per i test end-to-end (solo con ?debug nell'URL)
if (/[?&]debug\b/.test(location.search)) {
  (window as unknown as Record<string, unknown>).__sp = {
    menu, inter, store, MENU_ITEMS, hands, recorder, player, audio, tracker,
    toNorm(p: Vec) {
      const { w, h } = tracker.videoSize;
      const sc = Math.max(W / w, Hh / h), dw = w * sc, dh = h * sc;
      const nx = (p.x - (W - dw) / 2) / dw, ny = (p.y - (Hh - dh) / 2) / dh;
      return { x: opts.mirror && opts.camera === 'user' ? 1 - nx : nx, y: ny };
    },
  };
}
