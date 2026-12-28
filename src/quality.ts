/** Draws less when a device cannot keep up, and more again when it can. */

export interface Quality {
  name: string;
  /** The most real pixels drawn for each point of the screen, in each direction. */
  pixels: number;
  shadows: boolean;
  /** How much of the confetti is thrown. */
  confetti: number;
  /** Whether guests dance on the lawn. */
  guests: boolean;
}

export const QUALITIES: Quality[] = [
  { name: 'lowest', pixels: 1, shadows: false, confetti: 0.34, guests: false },
  { name: 'low', pixels: 1.25, shadows: false, confetti: 0.5, guests: true },
  { name: 'medium', pixels: 1.5, shadows: true, confetti: 1, guests: true },
  { name: 'high', pixels: 2, shadows: true, confetti: 1, guests: true },
];
export const HIGHEST = QUALITIES.length - 1;

/** Milliseconds. Frames are judged together for this long. */
const WINDOW = 1000;
/** Longer frames are a pause or a hiccup of the device, and say nothing about how much is drawn. */
const HICCUP = 250;
/** An average frame longer than this is too slow: a little under 53 frames a second. */
const SLOW = 19;
/** Slow windows in a row before drawing less, and good ones before trying more. */
const PATIENCE = 2;
const CONFIDENCE = 20;
/** Good windows a new try has to last before it counts as kept. */
const PROOF = 10;
/** Drawing less has to shorten frames at least this much to have been worth it. */
const GAIN = 0.9;

export class QualityGovernor {
  level: number;
  /** No use going above this: it was tried and was too slow. */
  private ceiling = HIGHEST;
  private total = 0;
  private frames = 0;
  private slow = 0;
  private good = 0;
  /** Set for a while after going up, to see whether it lasts. */
  private trying = false;
  /** The level and frame length before the first step down. */
  private before: { level: number; length: number } | null = null;
  private settled = false;

  constructor(level = HIGHEST) {
    this.level = Math.min(HIGHEST, Math.max(0, Math.round(level) || 0));
  }

  /** Takes in the length of a frame, and says whether the level has changed. */
  frame(milliseconds: number): boolean {
    if (this.settled || milliseconds > HICCUP) return false;
    this.total += milliseconds;
    this.frames += 1;
    if (this.total < WINDOW) return false;
    const length = this.total / this.frames;
    this.total = 0;
    this.frames = 0;
    return length > SLOW ? this.tooSlow(length) : this.fastEnough();
  }

  private tooSlow(length: number): boolean {
    this.good = 0;
    this.slow += 1;
    if (this.slow < PATIENCE) return false;
    this.slow = 0;
    if (this.trying) {
      this.trying = false;
      this.ceiling = this.level - 1;
      return this.go(this.level - 1);
    }
    this.before ??= { level: this.level, length };
    if (this.level > 0) return this.go(this.level - 1);
    if (length < this.before.length * GAIN) return false;
    // Drawing less changed nothing, so something else sets the pace, such as a battery saver. Then it may as well look good.
    this.settled = true;
    return this.go(this.before.level);
  }

  private fastEnough(): boolean {
    this.slow = 0;
    this.before = null;
    this.good += 1;
    if (this.trying && this.good >= PROOF) this.trying = false;
    if (this.good < CONFIDENCE || this.level >= this.ceiling) return false;
    this.good = 0;
    this.trying = true;
    return this.go(this.level + 1);
  }

  private go(level: number): boolean {
    const changed = level !== this.level;
    this.level = level;
    return changed;
  }
}
