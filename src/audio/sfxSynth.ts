import type { SfxName } from './soundEngine';

/** Sounds built the way instruments make them: plucked strings, struck wood, skin and bronze, moving air. */
type Tape = Float32Array;
type Rng = () => number;

/** Deterministic PRNG so each synthesized sound has stable loudness and timbre across reloads. */
function makeRng(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(name: string): number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const noise = (rng: Rng) => rng() * 2 - 1;

/** A plucked string (Karplus-Strong): a burst of noise circling a loop that softens it a little each time round. */
function pluck(out: Tape, sr: number, rng: Rng, at: number, freq: number, vol: number, ring = 0.996, bright = 0.5) {
  const n = Math.max(2, Math.round(sr / freq) + 1);
  const loop = new Float32Array(n);
  // Calibrate excitation filter to 44.1 kHz so timbre stays consistent at 48/96 kHz
  const alpha = Math.min(0.99, Math.max(0.05, 1 - (1 - bright) ** (44100 / sr)));
  let prev = 0;
  let mean = 0;
  for (let i = 0; i < n; i++) {
    loop[i] = prev += (noise(rng) - prev) * alpha;
    mean += prev;
  }
  mean /= n;
  for (let i = 0; i < n; i++) loop[i] -= mean;

  // The averaging loop has an effective delay of n - 0.5 samples; resample slightly to land on pitch
  const step = ((n - 0.5) * freq) / sr;
  const start = Math.round(at * sr);
  const attackSamples = Math.max(1, Math.round(0.0009 * sr));
  let k = 0;
  let u = 0;
  for (let i = start; i < out.length; i++) {
    const nextIdx = k + 1 === n ? 0 : k + 1;
    const ramp = i - start < attackSamples ? (i - start) / attackSamples : 1;
    out[i] += (loop[k] * (1 - u) + loop[nextIdx] * u) * vol * ramp;
    for (u += step; u >= 1; u--) {
      const nxt = k + 1 === n ? 0 : k + 1;
      loop[k] = (loop[k] + loop[nxt]) * 0.5 * ring;
      k = nxt;
    }
  }
}

/**
 * Something struck: each partial [ratio, loudness, seconds] rings and dies on its own.
 * `drop` bends the pitch like a drum skin (positive drops down; negative chirps up like water bubbles).
 * Uses multiplicative decay (and complex rotation when `drop === 0`) to avoid per-sample exp/sin overhead.
 */
function strike(
  out: Tape,
  sr: number,
  rng: Rng,
  at: number,
  freq: number,
  vol: number,
  partials: readonly (readonly [number, number, number])[],
  drop = 0,
  attack = 0.002,
  phaseSpread = 0,
) {
  const start = Math.round(at * sr);
  if (start >= out.length) return;
  const attackSamples = Math.max(1, Math.round(attack * sr));

  for (const [ratio, loud, secs] of partials) {
    const partialFreq = freq * ratio;
    if (partialFreq >= sr * 0.45) continue; // skip aliased partials above Nyquist
    const end = Math.min(out.length, start + Math.round(secs * 5 * sr));
    const gain = loud * vol;
    const envDecay = Math.exp(-1 / (secs * sr));
    const phase0 = phaseSpread > 0 ? rng() * Math.PI * 2 * phaseSpread : 0;

    if (drop === 0) {
      const w = (2 * Math.PI * partialFreq) / sr;
      const c = Math.cos(w) * envDecay;
      const s = Math.sin(w) * envDecay;
      let re = Math.cos(phase0) * gain;
      let im = Math.sin(phase0) * gain;
      for (let i = start; i < end; i++) {
        const nextRe = re * c - im * s;
        const nextIm = re * s + im * c;
        re = nextRe;
        im = nextIm;
        const k = i - start;
        out[i] += k < attackSamples ? (im * k) / attackSamples : im;
      }
    } else {
      const baseW = (2 * Math.PI * partialFreq) / sr;
      const dropDecay = Math.exp(-28 / sr);
      let phase = phase0;
      let env = gain;
      let dEnv = drop;
      for (let i = start; i < end; i++) {
        phase += baseW * Math.max(0.2, 1 + dEnv);
        const k = i - start;
        const amp = k < attackSamples ? (env * k) / attackSamples : env;
        out[i] += Math.sin(phase) * amp;
        env *= envDecay;
        dEnv *= dropDecay;
      }
    }
  }
}

/** Air: noise through a Chamberlin state-variable band that glides from `f0` to `f1`, peaking at `peak` (0..1). */
function air(
  out: Tape,
  sr: number,
  rng: Rng,
  at: number,
  secs: number,
  f0: number,
  f1: number,
  vol: number,
  peak = 0.3,
  width = 0.9,
) {
  const n = Math.max(1, Math.round(secs * sr));
  const start = Math.round(at * sr);
  if (start >= out.length) return;
  const end = Math.min(n, out.length - start);
  const safePeak = Math.min(0.98, Math.max(0.02, peak));
  const invPeak = 1 / safePeak;
  const invTail = 1 / (1 - safePeak);
  // Chamberlin SVF stability bound: f < sqrt(q^2 + 4) - q
  const maxF = Math.min(0.86, Math.sqrt(width * width + 4) - width - 0.08);
  const maxHz = sr / 7;
  const freqMul8 = (f1 / f0) ** (8 / n);

  let low = 0;
  let band = 0;
  let hz = f0;
  let f = Math.min(maxF, 2 * Math.sin((Math.PI * Math.min(maxHz, hz)) / sr));

  for (let i = 0; i < end; i++) {
    if ((i & 7) === 0 && i > 0) {
      hz *= freqMul8;
      f = Math.min(maxF, 2 * Math.sin((Math.PI * Math.min(maxHz, hz)) / sr));
    }
    const u = i / n;
    const high = noise(rng) - low - width * band;
    band += f * high;
    low += f * band;
    const shape = u < safePeak ? u * invPeak : (1 - u) * invTail;
    out[start + i] += band * vol * shape * shape;
  }
}

const WOOD: ReadonlyArray<readonly [number, number, number]> = [
  [1, 1, 0.022],
  [2.57, 0.5, 0.012],
  [4.3, 0.25, 0.007],
];
const SKIN: ReadonlyArray<readonly [number, number, number]> = [
  [1, 1, 0.16],
  [1.59, 0.55, 0.09],
  [2.14, 0.35, 0.06],
  [2.65, 0.3, 0.05],
  [3.6, 0.25, 0.035], // overtones carry clearly on phone/tablet speakers
];
const STEEL: ReadonlyArray<readonly [number, number, number]> = [
  [1, 0.5, 0.11],
  [1.52, 0.6, 0.09],
  [2.31, 0.5, 0.07],
  [3.17, 0.35, 0.05],
  [4.4, 0.2, 0.03],
];
const BRONZE: ReadonlyArray<readonly [number, number, number]> = [
  [1, 1, 0.75],
  [1.48, 0.7, 0.6],
  [2.09, 0.65, 0.5],
  [2.56, 0.5, 0.38],
  [3.39, 0.4, 0.26],
  [4.51, 0.3, 0.17],
  [5.83, 0.2, 0.1],
];

const drum = (o: Tape, sr: number, rng: Rng, at: number, vol: number, freq = 110) => {
  strike(o, sr, rng, at, freq, vol, SKIN, 0.7, 0.0015);
  air(o, sr, rng, at, 0.05, 900, 300, vol * 0.5, 0.05);
};

/** Guzheng notes, one after another, with a warm mournful decay. */
const zheng = (o: Tape, sr: number, rng: Rng, at: number, gap: number, vol: number, notes: number[], bright = 0.44) =>
  notes.forEach((f, i) => {
    pluck(o, sr, rng, at + i * gap, f, vol, 0.9975, bright);
    pluck(o, sr, rng, at + i * gap, f * 2, vol * 0.18, 0.9945, 0.55);
  });

/** Length in seconds, loudest sample, soft-saturation drive, and how the sound is made. */
const SOUNDS: Record<SfxName, [number, number, number, (o: Tape, sr: number, rng: Rng) => void]> = {
  cursor: [0.11, 0.15, 0, (o, sr, rng) => strike(o, sr, rng, 0, 1050, 0.16, WOOD, 0, 0.001)],
  select: [
    0.7,
    0.3,
    0,
    (o, sr, rng) => {
      strike(o, sr, rng, 0, 720, 0.2, WOOD, 0, 0.0015);
      zheng(o, sr, rng, 0.01, 0, 0.3, [440]);
    },
  ],
  cancel: [
    0.2,
    0.26,
    0,
    (o, sr, rng) => {
      strike(o, sr, rng, 0, 560, 0.22, WOOD, 0, 0.0015);
      strike(o, sr, rng, 0.07, 400, 0.24, WOOD, 0, 0.0015);
    },
  ],
  step: [
    0.12,
    0.12,
    0,
    (o, sr, rng) => {
      air(o, sr, rng, 0, 0.09, 420, 220, 0.3, 0.12);
      strike(o, sr, rng, 0, 95, 0.12, [[1, 1, 0.025]], 0.2, 0.002);
    },
  ],
  /** Crisp blade draw & air slice; impact thud is layered cleanly on hit/crit so misses never clang. */
  slash: [
    0.36,
    0.44,
    1.15,
    (o, sr, rng) => {
      air(o, sr, rng, 0, 0.21, 650, 3400, 0.56, 0.56, 0.45);
      air(o, sr, rng, 0.07, 0.19, 2800, 900, 0.42, 0.24, 0.55);
      strike(o, sr, rng, 0.08, 2240, 0.11, STEEL, 0, 0.006);
    },
  ],
  /** Piercing spear thrust: narrow high-velocity wind cut + cold steel point shimmer. */
  thrust: [
    0.34,
    0.46,
    1.15,
    (o, sr, rng) => {
      air(o, sr, rng, 0, 0.16, 1200, 4600, 0.65, 0.35, 0.34);
      strike(o, sr, rng, 0.05, 2950, 0.14, STEEL, 0, 0.003);
      air(o, sr, rng, 0.09, 0.14, 3400, 1400, 0.32, 0.2, 0.45);
    },
  ],
  /** Solid weapon/arrow impact thud + sharp metallic bite. */
  hit: [
    0.28,
    0.56,
    1.25,
    (o, sr, rng) => {
      strike(
        o,
        sr,
        rng,
        0,
        132,
        0.68,
        [
          [1, 1, 0.055],
          [1.7, 0.45, 0.03],
        ],
        0.75,
        0.001,
      );
      air(o, sr, rng, 0, 0.085, 1250, 320, 0.72, 0.06, 0.8);
      strike(o, sr, rng, 0.004, 1820, 0.17, STEEL, 0, 0.002);
    },
  ],
  /** Nimble sidestep / whistling miss past the target. */
  dodge: [
    0.22,
    0.3,
    0,
    (o, sr, rng) => {
      air(o, sr, rng, 0, 0.18, 1550, 460, 0.65, 0.22, 0.52);
      air(o, sr, rng, 0.02, 0.12, 520, 260, 0.3, 0.15, 0.8);
    },
  ],
  bow: [
    0.55,
    0.5,
    1.1,
    (o, sr, rng) => {
      pluck(o, sr, rng, 0, 146, 0.75, 0.93, 0.55);
      strike(o, sr, rng, 0, 480, 0.13, WOOD, 0, 0.0015);
      air(o, sr, rng, 0.02, 0.3, 2600, 1300, 0.28, 0.2, 0.35);
    },
  ],
  crit: [
    1.1,
    0.76,
    1.3,
    (o, sr, rng) => {
      drum(o, sr, rng, 0, 0.82, 92);
      air(o, sr, rng, 0, 0.14, 3400, 680, 0.48, 0.08, 0.6);
      strike(
        o,
        sr,
        rng,
        0.008,
        1520,
        0.24,
        STEEL.map(([r, l, s]) => [r, l, s * 2.1] as const),
        0,
        0.002,
      );
      strike(o, sr, rng, 0.014, 195, 0.35, [[1, 1, 0.11]], 0.6, 0.001);
    },
  ],
  fire: [
    1.0,
    0.52,
    1.25,
    (o, sr, rng) => {
      air(o, sr, rng, 0, 0.9, 250, 540, 0.78, 0.24, 1.15);
      air(o, sr, rng, 0, 0.46, 950, 480, 0.32, 0.2, 0.9);
      for (let i = 0; i < 16; i++) {
        air(o, sr, rng, 0.05 + rng() * 0.74, 0.013, 2600, 1500, 0.45 * (0.4 + rng() * 0.6), 0.1, 0.8);
      }
    },
  ],
  /** Rushing river torrent + resonant rising splash droplets. */
  water: [
    1.1,
    0.54,
    1.2,
    (o, sr, rng) => {
      air(o, sr, rng, 0, 0.92, 220, 1450, 0.68, 0.28, 0.85);
      air(o, sr, rng, 0.12, 0.78, 1300, 360, 0.64, 0.22, 0.95);
      for (let i = 0; i < 9; i++) {
        const at = 0.08 + i * 0.08 + rng() * 0.04;
        const f = 580 + rng() * 880;
        strike(o, sr, rng, at, f, 0.09 * (0.6 + rng() * 0.5), [[1, 1, 0.024]], -0.35, 0.003);
      }
    },
  ],
  /** Howling twin gusts + razor wind-blade whistle. */
  wind: [
    1.05,
    0.5,
    1.15,
    (o, sr, rng) => {
      air(o, sr, rng, 0, 0.95, 360, 1850, 0.58, 0.38, 0.28);
      air(o, sr, rng, 0.12, 0.82, 1600, 520, 0.52, 0.28, 0.32);
      air(o, sr, rng, 0.06, 0.55, 2400, 3800, 0.24, 0.4, 0.22);
    },
  ],
  /** Falling boulder smashes + low seismic rumble + scattering gravel. */
  earth: [
    1.2,
    0.64,
    1.3,
    (o, sr, rng) => {
      strike(
        o,
        sr,
        rng,
        0,
        64,
        0.78,
        [
          [1, 1, 0.22],
          [1.55, 0.55, 0.14],
          [2.3, 0.35, 0.09],
        ],
        0.85,
        0.003,
      );
      strike(
        o,
        sr,
        rng,
        0.14,
        78,
        0.56,
        [
          [1, 1, 0.16],
          [1.65, 0.45, 0.1],
        ],
        0.75,
        0.003,
      );
      strike(o, sr, rng, 0.28, 96, 0.38, [[1, 1, 0.12]], 0.65, 0.003);
      air(o, sr, rng, 0.02, 0.85, 320, 95, 0.68, 0.12, 1.0);
      for (let i = 0; i < 7; i++) {
        strike(o, sr, rng, 0.09 + i * 0.075 + rng() * 0.03, 420 + rng() * 440, 0.12, WOOD, 0, 0.0015);
      }
    },
  ],
  thunder: [
    1.65,
    0.72,
    1.35,
    (o, sr, rng) => {
      air(o, sr, rng, 0, 0.12, 4200, 900, 0.82, 0.04, 1.15);
      for (let i = 0; i < 7; i++) {
        air(o, sr, rng, 0.05 + i * 0.13 * (0.75 + rng() * 0.5), 0.55, 170, 70, 0.85 * 0.84 ** i, 0.12, 0.9);
      }
      strike(o, sr, rng, 0.025, 50, 0.46, [[1, 1, 0.22]], 0.8, 0.002);
    },
  ],
  /** Black-powder cannon boom: sub-bass shock drop + explosive crack + rolling roar. */
  cannon: [
    1.45,
    0.78,
    1.4,
    (o, sr, rng) => {
      strike(
        o,
        sr,
        rng,
        0,
        56,
        0.92,
        [
          [1, 1, 0.28],
          [1.52, 0.6, 0.18],
          [2.18, 0.38, 0.11],
        ],
        1.15,
        0.002,
      );
      air(o, sr, rng, 0, 0.16, 2200, 260, 0.85, 0.04, 1.05);
      air(o, sr, rng, 0.04, 1.15, 240, 75, 0.78, 0.1, 1.12);
    },
  ],
  heal: [1.8, 0.36, 0, (o, sr, rng) => zheng(o, sr, rng, 0, 0.11, 0.3, [293.66, 349.23, 440, 523.25])],
  buff: [
    1.4,
    0.55,
    1.1,
    (o, sr, rng) => {
      drum(o, sr, rng, 0, 0.42, 112);
      drum(o, sr, rng, 0.14, 0.55, 112);
      zheng(o, sr, rng, 0.14, 0.055, 0.26, [220, 293.66, 349.23, 440]);
    },
  ],
  /** Eerie descending muted plucks + hollow downward whisper for confusion / armor break. */
  debuff: [
    1.05,
    0.44,
    0,
    (o, sr, rng) => {
      air(o, sr, rng, 0, 0.82, 920, 300, 0.46, 0.25, 0.42);
      pluck(o, sr, rng, 0.02, 311.13, 0.34, 0.992, 0.35);
      pluck(o, sr, rng, 0.16, 277.18, 0.32, 0.991, 0.32);
      pluck(o, sr, rng, 0.32, 220.0, 0.36, 0.993, 0.28);
    },
  ],
  defeat: [
    1.4,
    0.6,
    1.1,
    (o, sr, rng) => {
      drum(o, sr, rng, 0, 0.6, 88);
      zheng(o, sr, rng, 0.06, 0.13, 0.3, [220, 164.81, 146.83]);
    },
  ],
  levelup: [
    2.0,
    0.4,
    0,
    (o, sr, rng) => {
      zheng(o, sr, rng, 0, 0.085, 0.27, [220, 261.63, 293.66, 329.63, 392, 440, 523.25]);
      strike(o, sr, rng, 0.54, 880, 0.075, BRONZE, 0, 0.004, 0.35);
    },
  ],
  duel_gong: [
    3.2,
    0.65,
    1.15,
    (o, sr, rng) => {
      strike(o, sr, rng, 0, 138, 0.42, BRONZE, 0.05, 0.012, 0.25);
      strike(o, sr, rng, 0, 141, 0.25, BRONZE, 0, 0.05, 0.4); // a second gong a hair off: the slow beat of beaten bronze
      drum(o, sr, rng, 0, 0.45, 90);
    },
  ],
  victory: [
    3.6,
    0.6,
    1.1,
    (o, sr, rng) => {
      [0, 0.18, 0.36, 0.48, 0.6].forEach((t, i) => drum(o, sr, rng, t, 0.35 + i * 0.05, 108));
      strike(o, sr, rng, 0.78, 174.61, 0.24, BRONZE, 0, 0.008, 0.3);
      zheng(o, sr, rng, 0.78, 0.135, 0.3, [220, 261.63, 293.66, 329.63, 440, 523.25]);
    },
  ],
};

/** One sound as samples; soft-shaped, peak-normalized, and smoothly faded so it never clips or clicks. */
export function renderSfx(name: SfxName, sampleRate: number): Tape {
  const [secs, peak, drive, make] = SOUNDS[name];
  const out = new Float32Array(Math.ceil(secs * sampleRate));
  make(out, sampleRate, makeRng(hashSeed(name)));

  let loudest = 0;
  for (let i = 0; i < out.length; i++) {
    const a = Math.abs(out[i]);
    if (a > loudest) loudest = a;
  }
  if (loudest > 1e-6) {
    if (drive > 0) {
      // Gentle soft-clipping keeps single noise spikes from thinning out the body of percussive hits
      const pre = drive / loudest;
      const norm = peak / Math.tanh(drive);
      for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * pre) * norm;
    } else {
      const scale = peak / loudest;
      for (let i = 0; i < out.length; i++) out[i] *= scale;
    }
  }

  const fade = Math.min(out.length, Math.round(Math.min(0.14, secs * 0.22) * sampleRate));
  for (let i = 0; i < fade; i++) {
    const w = i / fade;
    out[out.length - 1 - i] *= w * w;
  }
  return out;
}

