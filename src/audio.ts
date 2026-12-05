// Motore audio Web Audio (SR-AUD): buffer Karplus-Strong in cache, panning, riverbero, espressione dal viso
import { karplusStrong } from './core/synth';

export class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private expr!: GainNode;
  private dry!: GainNode;
  private wet!: GainNode;
  private vibLfo!: OscillatorNode;
  private vibDepth!: GainNode;
  private cache = new Map<string, AudioBuffer>();
  sustain = 2.2;
  volume = 0.8;
  reverb = 0.25;

  /** SR-AUD-1: l'AudioContext nasce solo dopo un gesto dell'utente (policy autoplay) */
  ensure(): AudioContext {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return this.ctx; }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx({ latencyHint: 'interactive' });
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    this.master = ctx.createGain(); this.master.gain.value = this.volume;
    this.expr = ctx.createGain(); this.expr.gain.value = 1;
    this.dry = ctx.createGain(); this.wet = ctx.createGain();
    const conv = ctx.createConvolver();
    conv.buffer = this.impulse(ctx, 2.2);
    this.expr.connect(this.dry).connect(this.master);
    this.expr.connect(conv).connect(this.wet).connect(this.master);
    this.master.connect(comp).connect(ctx.destination);
    this.setReverb(this.reverb);
    this.vibLfo = ctx.createOscillator(); this.vibLfo.frequency.value = 5.5;
    this.vibDepth = ctx.createGain(); this.vibDepth.gain.value = 0;
    this.vibLfo.connect(this.vibDepth); this.vibLfo.start();
    return ctx;
  }

  private impulse(ctx: AudioContext, sec: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    return b;
  }

  private cacheSamples = 0;
  /** SR-AUD-2: cache dei buffer limitata in memoria (~24 MB di campioni), chiavi quantizzate */
  static MAX_CACHE_SAMPLES = 6_000_000;
  static MAX_VOICES = 40;
  private voices: { src: AudioBufferSourceNode; g: GainNode; t: number }[] = [];

  private buffer(freq: number, vel: number, pos: number): AudioBuffer {
    const ctx = this.ctx!;
    const vq = Math.round(vel * 3), pq = Math.round(pos * 4);
    const key = `${freq.toFixed(1)}|${vq}|${pq}|${this.sustain.toFixed(1)}`;
    let b = this.cache.get(key);
    if (b) { this.cache.delete(key); this.cache.set(key, b); return b; } // LRU
    const data = karplusStrong(freq, ctx.sampleRate, { pluckPos: pq / 4, brightness: vq / 3, sustain: this.sustain });
    b = ctx.createBuffer(1, data.length, ctx.sampleRate);
    b.getChannelData(0).set(data);
    this.cache.set(key, b); this.cacheSamples += data.length;
    while (this.cacheSamples > AudioEngine.MAX_CACHE_SAMPLES && this.cache.size > 1) {
      const k = this.cache.keys().next().value as string;
      this.cacheSamples -= this.cache.get(k)!.length;
      this.cache.delete(k);
    }
    return b;
  }

  get activeVoices(): number { return this.voices.length; }

  pluck(freq: number, vel: number, pan: number, pos: number): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.buffer(freq, vel, pos);
    this.vibDepth.connect(src.detune);
    const g = ctx.createGain(); g.gain.value = 0.25 + 0.75 * vel;
    const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
    src.connect(g).connect(p).connect(this.expr);
    // SR-AUD-3: limite di voci: la più vecchia sfuma in 30 ms e lascia il posto
    if (this.voices.length >= AudioEngine.MAX_VOICES) {
      const old = this.voices.shift()!;
      try { old.g.gain.setTargetAtTime(0, ctx.currentTime, 0.01); old.src.stop(ctx.currentTime + 0.05); } catch { /* già fermata */ }
    }
    const voice = { src, g, t: ctx.currentTime };
    this.voices.push(voice);
    src.start();
    src.onended = () => {
      const i = this.voices.indexOf(voice); if (i >= 0) this.voices.splice(i, 1);
      try { this.vibDepth.disconnect(src.detune); } catch { /* già scollegato */ }
      g.disconnect(); p.disconnect();
    };
  }

  setVolume(v: number): void { this.volume = v; if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03); }
  setReverb(r: number): void {
    this.reverb = r;
    if (!this.ctx) return;
    this.wet.gain.setTargetAtTime(r * 0.9, this.ctx.currentTime, 0.05);
    this.dry.gain.setTargetAtTime(1 - r * 0.45, this.ctx.currentTime, 0.05);
  }
  setSustain(s: number): void { this.sustain = s; this.cache.clear(); this.cacheSamples = 0; }

  /** SR-FACE: espressione dal viso → guadagno e profondità vibrato (cent) */
  setExpression(gain: number, vibratoCents: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.expr.gain.setTargetAtTime(gain, t, 0.06);
    this.vibDepth.gain.setTargetAtTime(vibratoCents, t, 0.08);
  }
}
