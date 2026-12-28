/**
 * The party's music: eight bars that repeat, in layers that can be turned up and down while it plays. 120 beats a minute,
 * in A minor. Each layer is rendered once and then simply plays, so it costs a phone next to nothing during a run.
 */
import { echo, hertz, hiss, level, RATE, silence, tone } from './synth.ts';

export const BEATS_PER_MINUTE = 120;
/** A sixteenth, in seconds. */
const STEP = 60 / BEATS_PER_MINUTE / 4;
const BARS = 8;
export const LOOP = BARS * 16 * STEP;

const EVERY_BAR = Array.from({ length: BARS }, (_, bar) => bar);
const when = (bar: number, step: number): number => (bar * 16 + step) * STEP;

/** The bass note and the chord of each bar: Am7, Dm7, Fmaj7, G, Am7, E7. */
const ROOTS = [45, 45, 50, 50, 41, 43, 45, 40];
const CHORDS = [
  [57, 60, 64, 67], [57, 60, 64, 67], [57, 60, 62, 65], [57, 60, 62, 65],
  [57, 60, 64, 65], [55, 59, 62, 65], [57, 60, 64, 67], [56, 59, 62, 64],
];

const _ = 0;
const TUNE = [
  [69, _, _, 72, _, _, 74, _, 76, _, _, 74, _, _, 72, _],
  [69, _, _, _, _, _, 67, _, 69, _, _, _, _, _, _, _],
  [74, _, _, 77, _, _, 76, _, 74, _, _, 72, _, _, 74, _],
  [69, _, _, _, _, _, 72, _, 74, _, _, _, _, _, _, _],
  [77, _, _, 76, _, _, 74, _, 72, _, _, 74, _, _, 76, _],
  [74, _, _, 72, _, _, 71, _, 67, _, _, 71, _, _, 74, _],
  [76, _, 76, _, 79, _, 76, _, 74, _, 72, _, 74, _, _, _],
  [76, _, _, 71, _, _, 68, _, 71, _, 74, _, 76, _, 80, _],
];

function drums(): Float32Array {
  const out = silence(LOOP);
  const clap = (at: number, volume: number) => {
    for (const late of [0, 0.011, 0.023]) hiss(out, at + late, { seconds: 0.14, volume: volume * 0.5, fall: late ? 0.045 : 0.006, above: 900, below: [5200, 2600] });
  };
  for (const bar of EVERY_BAR) {
    for (const step of [0, 4, 8, 12]) {
      tone(out, when(bar, step), { wave: 'sine', pitch: [150, 44], seconds: 0.26, volume: 1, fall: 0.11 });
      hiss(out, when(bar, step), { seconds: 0.012, volume: 0.35, fall: 0.004 });
    }
    for (const step of [4, 12]) clap(when(bar, step), 0.75);
    for (let step = 0; step < 16; step++) {
      const open = step % 4 === 2;
      hiss(out, when(bar, step), { seconds: open ? 0.14 : 0.04, volume: open ? 0.34 : step % 2 ? 0.1 : 0.18, fall: open ? 0.06 : 0.014, above: 6500 });
    }
  }
  // A little run-up to the start.
  for (const step of [10, 13, 14, 15]) clap(when(BARS - 1, step), 0.4 + step * 0.015);
  return level(out, 0.9);
}

function bass(): Float32Array {
  const out = silence(LOOP);
  const groove: [step: number, up: number, long: number][] = [[0, 0, 2.6], [3, 0, 1], [6, 12, 1.4], [8, 0, 1.6], [10, 10, 1], [11, 12, 1.6], [14, 7, 1.4]];
  for (const bar of EVERY_BAR) {
    for (const [step, up, long] of groove) {
      const pitch = hertz(ROOTS[bar] + up - 12);
      tone(out, when(bar, step), { wave: 'saw', pitch, seconds: long * STEP, volume: 0.8, rise: 0.004, fall: 0.22, below: [900, 260] });
      tone(out, when(bar, step), { wave: 'sine', pitch, seconds: long * STEP, volume: 0.7, rise: 0.004, fall: 0.3 });
    }
  }
  return level(out, 0.8);
}

/** Short and off the beat, like a rhythm guitar. */
function chords(): Float32Array {
  const out = silence(LOOP);
  for (const bar of EVERY_BAR) {
    for (const [step, long] of [[2, 1], [5, 0.7], [6, 1.2], [10, 1], [13, 0.7], [14, 1.6]]) {
      CHORDS[bar].forEach((note, i) => {
        for (const off of [0.997, 1.003]) {
          tone(out, when(bar, step) + i * 0.004, { wave: 'saw', pitch: hertz(note + 12) * off, seconds: long * STEP, volume: 0.22, rise: 0.003, fall: 0.09, below: [3200, 900], above: 250 });
        }
      });
    }
  }
  return level(echo(out, STEP * 3, 0.25, 2), 0.6);
}

/** The tune, on something between a marimba and a steel drum. */
function lead(): Float32Array {
  const out = silence(LOOP);
  TUNE.forEach((notes, bar) =>
    notes.forEach((note, step) => {
      if (!note) return;
      const at = when(bar, step);
      tone(out, at, { wave: 'sine', pitch: hertz(note), seconds: 0.5, volume: 0.8, fall: 0.17 });
      tone(out, at, { wave: 'sine', pitch: hertz(note + 24), seconds: 0.2, volume: 0.28, fall: 0.04 });
      tone(out, at, { wave: 'triangle', pitch: hertz(note + 12), seconds: 0.3, volume: 0.22, fall: 0.09, wobble: [7, 0.004] });
    }),
  );
  return level(echo(out, STEP * 3, 0.32, 3), 0.62);
}

/** Takes the place of all but the drums while the boss is in the way. */
function boss(): Float32Array {
  const out = silence(LOOP);
  const riff = [33, _, 33, 36, _, 33, 39, 38, 33, _, 33, 36, 38, _, 36, 32];
  for (const bar of EVERY_BAR) {
    const up = [0, 0, 5, 0, 0, 0, 8, 7][bar];
    riff.forEach((note, step) => {
      if (!note) return;
      const pitch = hertz(note + up);
      tone(out, when(bar, step), { wave: 'saw', pitch, seconds: STEP * 1.05, volume: 0.7, rise: 0.003, fall: 0.14, below: [1800, 420] });
      tone(out, when(bar, step), { wave: 'square', pitch: pitch * 2.004, seconds: STEP * 0.9, volume: 0.22, rise: 0.003, fall: 0.08, below: [2400, 700] });
      tone(out, when(bar, step), { wave: 'sine', pitch, seconds: STEP, volume: 0.5, fall: 0.2 });
    });
    // Big hits at the start of each bar, and toms at the end.
    for (const note of [57, 60, 63].map((n) => n + up)) tone(out, when(bar, 0), { wave: 'saw', pitch: hertz(note), seconds: 0.4, volume: 0.22, rise: 0.01, fall: 0.16, below: [2800, 600] });
    for (const [i, step] of [12, 13, 14, 15].entries()) tone(out, when(bar, step), { wave: 'sine', pitch: [220 - i * 30, 110 - i * 15], seconds: 0.16, volume: 0.5, fall: 0.06 });
  }
  return level(out, 0.8);
}

export const LAYERS = { drums, bass, chords, lead, boss } satisfies Record<string, () => Float32Array>;
export type LayerName = keyof typeof LAYERS;
export const LOOP_SAMPLES = Math.round(LOOP * RATE);
