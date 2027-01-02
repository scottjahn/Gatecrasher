/** Every sound of a run, as a recipe. Pitches are in A minor, like the music. */
import { echo, hertz, hiss, level, silence, tone } from './synth.ts';

/** Notes one after the other, as if on small bells. */
function bells(out: Float32Array, at: number, notes: number[], gap: number, volume: number, fall = 0.16): void {
  notes.forEach((note, i) => {
    const seconds = Math.min(fall * 4, out.length / 32_000 - at - i * gap);
    tone(out, at + i * gap, { wave: 'triangle', pitch: hertz(note), seconds, volume, fall });
    tone(out, at + i * gap, { wave: 'sine', pitch: hertz(note + 24), seconds, volume: volume * 0.25, fall: fall / 3 });
  });
}

function brass(out: Float32Array, at: number, notes: number[], seconds: number, volume: number): void {
  for (const note of notes) {
    for (const off of [0.996, 1.004]) {
      tone(out, at, { wave: 'saw', pitch: hertz(note) * off, seconds, volume: volume / notes.length, rise: 0.02, fall: seconds * 0.9, below: [2600, 900], wobble: [5.5, 0.004] });
    }
  }
}

const made = (seconds: number, peak: number, cook: (out: Float32Array) => void): Float32Array => {
  const out = silence(seconds);
  cook(out);
  return level(out, peak);
};

