/** Synthesised sound effects, and recorded music from public/assets/music. */
export type BgmName = 'camp' | 'battle' | 'final' | 'ending';

export type SfxName =
  | 'cursor'
  | 'select'
  | 'cancel'
  | 'step'
  | 'slash'
  | 'bow'
  | 'crit'
  | 'fire'
  | 'thunder'
  | 'heal'
  | 'buff'
  | 'defeat'
  | 'levelup'
  | 'duel_gong'
  | 'victory';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private muted = false;
  private bgmEnabled = true;
  private music: HTMLAudioElement | null = null;
  private bgmMode: BgmName | 'none' = 'none';
  private noiseBuffer: AudioBuffer | null = null;
  private musicPendingPlay = false;

  private ensureContext(syncBgm = false): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.ratio.value = 10;
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.55;
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.85;
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.5;

      this.sfxBus.connect(comp);
      this.musicBus.connect(comp);
      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.music = new Audio();
      this.music.loop = true;
      this.music.addEventListener('error', () => {
        if (this.music) delete this.music.dataset.piece;
      });
      this.ctx.createMediaElementSource(this.music).connect(this.musicBus);
      // Quiet while the player is in another app or tab, and resume AudioContext on return
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && this.ctx && this.ctx.state !== 'running' && !this.muted) {
          this.ctx.resume().then(() => this.syncMusic()).catch(() => {});
        } else {
          this.syncMusic();
        }
      });
    }
    // A tablet reports 'interrupted' after the app was in the background
    if (this.ctx.state !== 'running') {
      this.ctx.resume().then(() => {
        if (this.musicPendingPlay) this.syncMusic();
      }).catch(() => {});
    }
    if (syncBgm || this.musicPendingPlay) this.syncMusic();
    return this.ctx;
  }

  unlock() {
    if (this.muted) return;
    if (this.ctx && this.ctx.state === 'running' && !this.musicPendingPlay) return;
    this.ensureContext(true);
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.ctx.currentTime, 0.02);
    }
    if (!this.muted && this.bgmMode !== 'none') {
      this.ensureContext(true);
    } else {
      this.syncMusic();
    }
    return this.muted;
  }

  toggleBgm(): boolean {
    this.bgmEnabled = !this.bgmEnabled;
    if (this.bgmEnabled && this.bgmMode !== 'none') {
      this.ensureContext(true);
    } else {
      this.syncMusic();
    }
    return this.bgmEnabled;
  }

  isBgmEnabled(): boolean {
    return this.bgmEnabled;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const bufSize = ctx.sampleRate; // 1 second reusable white noise buffer
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    vol = 0.25,
    endFreq?: number,
    delay = 0,
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, vol = 0.25, highpass = 400, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime + delay;
    const buffer = this.getNoiseBuffer(ctx);
    const maxOffset = Math.max(0, buffer.duration - duration);
    const offset = Math.random() * maxOffset;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = highpass;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    src.start(now, offset, duration + 0.02);
  }

  play(sfx: SfxName) {
    if (this.muted) return;
    switch (sfx) {
      case 'cursor':
        this.playTone(640, 0.04, 'triangle', 0.12, 720);
        break;
      case 'select':
        this.playTone(587.33, 0.06, 'square', 0.16);
        this.playTone(880, 0.09, 'square', 0.16, undefined, 0.05);
        break;
      case 'cancel':
        this.playTone(420, 0.08, 'triangle', 0.16, 260);
        break;
      case 'step':
        this.playNoise(0.045, 0.12, 600);
        break;
      case 'slash':
        this.playNoise(0.11, 0.34, 1400);
        this.playTone(300, 0.11, 'sawtooth', 0.24, 95);
        break;
      case 'bow':
        this.playTone(860, 0.14, 'triangle', 0.24, 240);
        this.playNoise(0.06, 0.18, 2200, 0.05);
        break;
      case 'crit':
        this.playTone(220, 0.18, 'sawtooth', 0.35, 80);
        this.playTone(880, 0.2, 'square', 0.26, 440, 0.04);
        this.playNoise(0.22, 0.4, 900);
        break;
      case 'fire':
        this.playNoise(0.38, 0.38, 500);
        this.playTone(180, 0.35, 'sawtooth', 0.2, 65);
        break;
      case 'thunder':
        this.playNoise(0.45, 0.45, 1100);
        this.playTone(620, 0.32, 'sawtooth', 0.28, 70);
        break;
      case 'heal':
        this.playTone(523.25, 0.12, 'triangle', 0.22);
        this.playTone(659.25, 0.12, 'triangle', 0.22, undefined, 0.09);
        this.playTone(783.99, 0.22, 'triangle', 0.24, undefined, 0.18);
        break;
      case 'buff':
        this.playTone(440, 0.09, 'square', 0.18);
        this.playTone(587.33, 0.09, 'square', 0.18, undefined, 0.07);
        this.playTone(880, 0.18, 'square', 0.2, undefined, 0.14);
        break;
      case 'defeat':
        this.playTone(330, 0.14, 'sawtooth', 0.24, 220);
        this.playTone(220, 0.28, 'sawtooth', 0.24, 98, 0.12);
        break;
      case 'levelup':
        [523.25, 587.33, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          this.playTone(f, 0.14, 'square', 0.2, undefined, idx * 0.08);
        });
        break;
      case 'duel_gong':
        this.playTone(164.81, 0.7, 'sawtooth', 0.34, 155);
        this.playTone(246.94, 0.65, 'triangle', 0.26, 232);
        this.playNoise(0.35, 0.28, 750);
        break;
      case 'victory':
        [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, idx) => {
          this.playTone(f, idx === 5 ? 0.45 : 0.15, 'square', 0.22, undefined, idx * 0.12);
        });
        break;
    }
  }

  startBgm(mode: BgmName | 'none') {
    const wasNone = this.bgmMode === 'none';
    this.bgmMode = mode;
    if (mode === 'none') {
      this.musicPendingPlay = false;
      this.syncMusic();
      if (this.music) this.music.currentTime = 0;
    } else {
      if (wasNone && this.music && this.music.dataset.piece === mode) {
        this.music.currentTime = 0;
      }
      this.ensureContext(true);
    }
  }

  /** Plays the chosen piece, or stays silent; safe to call at any time. */
  private syncMusic() {
    const music = this.music;
    if (!music) return;
    if (this.bgmMode === 'none' || !this.bgmEnabled || this.muted || document.hidden) {
      this.musicPendingPlay = false;
      music.pause();
      return;
    }
    if (music.dataset.piece !== this.bgmMode) {
      music.dataset.piece = this.bgmMode;
      music.src = `./assets/music/${this.bgmMode}.m4a`;
      music.currentTime = 0;
    }
    if (music.paused) {
      this.musicPendingPlay = true;
      music
        .play()
        .then(() => {
          this.musicPendingPlay = false;
        })
        .catch(() => {
          // Refused before first user gesture; unlock() will retry on next gesture.
        });
    }
  }
}

export const soundEngine = new SoundEngine();

// Browsers, tablets above all, only let sound begin inside a user gesture
const unlockOnGesture = () => soundEngine.unlock();
document.addEventListener('pointerdown', unlockOnGesture, { passive: true });
document.addEventListener('click', unlockOnGesture); // a finger going down does not count as a gesture yet; the tap does
document.addEventListener('keydown', unlockOnGesture, { passive: true });
