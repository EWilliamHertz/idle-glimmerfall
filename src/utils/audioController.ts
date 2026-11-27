import { resolveOstUrlByFile } from './blobAssets';

export type SfxKind = 'hit' | 'crit' | 'glimmer' | 'levelup' | 'zenith' | 'rite' | 'prestige';

class GlimmerFallAudioController {
  private audioCtx: AudioContext | null = null;
  private bgmElement: HTMLAudioElement | null = null;
  private currentTrackFile: string | null = null;
  private muted = false;
  private musicVolume = 0.35;
  private sfxVolume = 0.45;
  private unlocked = false;

  public configure(opts: { muted: boolean; musicVolume: number; sfxVolume: number }): void {
    this.muted = opts.muted;
    this.musicVolume = Math.max(0, Math.min(1, opts.musicVolume));
    this.sfxVolume = Math.max(0, Math.min(1, opts.sfxVolume));

    if (this.bgmElement) {
      this.bgmElement.muted = this.muted;
      this.bgmElement.volume = this.muted ? 0 : this.musicVolume;
      if (!this.muted && this.unlocked && this.bgmElement.paused && this.currentTrackFile) {
        this.bgmElement.play().catch(() => {
          // Autoplay still awaiting user gesture
        });
      }
    }
  }

  public unlockOnUserGesture(): void {
    if (typeof window === 'undefined') return;
    this.unlocked = true;
    if (!this.audioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.audioCtx = new Ctx();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    if (this.bgmElement && !this.muted && this.bgmElement.paused && this.currentTrackFile) {
      this.bgmElement.play().catch(() => {});
    }
  }

  public playOstTrack(trackFileOrId: string): void {
    if (typeof window === 'undefined') return;
    const url = resolveOstUrlByFile(trackFileOrId);
    if (this.currentTrackFile === url && this.bgmElement) {
      if (!this.muted && this.unlocked && this.bgmElement.paused) {
        this.bgmElement.play().catch(() => {});
      }
      return;
    }

    this.currentTrackFile = url;
    if (!this.bgmElement) {
      this.bgmElement = new Audio();
      this.bgmElement.loop = true;
      this.bgmElement.preload = 'metadata';
      this.bgmElement.crossOrigin = 'anonymous';
    }

    this.bgmElement.src = url;
    this.bgmElement.muted = this.muted;
    this.bgmElement.volume = this.muted ? 0 : this.musicVolume;
    if (!this.muted && this.unlocked) {
      this.bgmElement.play().catch(() => {});
    }
  }

  public getCurrentTrackUrl(): string | null {
    return this.currentTrackFile;
  }

  public playSfx(kind: SfxKind): void {
    if (typeof window === 'undefined' || this.muted || this.sfxVolume <= 0.01) return;
    if (!this.audioCtx) {
      if (!this.unlocked) return;
      this.unlockOnUserGesture();
    }
    const ctx = this.audioCtx;
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const gain = this.sfxVolume * 0.22;

    switch (kind) {
      case 'hit': {
        this.tone(ctx, 210, 110, now, 0.07, 'triangle', gain * 0.65);
        break;
      }
      case 'crit': {
        this.tone(ctx, 520, 260, now, 0.11, 'sawtooth', gain * 0.7);
        this.tone(ctx, 780, 1040, now + 0.02, 0.12, 'sine', gain * 0.65);
        break;
      }
      case 'glimmer': {
        this.tone(ctx, 660, 880, now, 0.09, 'sine', gain * 0.8);
        this.tone(ctx, 990, 1320, now + 0.06, 0.14, 'sine', gain * 0.85);
        break;
      }
      case 'levelup': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, idx) => {
          this.tone(ctx, freq, freq * 1.01, now + idx * 0.07, 0.2, 'triangle', gain * 0.9);
        });
        break;
      }
      case 'zenith': {
        const chord = [440, 554.37, 659.25, 880];
        chord.forEach((freq) => {
          this.tone(ctx, freq * 0.98, freq, now, 0.42, 'sine', gain * 0.6);
        });
        break;
      }
      case 'rite': {
        this.tone(ctx, 140, 75, now, 0.35, 'sawtooth', gain * 0.75);
        this.tone(ctx, 420, 630, now + 0.05, 0.3, 'triangle', gain * 0.65);
        break;
      }
      case 'prestige': {
        const ascend = [261.63, 392.0, 523.25, 783.99, 1046.5, 1567.98];
        ascend.forEach((freq, idx) => {
          this.tone(ctx, freq, freq * 1.02, now + idx * 0.08, 0.45, 'sine', gain * 0.8);
        });
        break;
      }
    }
  }

  private tone(
    ctx: AudioContext,
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    type: OscillatorType,
    peakGain: number
  ): void {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(env);
    env.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}

export const audioController = new GlimmerFallAudioController();
