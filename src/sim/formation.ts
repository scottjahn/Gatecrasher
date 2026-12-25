/** Where each member of the crew stands, measured from the middle of the crowd. */
import { LANE_WIDTH, MOST_SHOWN, SPACING, WIDEST } from './rules.ts';

const TURN = Math.PI * (3 - Math.sqrt(5));

/** How many members are on screen. */
export const shown = (crew: number): number => Math.min(crew, MOST_SHOWN);

export interface Footprint {
  halfWidth: number;
  halfLength: number;
}

export function footprint(crew: number): Footprint {
  const round = SPACING * Math.sqrt(Math.max(1, shown(crew)));
  if (round <= WIDEST) return { halfWidth: round, halfLength: round };
  return { halfWidth: WIDEST, halfLength: (round * round) / WIDEST };
}

/** Place number `index` in a crew of this size: even spacing in a spiral, stretched to the footprint. */
export function sideways(index: number, crew: number): number {
  return Math.cos(index * TURN) * Math.sqrt((index + 0.5) / Math.max(1, shown(crew))) * (footprint(crew).halfWidth - SPACING / 2);
}

export function forwards(index: number, crew: number): number {
  return Math.sin(index * TURN) * Math.sqrt((index + 0.5) / Math.max(1, shown(crew))) * (footprint(crew).halfLength - SPACING / 2);
}

/** How far the middle of the crew can go to either side before someone steps off the lane. */
export function steerLimit(crew: number): number {
  return LANE_WIDTH / 2 - footprint(crew).halfWidth;
}