export const SOUNDS = {
  /** What the crew throws. These come many times a second, so they are short and soft. */
  confetti: () =>
    made(0.09, 0.3, (out) => {
      hiss(out, 0, { seconds: 0.07, volume: 0.5, fall: 0.02, above: 1800, below: [7000, 3000] });
      tone(out, 0, { wave: 'sine', pitch: [620, 260], seconds: 0.05, volume: 0.7, fall: 0.02 });
    }),
  popper: () =>
    made(0.13, 0.42, (out) => {
      tone(out, 0, { wave: 'sine', pitch: [420, 90], seconds: 0.09, volume: 1, fall: 0.03 });
      hiss(out, 0, { seconds: 0.12, volume: 0.7, fall: 0.03, above: 900, below: [9000, 2000] });
    }),
  cake: () =>
    made(0.2, 0.45, (out) => {
      tone(out, 0, { wave: 'sine', pitch: [150, 330], seconds: 0.15, volume: 1, rise: 0.01, fall: 0.07 });
      hiss(out, 0, { seconds: 0.09, volume: 0.35, fall: 0.03, below: [1400, 500] });
    }),
  laser: () =>
    made(0.15, 0.26, (out) => {
      tone(out, 0, { wave: 'saw', pitch: [1760, 440], seconds: 0.14, volume: 0.7, fall: 0.05, below: [6000, 1500] });
      tone(out, 0, { wave: 'sine', pitch: [3520, 880], seconds: 0.1, volume: 0.5, fall: 0.03 });
    }),
  /** Something solid was hit. */
  hit: () =>
    made(0.05, 0.22, (out) => {
      tone(out, 0, { wave: 'triangle', pitch: [900, 420], seconds: 0.04, volume: 0.8, fall: 0.012 });
      hiss(out, 0, { seconds: 0.025, volume: 0.4, fall: 0.008, above: 1500 });
    }),
  /** A guard bursts into confetti. */
  out: () =>
    made(0.22, 0.5, (out) => {
      tone(out, 0, { wave: 'sine', pitch: [220, 660], seconds: 0.08, volume: 1, fall: 0.05 });
      hiss(out, 0.03, { seconds: 0.18, volume: 0.45, fall: 0.05, above: 2500 });
    }),
  /** Somebody of ours is gone. */
  bump: () =>
    made(0.24, 0.5, (out) => {
      tone(out, 0, { wave: 'triangle', pitch: [520, 150], seconds: 0.22, volume: 1, fall: 0.1, wobble: [26, 0.07] });
      hiss(out, 0, { seconds: 0.04, volume: 0.5, fall: 0.012, below: [2200, 600] });
    }),
  /** A gate goes up by one. Played higher and higher. */
  raise: () => made(0.16, 0.34, (out) => bells(out, 0, [69], 0, 1, 0.04)),
  open: () =>
    made(0.6, 0.6, (out) => {
      hiss(out, 0, { seconds: 0.03, volume: 0.9, fall: 0.008, above: 700 });
      hiss(out, 0.07, { seconds: 0.03, volume: 0.9, fall: 0.008, above: 1200 });
      bells(out, 0.12, [81, 84, 88], 0.06, 0.8);
    }),
  good: () => made(0.75, 0.7, (out) => bells(out, 0, [69, 72, 76, 81, 84], 0.05, 1, 0.17)),
  bad: () =>
    made(0.6, 0.62, (out) =>
      [64, 60, 57].forEach((note, i) => tone(out, i * 0.11, { wave: 'saw', pitch: [hertz(note), hertz(note - 1)], seconds: i === 2 ? 0.36 : 0.13, volume: 0.8, rise: 0.008, fall: 0.2, below: [1500, 500] })),
    ),
  weapon: () =>
    made(1, 0.75, (out) => {
      brass(out, 0, [57, 64, 69], 0.13, 1);
      brass(out, 0.14, [57, 64, 69], 0.11, 1);
      brass(out, 0.27, [60, 67, 72, 76], 0.7, 1.2);
      bells(out, 0.3, [84, 88, 91, 96], 0.05, 0.4);
    }),
  /** Ran into a gate that was still locked. */
  shut: () =>
    made(0.4, 0.65, (out) => {
      tone(out, 0, { wave: 'square', pitch: [130, 80], seconds: 0.2, volume: 0.7, fall: 0.06, below: [900, 200] });
      for (const at of [0, 0.09, 0.16, 0.22]) hiss(out, at, { seconds: 0.05, volume: 0.6 - at, fall: 0.015, above: 1800 });
    }),
  crate: () =>
    made(0.8, 0.7, (out) => {
      for (const at of [0, 0.03, 0.07]) hiss(out, at, { seconds: 0.09, volume: 1, fall: 0.02, above: 500, below: [5000, 1200] });
      bells(out, 0.1, [76, 81, 88], 0.06, 0.8);
    }),
  /** Cakes landing, and piñatas. */
  blast: () =>
    made(0.45, 0.62, (out) => {
      tone(out, 0, { wave: 'sine', pitch: [170, 38], seconds: 0.4, volume: 1, fall: 0.13 });
      hiss(out, 0, { seconds: 0.35, volume: 0.8, fall: 0.07, below: [3500, 200] });
    }),
  /** A tower of glasses falls over. */
  topple: () =>
    made(1.1, 0.7, (out) => {
      for (let i = 0; i < 26; i++) {
        const at = 0.7 * ((i * 0.618) % 1) ** 1.4;
        tone(out, at, { wave: 'sine', pitch: 2200 + ((i * 1777) % 4200), seconds: 0.25, volume: 0.5 - at * 0.4, fall: 0.05 });
        hiss(out, at, { seconds: 0.05, volume: 0.35, fall: 0.012, above: 4000 });
      }
    }),
  /** Tripped over a hazard. */
  trip: () =>
    made(0.2, 0.42, (out) => {
      hiss(out, 0, { seconds: 0.18, volume: 0.8, fall: 0.05, above: 500, below: [4000, 900] });
      tone(out, 0, { wave: 'sine', pitch: [300, 120], seconds: 0.12, volume: 0.7, fall: 0.05 });
    }),
  shutter: () =>
    made(0.7, 0.55, (out) => {
      for (const at of [0, 0.06]) hiss(out, at, { seconds: 0.03, volume: 1, fall: 0.008, above: 1500 });
      tone(out, 0.1, { wave: 'sine', pitch: [2400, 6800], seconds: 0.55, volume: 0.16, rise: 0.1, fall: 0.5 });
    }),
  /** A guest comes along. Played higher and higher. */
  join: () => made(0.3, 0.42, (out) => bells(out, 0, [76, 81], 0.06, 1, 0.07)),
  /** A guest has had enough. */
  offend: () =>
    made(0.42, 0.5, (out) => {
      tone(out, 0, { wave: 'triangle', pitch: [hertz(67), hertz(65)], seconds: 0.16, volume: 0.9, fall: 0.1 });
      tone(out, 0.15, { wave: 'triangle', pitch: [hertz(64), hertz(57)], seconds: 0.26, volume: 1, fall: 0.14, wobble: [7, 0.03] });
    }),
  /** The crew steps into the light. */
  light: () => made(0.7, 0.4, (out) => bells(out, 0, [81, 88, 93, 96], 0.035, 0.8, 0.13)),
  whistle: () =>
    made(0.65, 0.5, (out) => {
      for (const [at, seconds] of [[0, 0.13], [0.19, 0.42]]) {
        tone(out, at, { wave: 'sine', pitch: 2350, seconds, volume: 0.8, rise: 0.01, wobble: [34, 0.05] });
        tone(out, at, { wave: 'sine', pitch: 2480, seconds, volume: 0.5, rise: 0.01, wobble: [34, 0.05] });
        hiss(out, at, { seconds, volume: 0.1, above: 3000 });
      }
    }),
  /** A trampoline, and everybody on it. */
  bounce: () =>
    made(0.75, 0.6, (out) => {
      tone(out, 0, { wave: 'triangle', pitch: [hertz(45), hertz(69)], seconds: 0.5, volume: 1, fall: 0.2, wobble: [17, 0.09] });
      tone(out, 0, { wave: 'sine', pitch: [hertz(57), hertz(81)], seconds: 0.5, volume: 0.4, fall: 0.14, wobble: [17, 0.09] });
      tone(out, 0.12, { wave: 'triangle', pitch: [520, 1150], seconds: 0.6, volume: 0.22, rise: 0.16, fall: 0.3, wobble: [7, 0.03] });
    }),
  /** The ground is marked: get out of there. */
  warning: () =>
    made(0.9, 0.4, (out) => {
      tone(out, 0, { wave: 'saw', pitch: [hertz(45), hertz(57)], seconds: 0.88, volume: 0.8, rise: 0.3, below: [300, 1800], wobble: [9, 0.02] });
      tone(out, 0, { wave: 'saw', pitch: [hertz(51), hertz(63)], seconds: 0.88, volume: 0.5, rise: 0.4, below: [300, 1800] });
    }),
  blow: () =>
    made(0.6, 0.85, (out) => {
      tone(out, 0, { wave: 'sine', pitch: [120, 32], seconds: 0.55, volume: 1, fall: 0.2 });
      hiss(out, 0, { seconds: 0.25, volume: 0.9, fall: 0.05, below: [2600, 200] });
      tone(out, 0, { wave: 'square', pitch: [90, 45], seconds: 0.15, volume: 0.4, fall: 0.05, below: [700, 150] });
    }),
  won: () =>
    made(2.4, 0.85, (out) => {
      brass(out, 0, [57, 64, 69], 0.14, 1);
      brass(out, 0.15, [57, 64, 69], 0.1, 1);
      brass(out, 0.27, [57, 64, 69], 0.1, 1);
      brass(out, 0.4, [53, 60, 65, 69], 0.26, 1.1);
      brass(out, 0.68, [55, 62, 67, 71], 0.26, 1.1);
      brass(out, 0.96, [57, 64, 69, 73, 76], 1.35, 1.5);
      hiss(out, 0.96, { seconds: 1.2, volume: 0.35, fall: 0.35, above: 4500 });
      bells(out, 1, [81, 85, 88, 93, 97, 100], 0.07, 0.35, 0.3);
    }),
  /** The trombone everybody knows. */
  lost: () =>
    made(2.3, 0.7, (out) =>
      [62, 61, 60, 59].forEach((note, i) =>
        tone(out, i * 0.36, {
          wave: 'saw', pitch: [hertz(note), hertz(note - (i === 3 ? 1.6 : 0.3))], seconds: i === 3 ? 1.15 : 0.32, volume: 0.9, rise: 0.04,
          fall: i === 3 ? 0.8 : Infinity, below: i === 3 ? [1500, 450] : [1700, 700], wobble: i === 3 ? [5.5, 0.018] : [0, 0],
        }),
      ),
    ),
  /** Everyone inside is glad to see them. */
  cheer: () =>
    made(2.4, 0.5, (out) => {
      hiss(out, 0, { seconds: 2.3, volume: 0.7, rise: 0.25, fall: 0.9, above: 700, below: [2600, 1500] });
      for (let i = 0; i < 12; i++) {
        const at = ((i * 0.618) % 1) * 1.1;
        const pitch = 420 + ((i * 97) % 380);
        tone(out, at, { wave: 'triangle', pitch: [pitch, pitch * (i % 3 ? 1.7 : 0.8)], seconds: 0.55, volume: 0.13, rise: 0.09, fall: 0.35, wobble: [6, 0.02] });
      }
      echo(out, 0.09, 0.3, 2);
    }),
  tap: () => made(0.07, 0.4, (out) => tone(out, 0, { wave: 'triangle', pitch: [660, 880], seconds: 0.06, volume: 1, fall: 0.02 })),
} satisfies Record<string, () => Float32Array>;

export type SoundName = keyof typeof SOUNDS;
