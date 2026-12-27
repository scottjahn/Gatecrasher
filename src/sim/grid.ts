/** Finds the guards near a place without looking at all of them. Filled anew every step, in memory it keeps. */
import { LANE_WIDTH } from './rules.ts';

/** Where to look. Kept and filled in again, because fractions handed over one by one each take up new memory. */
export interface Box {
  left: number;
  right: number;
  from: number;
  to: number;
}

/** Squares of one metre, over the stretch of lane that shots can reach. */
const COLUMNS = LANE_WIDTH;
const ROWS = 48;
const BEHIND = 8;
const NONE = -1;

export class Grid {
  /** The first guard in each square, and for each guard the next one in the same square. */
  private readonly first = new Int16Array(COLUMNS * ROWS).fill(NONE);
  private readonly after: Int16Array;
  private start = 0;

  constructor(most: number) {
    this.after = new Int16Array(most);
  }

  clear(walked: number): void {
    this.first.fill(NONE);
    this.start = Math.floor(walked) - BEHIND;
  }

  add(index: number, place: { x: number; at: number }): void {
    const row = Math.floor(place.at) - this.start;
    if (row < 0 || row >= ROWS) return;
    const square = row * COLUMNS + column(Math.floor(place.x));
    this.after[index] = this.first[square];
    this.first[square] = index;
  }

  /** Calls `look` with every guard in the squares that touch this box. */
  near(box: Box, look: (index: number) => void): void {
    const left = column(Math.floor(box.left));
    const right = column(Math.floor(box.right));
    const last = Math.min(ROWS - 1, Math.floor(box.to) - this.start);
    for (let row = Math.max(0, Math.floor(box.from) - this.start); row <= last; row++) {
      for (let col = left; col <= right; col++) {
        for (let index = this.first[row * COLUMNS + col]; index !== NONE; index = this.after[index]) look(index);
      }
    }
  }
}

/** `metre` is a whole number of metres from the middle of the lane. */
function column(metre: number): number {
  return Math.min(COLUMNS - 1, Math.max(0, metre + LANE_WIDTH / 2));
}
