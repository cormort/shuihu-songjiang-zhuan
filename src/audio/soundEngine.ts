import { renderHall, renderSfx } from './sfxSynth';

/** Sound effects made by sfxSynth, and recorded music from public/assets/music. */
export type BgmName = 'camp' | 'battle' | 'final' | 'ending';

export type SfxName =
  | 'cursor'
  | 'select'
  | 'cancel'
  | 'step'
  | 'slash'
  | 'thrust'
  | 'hit'
  | 'dodge'
  | 'bow'
  | 'crit'
  | 'fire'
  | 'water'
  | 'wind'
  | 'earth'
  | 'thunder'
  | 'cannon'
  | 'heal'
  | 'buff'
  | 'debuff'
  | 'defeat'
  | 'levelup'
  | 'duel_gong'
  | 'victory';

/** Crisp UI taps get minimal hall reverb so menus feel snappy; instruments and combat bloom in the hall. */
const DRY_UI_SFX = new Set<SfxName>(['cursor', 'cancel', 'step']);

/** Melodic guzheng & bronze gong cues stay tightly in tune with the music instead of random detuning. */
const TUNED_SFX = new Set<SfxName>(['select', 'cancel', 'heal', 'buff', 'debuff', 'defeat', 'levelup', 'duel_gong', 'victory']);

/** Minimum gap (ms) before the exact same SFX can stack again, preventing phase-cancelling bursts on AOE hits. */
const MIN_RETRIGGER_MS: Partial<Record<SfxName, number>> = {
  cursor: 35,
  step: 55,
  hit: 40,
  defeat: 90,
  fire: 70,
  water: 70,
  wind: 70,
  earth: 70,
  thunder: 90,
  cannon: 90,
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private uiBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private muted = false;
  private bgmEnabled = true;
  private music: HTMLAudioElement | null = null;
  private bgmMode: BgmName | 'none' = 'none';
  private sounds = new Map<SfxName, AudioBuffer>();
  private lastPlayed = new Map<SfxName, number>();
  private musicPendingPlay = false;
  private userInteracted = false;

  private ensureContext(syncBgm = false): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 12;
      comp.ratio.value = 10;
      comp.attack.value = 0.004;
      comp.release.value = 0.16;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.55;
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.85;
      this.uiBus = this.ctx.createGain();
      this.uiBus.gain.value = 0.85;
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.5;

      // Stereo wooden hall convolver: rich send for combat/instruments, subtle send for UI taps
      const hall = this.ctx.createConvolver();
      hall.buffer = this.toStereoBuffer(this.ctx, renderHall(this.ctx.sampleRate));
      const sfxEcho = this.ctx.createGain();
      sfxEcho.gain.value = 0.24;
      const uiEcho = this.ctx.createGain();
      uiEcho.gain.value = 0.06;

      this.sfxBus.connect(comp);
      this.sfxBus.connect(sfxEcho).connect(hall);
      this.uiBus.connect(comp);
      this.uiBus.connect(uiEcho).connect(hall);
      hall.connect(comp);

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
    this.userInteracted = true;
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
    if (this.muted || document.hidden || !this.userInteracted) return;
    const now = performance.now();
    const minGap = MIN_RETRIGGER_MS[sfx] ?? 45;
    const prev = this.lastPlayed.get(sfx) ?? -Infinity;
    if (now - prev < minGap) return;

    const ctx = this.ensureContext();
    const bus = DRY_UI_SFX.has(sfx) ? this.uiBus : this.sfxBus;
    if (!ctx || !bus) return;

    this.lastPlayed.set(sfx, now);
    let sound = this.sounds.get(sfx);
    if (!sound) {
      sound = this.toMonoBuffer(ctx, renderSfx(sfx, ctx.sampleRate));
      this.sounds.set(sfx, sound);
    }
    const src = ctx.createBufferSource();
    src.buffer = sound;
    // Humanize percussive & elemental strokes slightly while keeping pitched melodies in tune
    src.playbackRate.value = TUNED_SFX.has(sfx) ? 0.996 + Math.random() * 0.008 : 0.96 + Math.random() * 0.08;
    src.connect(bus);
    src.onended = () => src.disconnect();
    src.start();
  }

  private toMonoBuffer(ctx: AudioContext, samples: Float32Array): AudioBuffer {
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.getChannelData(0).set(samples);
    return buffer;
  }

  private toStereoBuffer(ctx: AudioContext, [left, right]: [Float32Array, Float32Array]): AudioBuffer {
    const buffer = ctx.createBuffer(2, left.length, ctx.sampleRate);
    buffer.getChannelData(0).set(left);
    buffer.getChannelData(1).set(right);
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

// Browsers, tablets above all, only let sound begin inside a user gesture.
// Capture phase ensures unlock runs before any button click handler invokes soundEngine.play().
const unlockOnGesture = () => soundEngine.unlock();
document.addEventListener('pointerdown', unlockOnGesture, { capture: true, passive: true });
document.addEventListener('click', unlockOnGesture, { capture: true }); // a finger going down does not count as a gesture yet; the tap does
document.addEventListener('keydown', unlockOnGesture, { capture: true, passive: true });
