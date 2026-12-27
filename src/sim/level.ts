/** What a run is made of. All places are metres from the start. */
import type { GateSum } from './gates.ts';

export interface GateSpec extends GateSum {
  /** Shots it takes to raise the gate by one. A bigger crew throws harder, but that does not help here. */
  cost: number;
}

export interface GateRow {
  at: number;
  /** One for each half of the lane. */
  gates: [GateSpec | null, GateSpec | null];
}

export interface HordeSpec {
  /** Where its front row stands. */
  at: number;
  guards: number;
  /** Hits each guard takes. */
  health: number;
  /** Middle of the horde, and how wide it is. */
  x: number;
  width: number;
}

export interface Level {
  crew: number;
  rows: GateRow[];
  hordes: HordeSpec[];
  boss: { at: number; health: number };
  /** Members that throw one by one, if it is not the usual number. */
  throwers?: number;
}

const plus = (value: number, cost: number): GateSpec => ({ kind: 'add', value, cost });
/** `value` is a place on the ladder in `gates.ts`: 2 is x2, 0 is ÷2. */
const times = (value: number, cost: number): GateSpec => ({ kind: 'times', value, cost });
const horde = (at: number, guards: number, health: number, x: number, width: number): HordeSpec => ({ at, guards, health, x, width });

/**
 * The first run, laid out by hand. Shots stop at the first thing in their way, so the crew always has to choose between
 * raising the gate it wants and thinning out the guards on the other side.
 *
 * Tuned with `npm run bots`: standing still or wandering about never wins, and a player with ordinary aim wins about
 * two times in three.
 */
export const FIRST_RUN: Level = {
  crew: 8,
  rows: [
    { at: 40, gates: [plus(5, 16), plus(-5, 12)] },
    { at: 90, gates: [plus(3, 14), plus(-12, 10)] },
    { at: 140, gates: [times(1, 420), plus(-10, 16)] },
    { at: 195, gates: [plus(-30, 9), times(0, 380)] },
    { at: 250, gates: [times(1, 500), plus(5, 18)] },
    { at: 305, gates: [plus(-50, 9), plus(-10, 12)] },
    { at: 360, gates: [times(0, 420), plus(-20, 9)] },
  ],
  hordes: [
    horde(68, 8, 1, 0, 3),
    horde(114, 22, 4, 1.8, 3.4),
    horde(167, 38, 6, -1.6, 4),
    horde(224, 58, 8, 1.4, 4.6),
    horde(279, 80, 10, -1.8, 4),
    horde(332, 96, 12, 0, 6.4),
    horde(387, 112, 14, 1.5, 4.6),
  ],
  boss: { at: 440, health: 5000 },
};
