// Tracking mani e viso con MediaPipe Tasks Vision, caricato su richiesta da CDN (SR-TRK)
import type { LM } from './core/gestures';
import { t } from './i18n';
import { selectHands, FreezeDetector } from './core/handselect';

export const MP_VERSION = '0.10.14';
const BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}`;
export const HAND_MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
export const FACE_MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export interface TrackedHand { label: string; lm: LM[] }
export interface TrackFrame { hands: TrackedHand[]; face: LM[] | null }

/* eslint-disable @typescript-eslint/no-explicit-any */
type Landmarker = { detectForVideo(v: HTMLVideoElement, t: number): any; close(): void; setOptions?(o: object): Promise<void> | void };

export class Tracker {
  video: HTMLVideoElement;
  private stream: MediaStream | null = null;
  private hand: Landmarker | null = null;
  private face: Landmarker | null = null;
  private lastVideoTime = -1;
  lastFrameAt = 0;
  private facing: 'user' | 'environment' = 'user';
  private resuming = false;
  private frameNo = 0;
  private lastFace: LM[] | null = null;
  delegate = '';
  useFace = false;
  /** mani cercate da MediaPipe: 4 permette a più persone di alternarsi, poi se ne usano 2 */
  detectHands = 4;
  private freeze = new FreezeDetector();
  private errors = 0;
  private rebuilding = false;
  private mkHand: ((delegate: string) => Promise<Landmarker>) | null = null;
  /** notifiche diagnostiche per l'interfaccia (azzeramento, ricostruzione) */
  onEvent: (e: 'reset' | 'rebuild' | 'rebuild-failed') => void = () => {};
  resets = 0;
  rebuilds = 0;

  constructor(video: HTMLVideoElement) { this.video = video; }

  get active(): boolean { return !!this.stream && !!this.hand; }

  /** SR-TRK-1: richiede HTTPS (contesto sicuro) e permesso camera; errori leggibili */
  async start(facing: 'user' | 'environment', onStatus: (s: string) => void): Promise<void> {
    this.facing = facing;
    this.lastFrameAt = performance.now();
    if (!window.isSecureContext) throw new Error(t('errHttps'));
    if (!navigator.mediaDevices?.getUserMedia) throw new Error(t('errNoMedia'));
    onStatus(t('stCamera'));
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
      audio: false,
    });
    this.video.srcObject = this.stream;
    this.video.muted = true;
    this.video.playsInline = true;
    await this.video.play();
    if (!this.hand) {
      onStatus(t('stModels'));
      const url = `${BASE}/vision_bundle.mjs`;
      const mp: any = await import(/* @vite-ignore */ url);
      const fileset = await mp.FilesetResolver.forVisionTasks(`${BASE}/wasm`);
      const mk = async (cls: any, model: string, extra: object) => {
        for (const delegate of ['GPU', 'CPU']) {
          try {
            const r = await cls.createFromOptions(fileset, { baseOptions: { modelAssetPath: model, delegate }, runningMode: 'VIDEO', ...extra });
            this.delegate = delegate;
            return r;
          } catch (e) { if (delegate === 'CPU') throw e; }
        }
      };
      const handOpts = () => ({ numHands: this.detectHands, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
      this.hand = await mk(mp.HandLandmarker, HAND_MODEL, handOpts());
      this.mkHand = async (delegate: string) => {
        const r = await mp.HandLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: HAND_MODEL, delegate }, runningMode: 'VIDEO', ...handOpts() });
        this.delegate = delegate;
        return r;
      };
      this.mk = (model: string) => mk(mp.FaceLandmarker, model, { numFaces: 1 });
    }
    if (this.useFace) await this.ensureFace(onStatus);
  }

  private mk: ((model: string) => Promise<Landmarker>) | null = null;
  private faceLoading = false;

  /** SR-TRK-3: il modello del viso si scarica solo quando serve (viso disattivato di default) */
  async ensureFace(onStatus: (s: string) => void = () => {}): Promise<void> {
    if (this.face || this.faceLoading || !this.mk) return;
    this.faceLoading = true;
    onStatus(t('stFace'));
    try { this.face = await this.mk(FACE_MODEL); } catch { this.face = null; } finally { this.faceLoading = false; }
  }

  /**
   * SR-TRK-4: dopo il background (telefono bloccato, scheda nascosta) il video può restare in pausa o la camera
   * può essere stata chiusa dal sistema: riavvia la riproduzione o riapre la camera, senza ricaricare i modelli.
   */
  async resume(): Promise<boolean> {
    if (!this.stream || this.resuming) return false;
    this.resuming = true;
    try {
      const ended = this.stream.getVideoTracks().some(t => t.readyState === 'ended' || !t.enabled);
      if (ended) {
        this.stream.getTracks().forEach(t => t.stop());
        this.stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: this.facing, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, audio: false,
        });
        this.video.srcObject = this.stream;
      }
      if (this.video.paused) await this.video.play();
      this.lastFrameAt = performance.now();
      return true;
    } catch { return false; } finally { this.resuming = false; }
  }

  /** camera chiusa dal sistema o video fermo */
  get stalled(): boolean {
    if (!this.stream) return false;
    return this.video.paused || this.stream.getVideoTracks().some(t => t.readyState === 'ended');
  }

  /** riapplicare le opzioni ricostruisce il grafo MediaPipe e ne azzera lo stato di tracking */
  async resetTracking(): Promise<void> {
    this.resets++;
    this.freeze.reset();
    try { await this.hand?.setOptions?.({ numHands: this.detectHands }); this.onEvent('reset'); } catch { void this.rebuild(this.delegate || 'GPU'); }
  }

  async rebuild(delegate: string): Promise<void> {
    if (this.rebuilding || !this.mkHand) return;
    this.rebuilding = true;
    this.rebuilds++;
    try {
      const old = this.hand;
      this.hand = await this.mkHand(delegate);
      try { old?.close(); } catch { /* già chiuso */ }
      this.errors = 0; this.freeze.reset();
      this.onEvent('rebuild');
    } catch { this.onEvent('rebuild-failed'); } finally { this.rebuilding = false; }
  }

  stop(): void {
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.lastFace = null;
  }

  /** SR-TRK-2: un'inferenza per nuovo frame video; il viso ogni 2 frame per alleggerire i telefoni */
  detect(nowMs: number): TrackFrame | null {
    if (!this.hand || !this.stream || this.video.readyState < 2) return null;
    if (this.video.currentTime === this.lastVideoTime) return null;
    this.lastVideoTime = this.video.currentTime;
    this.lastFrameAt = nowMs;
    this.frameNo++;
    if (this.rebuilding) return null;
    let hr: any;
    try {
      hr = this.hand.detectForVideo(this.video, nowMs);
      this.errors = 0;
    } catch (err) {
      // SR-TRK-7: errori ripetuti (es. contesto GPU perso) → si ricrea il riconoscitore su CPU invece di restare muti
      console.warn('detectForVideo', err);
      if (++this.errors >= 5) void this.rebuild('CPU');
      return null;
    }
    const raw: TrackedHand[] = (hr.landmarks ?? []).map((lm: LM[], i: number) => ({
      label: hr.handedness?.[i]?.[0]?.categoryName ?? hr.handednesses?.[i]?.[0]?.categoryName ?? `H${i}`,
      lm,
    }));
    // SR-TRK-6: mano fantasma congelata → azzera il tracking interno di MediaPipe
    if (this.freeze.update(raw.map(h => h.lm))) void this.resetTracking();
    const hands = selectHands(raw, 2);
    if (this.face && this.useFace && this.frameNo % 2 === 0) {
      try {
        const fr = this.face.detectForVideo(this.video, nowMs);
        this.lastFace = fr.faceLandmarks?.[0] ?? null;
      } catch { this.lastFace = null; }
    }
    if (!this.useFace) this.lastFace = null;
    return { hands, face: this.lastFace };
  }

  get videoSize(): { w: number; h: number } { return { w: this.video.videoWidth || 1280, h: this.video.videoHeight || 720 }; }
}
