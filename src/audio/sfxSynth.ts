import type { SfxName } from './soundEngine';

/** Sounds built the way instruments make them: plucked strings, struck wood, skin and bronze, moving air. */
type Tape = Float32Array;

const noise = () => Math.random() * 2 - 1;

/** A plucked string (Karplus-Strong): a burst of noise circling a loop that softens it a little each time round. */
function pluck(out: Tape, sr: number, at: number, freq: number, vol: number, ring = 0.996, bright = 0.5) {
  const n = Math.round(sr / freq) + 1;
  const loop = new Float32Array(n);
  let prev = 0;
  let mean = 0;
  for (let i = 0; i < n; i++) {
    loop[i] = prev += (noise() - prev) * bright;
    mean += prev / n;
  }
  for (let i = 0; i < n; i++) loop[i] -= mean;
  // The loop repeats every n - 0.5 samples; read it slightly faster or slower to land on the note
  const step = ((n - 0.5) * freq) / sr;
  const start = Math.round(at * sr);
  let k = 0;
  let u = 0;
  for (let i = start; i < out.length; i++) {
    const next = loop[(k + 1) % n];
    out[i] += (loop[k] * (1 - u) + next * u) * vol * Math.min(1, (i - start) / 40);
    for (u += step; u >= 1; u--) {
      loop[k] = (loop[k] + loop[(k + 1) % n]) * 0.5 * ring;
      k = (k + 1) % n;
    }
  }
}

/** Something struck: each partial [ratio, loudness, seconds] rings and dies on its own. `drop` bends the pitch down like a drum skin. */
function strike(out: Tape, sr: number, at: number, freq: number, vol: number, partials: number[][], drop = 0, attack = 0.002) {
  const start = Math.round(at * sr);
  for (const [ratio, loud, secs] of partials) {
    let phase = Math.random() * Math.PI * 2;
    const end = Math.min(out.length, start + Math.round(secs * 5 * sr));
    for (let i = start; i < end; i++) {
      const t = (i - start) / sr;
      phase += (2 * Math.PI * freq * ratio * (1 + drop * Math.exp(-t * 28))) / sr;
      out[i] += Math.sin(phase) * loud * vol * Math.exp(-t / secs) * Math.min(1, t / attack);
    }
  }
}

/** Air: noise through a band that glides from `f0` to `f1`, swelling to its loudest at `peak` (0..1 of its length). */
function air(out: Tape, sr: number, at: number, secs: number, f0: number, f1: number, vol: number, peak = 0.3, width = 0.9) {
  let low = 0;
  let band = 0;
  const n = Math.round(secs * sr);
  const start = Math.round(at * sr);
  for (let i = 0; i < n && start + i < out.length; i++) {
    const u = i / n;
    const f = 2 * Math.sin((Math.PI * Math.min(sr / 7, f0 * (f1 / f0) ** u)) / sr);
    const high = noise() - low - width * band;
    band += f * high;
    low += f * band;
    out[start + i] += band * vol * (u < peak ? (u / peak) ** 2 : ((1 - u) / (1 - peak)) ** 2);
  }
}

const WOOD = [[1, 1, 0.022], [2.57, 0.5, 0.012], [4.3, 0.25, 0.007]];
const SKIN = [[1, 1, 0.16], [1.59, 0.55, 0.09], [2.14, 0.35, 0.06], [2.65, 0.3, 0.05], [3.6, 0.25, 0.035]]; // the overtones are all a phone's speaker can carry
const STEEL = [[1, 0.5, 0.11], [1.52, 0.6, 0.09], [2.31, 0.5, 0.07], [3.17, 0.35, 0.05], [4.4, 0.2, 0.03]];
const BRONZE = [[1, 1, 0.75], [1.48, 0.7, 0.6], [2.09, 0.65, 0.5], [2.56, 0.5, 0.38], [3.39, 0.4, 0.26], [4.51, 0.3, 0.17], [5.83, 0.2, 0.1]];

const drum = (o: Tape, sr: number, at: number, vol: number, freq = 110) => {
  strike(o, sr, at, freq, vol, SKIN, 0.7);
  air(o, sr, at, 0.05, 900, 300, vol * 0.5, 0.05);
};
/** Guzheng notes, one after another. */
const zheng = (o: Tape, sr: number, at: number, gap: number, vol: number, notes: number[]) =>
  notes.forEach((f, i) => {
    pluck(o, sr, at + i * gap, f, vol, 0.997, 0.6);
    pluck(o, sr, at + i * gap, f * 2, vol * 0.25, 0.994, 0.8);
  });