/** Stereo impulse response of a wooden hall (pre-delay + asymmetric early reflections + warm tail). */
export function renderHall(sampleRate: number): [Tape, Tape] {
  const len = Math.round(0.85 * sampleRate);
  const preDelay = Math.round(0.014 * sampleRate);
  // Sample-rate-independent warm low-pass absorption (~3.2 kHz wooden absorption)
  const lp = 1 - Math.exp((-2 * Math.PI * 3200) / sampleRate);
  const decay = Math.exp(-6.2 / sampleRate);

  const buildChannel = (seed: number, taps: readonly (readonly [number, number])[]): Tape => {
    const rng = makeRng(seed);
    const out = new Float32Array(len);
    for (const [ms, amp] of taps) {
      const idx = Math.round((ms / 1000) * sampleRate);
      if (idx < len) out[idx] += amp;
    }
    let soft = 0;
    let env = 1;
    for (let i = preDelay; i < len; i++) {
      soft += (noise(rng) - soft) * lp;
      out[i] += soft * env * 0.55;
      env *= decay;
    }
    return out;
  };

  return [
    buildChannel(0x51a7c3, [
      [11, 0.42],
      [23, -0.28],
      [39, 0.18],
    ]),
    buildChannel(0x9b2e4d, [
      [15, 0.38],
      [29, 0.25],
      [44, -0.17],
    ]),
  ];
}

