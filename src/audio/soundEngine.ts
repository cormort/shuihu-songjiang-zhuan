import { renderHall, renderMelancholicHall, renderSfx } from './sfxSynth';

/** Sound effects made by sfxSynth, and recorded music from public/assets/music. */
export type BgmName = 'camp' | 'battle' | 'final' | 'ending';

/** Per-track melancholic tone shaping: tape-style pitch/tempo drop, darker EQ, and distant hall reverb. */
const BGM_TONE: Record<BgmName, { rate: number; lowpassHz: number; highShelfDb: number; reverbSend: number; gain: number }> = {
  camp: { rate: 0.89, lowpassHz: 4200, highShelfDb: -6.5, reverbSend: 0.34, gain: 0.48 },
  battle: { rate: 0.92, lowpassHz: 5000, highShelfDb: -4.5, reverbSend: 0.26, gain: 0.5 },
  final: { rate: 0.895, lowpassHz: 4600, highShelfDb: -5.5, reverbSend: 0.32, gain: 0.5 },
  ending: { rate: 0.93, lowpassHz: 4000, highShelfDb: -5.5, reverbSend: 0.38, gain: 0.5 },
};

type PitchAudioElement = HTMLAudioElement & {
  preservesPitch?: boolean;
  webkitPreservesPitch?: boolean;
  mozPreservesPitch?: boolean;
};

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
  private musicShelf: BiquadFilterNode | null = null;
  private musicLowpass: BiquadFilterNode | null = null;
  private musicReverbSend: GainNode | null = null;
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
      this.musicBus.gain.value = 0.48;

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

      // Melancholic BGM tone-shaping chain: warm low-mid body, darkened highs, long distant hall reverb
      const musicWarm = this.ctx.createBiquadFilter();
      musicWarm.type = 'peaking';
      musicWarm.frequency.value = 260;
      musicWarm.Q.value = 0.85;
      musicWarm.gain.value = 2.2;

      this.musicShelf = this.ctx.createBiquadFilter();
      this.musicShelf.type = 'highshelf';
      this.musicShelf.frequency.value = 2200;
      this.musicShelf.gain.value = -5.5;

      this.musicLowpass = this.ctx.createBiquadFilter();
      this.musicLowpass.type = 'lowpass';
      this.musicLowpass.frequency.value = 4400;
      this.musicLowpass.Q.value = 0.65;

      const musicHall = this.ctx.createConvolver();
      musicHall.buffer = this.toStereoBuffer(this.ctx, renderMelancholicHall(this.ctx.sampleRate));
      this.musicReverbSend = this.ctx.createGain();
      this.musicReverbSend.gain.value = 0.34;

      musicWarm.connect(this.musicShelf);
      this.musicShelf.connect(this.musicLowpass);
      this.musicLowpass.connect(this.musicBus);
      this.musicBus.connect(comp);
      this.musicBus.connect(this.musicReverbSend);
      this.musicReverbSend.connect(musicHall);
      musicHall.connect(comp);

      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.music = new Audio();
      this.music.loop = true;
      this.music.addEventListener('error', () => {
        if (this.music) delete this.music.dataset.piece;
      });
      this.music.addEventListener('loadedmetadata', () => {
        if (this.bgmMode !== 'none') this.applyMusicTone(this.bgmMode);
      });
      this.ctx.createMediaElementSource(this.music).connect(musicWarm);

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

  private applyMusicTone(mode: BgmName, fadeIn = false) {
    const music = this.music;
    const ctx = this.ctx;
    if (!music || !ctx) return;
    const profile = BGM_TONE[mode];
    const pitchMedia = music as PitchAudioElement;
    pitchMedia.preservesPitch = false;
    pitchMedia.webkitPreservesPitch = false;
    pitchMedia.mozPreservesPitch = false;
    if (music.playbackRate !== profile.rate) {
      music.playbackRate = profile.rate;
    }

    const t = ctx.currentTime;
    this.musicLowpass?.frequency.setTargetAtTime(profile.lowpassHz, t, 0.12);
    this.musicShelf?.gain.setTargetAtTime(profile.highShelfDb, t, 0.12);
    this.musicReverbSend?.gain.setTargetAtTime(profile.reverbSend, t, 0.12);
    if (this.musicBus) {
      if (fadeIn) {
        this.musicBus.gain.cancelScheduledValues(t);
        this.musicBus.gain.setValueAtTime(0.001, t);
        this.musicBus.gain.linearRampToValueAtTime(profile.gain, t + 0.55);
      } else {
        this.musicBus.gain.setTargetAtTime(profile.gain, t, 0.08);
      }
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
    const pieceChanged = music.dataset.piece !== this.bgmMode;
    if (pieceChanged) {
      music.dataset.piece = this.bgmMode;
      music.src = `./assets/music/${this.bgmMode}.m4a`;
      music.currentTime = 0;
    }
    this.applyMusicTone(this.bgmMode, pieceChanged);
    if (music.paused) {
      this.musicPendingPlay = true;
      music
        .play()
        .then(() => {
          this.musicPendingPlay = false;
          if (this.bgmMode !== 'none') this.applyMusicTone(this.bgmMode);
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