/** Length in seconds, loudest sample, and how the sound is made. */
const SOUNDS: Record<SfxName, [number, number, (o: Tape, sr: number) => void]> = {
  cursor: [0.12, 0.15, (o, sr) => strike(o, sr, 0, 1050, 0.16, WOOD)],
  select: [0.7, 0.3, (o, sr) => {
    strike(o, sr, 0, 720, 0.2, WOOD);
    zheng(o, sr, 0.01, 0, 0.3, [587.33]);
  }],
  cancel: [0.2, 0.28, (o, sr) => {
    strike(o, sr, 0, 560, 0.22, WOOD);
    strike(o, sr, 0.07, 400, 0.24, WOOD);
  }],
  step: [0.12, 0.12, (o, sr) => {
    air(o, sr, 0, 0.09, 420, 220, 0.3, 0.12);
    strike(o, sr, 0, 95, 0.12, [[1, 1, 0.025]]);
  }],
  slash: [0.75, 0.5, (o, sr) => {
    air(o, sr, 0, 0.2, 700, 3200, 0.42, 0.6, 0.5);
    strike(o, sr, 0.13, 1870, 0.13, STEEL);
    air(o, sr, 0.14, 0.1, 700, 260, 0.6, 0.06);
    strike(o, sr, 0.14, 120, 0.35, [[1, 1, 0.05]], 0.6);
  }],
  bow: [0.6, 0.5, (o, sr) => {
    pluck(o, sr, 0, 146, 0.75, 0.93, 0.55);
    strike(o, sr, 0, 480, 0.12, WOOD);
    air(o, sr, 0.02, 0.32, 2600, 1300, 0.26, 0.2, 0.35);
  }],
  crit: [1.2, 0.75, (o, sr) => {
    drum(o, sr, 0, 0.75, 95);
    air(o, sr, 0, 0.14, 3000, 800, 0.4, 0.1);
    strike(o, sr, 0.01, 1480, 0.2, STEEL.map(([r, l, s]) => [r, l, s * 2]));
  }],
  fire: [1, 0.5, (o, sr) => {
    air(o, sr, 0, 0.9, 260, 520, 0.75, 0.25, 1.2);
    air(o, sr, 0, 0.45, 900, 500, 0.3, 0.2);
    for (let i = 0; i < 16; i++) air(o, sr, 0.06 + Math.random() * 0.75, 0.012, 2600, 1500, 0.5 * Math.random(), 0.1);
  }],
  thunder: [1.7, 0.7, (o, sr) => {
    air(o, sr, 0, 0.12, 4200, 900, 0.8, 0.04, 1.2);
    for (let i = 0; i < 7; i++) air(o, sr, 0.05 + i * 0.13 * (0.7 + Math.random() * 0.6), 0.55, 170, 70, 0.85 * 0.84 ** i, 0.12);
    strike(o, sr, 0.03, 48, 0.4, [[1, 1, 0.22]], 0.8);
  }],
  heal: [1.8, 0.36, (o, sr) => zheng(o, sr, 0, 0.1, 0.3, [392, 493.88, 587.33, 783.99])],
  buff: [1.4, 0.55, (o, sr) => {
    drum(o, sr, 0, 0.42, 120);
    drum(o, sr, 0.14, 0.55, 120);
    zheng(o, sr, 0.14, 0.05, 0.26, [293.66, 440, 587.33]);
  }],
  defeat: [1.4, 0.6, (o, sr) => {
    drum(o, sr, 0, 0.6, 88);
    zheng(o, sr, 0.06, 0.13, 0.3, [220, 164.81, 146.83]);
  }],
  levelup: [2, 0.4, (o, sr) => {
    zheng(o, sr, 0, 0.075, 0.27, [293.66, 329.63, 392, 440, 493.88, 587.33, 783.99]);
    strike(o, sr, 0.5, 1175, 0.07, BRONZE);
  }],
  duel_gong: [3.2, 0.65, (o, sr) => {
    strike(o, sr, 0, 138, 0.42, BRONZE, 0.05, 0.012);
    strike(o, sr, 0, 141, 0.25, BRONZE, 0, 0.05); // a second gong a hair off: the slow beat of beaten bronze
    drum(o, sr, 0, 0.45, 90);
  }],
  victory: [3.4, 0.6, (o, sr) => {
    [0, 0.16, 0.32, 0.42, 0.52].forEach((t, i) => drum(o, sr, t, 0.35 + i * 0.05, 115));
    strike(o, sr, 0.7, 220, 0.24, BRONZE, 0, 0.008);
    zheng(o, sr, 0.7, 0.11, 0.3, [293.66, 392, 440, 587.33, 783.99, 880]);
  }],
};

/** One sound as samples; the last moments fade so that it never ends on a click. */
export function renderSfx(name: SfxName, sampleRate: number): Tape {
  const [secs, peak, make] = SOUNDS[name];
  const out = new Float32Array(Math.ceil(secs * sampleRate));
  make(out, sampleRate);
  let loudest = 0;
  for (const v of out) loudest = Math.max(loudest, Math.abs(v));
  for (let i = 0; i < out.length; i++) out[i] *= peak / loudest;
  const fade = Math.min(out.length, Math.round(0.25 * secs * sampleRate));
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}

/** The echo of a wooden hall, for a convolver. */
export function renderHall(sampleRate: number): Tape {
  const out = new Float32Array(Math.round(0.9 * sampleRate));
  let soft = 0;
  for (let i = 0; i < out.length; i++) out[i] = (soft += (noise() - soft) * 0.35) * Math.exp((-i / sampleRate) * 6);
  return out;
}
