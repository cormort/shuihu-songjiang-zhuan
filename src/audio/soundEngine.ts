import { renderHall, renderSfx } from './sfxSynth';

/** Sound effects made by sfxSynth, and recorded music from public/assets/music. */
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
  private sounds = new Map<SfxName, AudioBuffer>();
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
      const hall = this.ctx.createConvolver();
      hall.buffer = this.toBuffer(this.ctx, renderHall(this.ctx.sampleRate));
      const echo = this.ctx.createGain();
      echo.gain.value = 0.22;
      this.sfxBus.connect(hall).connect(echo).connect(comp);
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

  play(sfx: SfxName) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    let sound = this.sounds.get(sfx);
    if (!sound) {
      sound = this.toBuffer(ctx, renderSfx(sfx, ctx.sampleRate));
      this.sounds.set(sfx, sound);
    }
    const src = ctx.createBufferSource();
    src.buffer = sound;
    src.playbackRate.value = 0.97 + Math.random() * 0.06; // no two strokes quite alike
    src.connect(this.sfxBus);
    src.start();
  }

  private toBuffer(ctx: AudioContext, samples: Float32Array): AudioBuffer {
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.getChannelData(0).set(samples);
    return buffer;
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
