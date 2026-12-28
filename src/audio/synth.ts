/**
 * Makes sound out of numbers. Nothing here touches the browser, so it can run in the background, and tests can measure what
 * comes out. Everything is the same each time.
 */

/** Samples a second. A sixteenth of the music is then a whole number of them. */
export const RATE = 32_000;

/** The pitch of a note, counted like piano keys in music software: 69 is the A of 440 hertz, and 12 make an octave. */
export const hertz = (note: number): number => 440 * 2 ** ((note - 69) / 12);

export type Wave = 'sine' | 'triangle' | 'saw' | 'square';

export interface Shape {
  /** How long it sounds, and how loud it is at its loudest. */
  seconds: number;
  volume: number;
  /** Seconds to get loud, and seconds to fall to about a third. Without `fall` it stays loud to the end. */
  rise?: number;
  fall?: number;
  /** Everything above this pitch is taken away, sliding from the first to the second. */
  below?: [from: number, to: number];
  /** Everything below this pitch is taken away. */
  above?: number;
}

export interface Tone extends Shape {
  wave: Wave;
  /** Hertz, sliding from the first to the second. */
  pitch: number | [from: number, to: number];
  /** Wobbles: times a second, and by what part of the pitch. */
  wobble?: [often: number, much: number];
}

export const silence = (seconds: number): Float32Array => new Float32Array(Math.round(seconds * RATE));

/** Takes the click out of the corners of a saw or a square. */
function corner(phase: number, step: number): number {
  if (phase < step) return 2 * (phase / step) - (phase / step) ** 2 - 1;
  if (phase > 1 - step) return ((phase - 1) / step) ** 2 + (2 * (phase - 1)) / step + 1;
  return 0;
}

function wave(kind: Wave, phase: number, step: number): number {
  if (kind === 'sine') return Math.sin(2 * Math.PI * phase);
  if (kind === 'triangle') return 1 - 4 * Math.abs(((phase + 0.25) % 1) - 0.5);
  if (kind === 'saw') return 2 * phase - 1 - corner(phase, step);
  return (phase < 0.5 ? 1 : -1) + corner(phase, step) - corner((phase + 0.5) % 1, step);
}

/** Adds a sound at `at` seconds, sample by sample from `next`. What runs past the end goes on at the beginning, for music that repeats. */
function lay(out: Float32Array, at: number, { seconds, volume, rise = 0.002, fall = Infinity, below, above }: Shape, next: (t: number) => number): void {
  const many = Math.round(seconds * RATE);
  const start = Math.round(at * RATE);
  const fade = Math.min(0.012, seconds / 4);
  let low = 0;
  let band = 0;
  let rumble = 0;
  const cut = above ? 1 - Math.exp((-2 * Math.PI * above) / RATE) : 0;
  for (let i = 0; i < many; i++) {
    const t = i / RATE;
    let sample = next(t);
    if (below) {
      // A filter that also rings a little at its edge, like the ones in old synthesisers.
      const edge = below[0] * (below[1] / below[0]) ** (t / seconds);
      const f = 2 * Math.sin((Math.PI * Math.min(edge, RATE / 6.5)) / RATE);
      low += f * band;
      band += f * (sample - low - 0.9 * band);
      sample = low;
    }
    if (above) {
      rumble += cut * (sample - rumble);
      sample -= rumble;
    }
    const loud = Math.min(1, t / rise) * Math.exp(-t / fall) * Math.min(1, (seconds - t) / fade);
    out[(start + i) % out.length] += sample * loud * volume;
  }
}

export function tone(out: Float32Array, at: number, sound: Tone): void {
  const [from, to] = typeof sound.pitch === 'number' ? [sound.pitch, sound.pitch] : sound.pitch;
  const [often, much] = sound.wobble ?? [0, 0];
  let phase = 0;
  lay(out, at, sound, (t) => {
    const pitch = from * (to / from) ** (t / sound.seconds) * (1 + much * Math.sin(2 * Math.PI * often * t));
    const step = pitch / RATE;
    const sample = wave(sound.wave, phase, step);
    phase = (phase + step) % 1;
    return sample;
  });
}

export function hiss(out: Float32Array, at: number, sound: Shape): void {
  // Starting from the time makes two hisses in one sound differ, but every run of the program the same.
  let state = (Math.round(at * 1000) + 1) * 2654435769;
  lay(out, at, sound, () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return state / 2 ** 31;
  });
}

/** Repeats what is there, quieter each time. */
export function echo(out: Float32Array, seconds: number, share: number, times: number): Float32Array {
  const dry = out.slice();
  const gap = Math.round(seconds * RATE);
  for (let k = 1; k <= times; k++) for (let i = 0; i < out.length; i++) out[(i + k * gap) % out.length] += dry[i] * share ** k;
  return out;
}

/** Makes the loudest moment `peak`, rounding off a few of the sharpest ones so that the rest can be louder. */
export function level(out: Float32Array, peak: number): Float32Array {
  let most = 0;
  for (const sample of out) most = Math.max(most, Math.abs(sample));
  if (most === 0) return out;
  const push = 1.6;
  for (let i = 0; i < out.length; i++) out[i] = (peak * Math.tanh((push * out[i]) / most)) / Math.tanh(push);
  return out;
}