/** Longer, darker stereo hall impulse response giving background music a distant, sorrowful atmosphere. */
export function renderMelancholicHall(sampleRate: number): [Tape, Tape] {
  const len = Math.round(2.1 * sampleRate);
  const preDelay = Math.round(0.028 * sampleRate);
  const lp = 1 - Math.exp((-2 * Math.PI * 1700) / sampleRate);
  const decay = Math.exp(-2.6 / sampleRate);

  const buildChannel = (seed: number, taps: readonly (readonly [number, number])[]): Tape => {
    const rng = makeRng(seed);
    const out = new Float32Array(len);
    for (const [ms, amp] of taps) {
      const idx = Math.round((ms / 1000) * sampleRate);
      if (idx < len) out[idx] += amp;
    }
    let soft = 0;
    let env = 1;
    for (let i = preDelay; i < len; i++) {
      soft += (noise(rng) - soft) * lp;
      out[i] += soft * env * 0.38;
      env *= decay;
    }
    const fade = Math.min(len, Math.round(0.25 * sampleRate));
    for (let i = 0; i < fade; i++) {
      const w = i / fade;
      out[len - 1 - i] *= w * w;
    }
    return out;
  };

  return [
    buildChannel(0x7c31a5, [
      [28, 0.28],
      [53, -0.22],
      [89, 0.17],
      [134, -0.12],
    ]),
    buildChannel(0x2f89e1, [
      [33, 0.26],
      [64, 0.2],
      [97, -0.16],
      [148, 0.11],
    ]),
  ];
}
