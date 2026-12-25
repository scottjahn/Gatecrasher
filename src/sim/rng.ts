/** Chance that can be repeated: the same start always gives the same numbers, on every device. */
export interface Rng {
  state: number;
}

/** The next number, from 0 up to but not including 1. (The "mulberry32" recipe.) */
export function next(rng: Rng): number {
  rng.state = (rng.state + 0x6d2b79f5) | 0;
  let t = rng.state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
