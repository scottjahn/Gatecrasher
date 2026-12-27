/** Where each member of the crew stands, measured from the middle of the crowd. */
import { LANE_WIDTH, MOST_SHOWN, SPACING, WIDEST } from './rules.ts';

const TURN = Math.PI * (3 - Math.sqrt(5));

/** How many members are on screen. */
export const shown = (crew: number): number => Math.min(crew, MOST_SHOWN);

const round = (crew: number): number => SPACING * Math.sqrt(Math.max(1, shown(crew)));

export function halfWidth(crew: number): number {
  return Math.min(WIDEST, round(crew));
}

export function halfLength(crew: number): number {
  const radius = round(crew);
  return radius <= WIDEST ? radius : (radius * radius) / WIDEST;
}

/** Place number `index` in a crew of this size: even spacing in a spiral, stretched to fit the crowd. */
export function sideways(index: number, crew: number): number {
  return Math.cos(index * TURN) * Math.sqrt((index + 0.5) / Math.max(1, shown(crew))) * (halfWidth(crew) - SPACING / 2);
}

export function forwards(index: number, crew: number): number {
  return Math.sin(index * TURN) * Math.sqrt((index + 0.5) / Math.max(1, shown(crew))) * (halfLength(crew) - SPACING / 2);
}

/** How far the middle of the crew can go to either side before someone steps off the lane. */
export function steerLimit(crew: number): number {
  return LANE_WIDTH / 2 - halfWidth(crew);
}
