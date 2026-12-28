/**
 * What a run is made of. All places are metres from the start. The levels themselves are in `content/levels/`, and
 * `content/level.schema.json` says the same as this file for the editor and the check.
 */
import type { PrizeKind } from './gates.ts';
import type { BossKind, GuardKind, WeaponName } from './rules.ts';

export interface PrizeSpec {
  kind: PrizeKind;
  /** See `Prize` in `gates.ts`. */
  value?: number;
  weapon?: WeaponName;
}

export interface GateSpec extends PrizeSpec {
  /** Shots it takes to raise the gate by one. Without it the value stays, and shots fly through. */
  cost?: number;
  /** How much it rises each time, if not by one. For crews so big that one more is nothing. */
  rise?: number;
  /** Shots it takes to open the gate. Until then it does nothing for a crew that goes through. */
  lock?: number;
  /** Shots it takes to see what it is. Until then it shows a question mark, and still does what it does. */
  hidden?: number;
}

export interface GateRow {
  at: number;
  /** One for each half of the lane. */
  gates: [GateSpec | null, GateSpec | null];
  /** The gates are narrower and slide from side to side together, there and back in this many seconds. */
  slides?: number;
}

export interface HordeSpec {
  /** Where its front row stands. */
  at: number;
  kind: GuardKind;
  guards: number;
  /** Hits each guard takes. */
  health: number;
  /** Times as many of the crew as usual that each of them drags off. They are drawn bigger too. */
  strong?: number;
  /** Middle of the horde, and how wide it is. */
  x: number;
  width: number;
}

export interface HazardSpec {
  at: number;
  kind: 'speaker' | 'tower' | 'sprinkler';
  x: number;
  /** A speaker rolls this far to either side of `x`. */
  reach?: number;
  /** For a speaker there and back, for a sprinkler on and off again. */
  seconds?: number;
  /** Hits until a tower falls. */
  health?: number;
}

export interface CrateSpec {
  at: number;
  x: number;
  /** Hits until it opens. */
  health: number;
  gives: PrizeSpec;
}

export interface BossSpec {
  kind: BossKind;
  at: number;
  health: number;
  /** Runners that come when he whistles, and the hits each of them takes. */
  calls?: { guards: number; health: number };
}

export interface Level {
  name: string;
  /** Shown before the start, when there is something new to know. */
  tip?: string;
  /** Members that have to get in for two stars, and for three. */
  stars?: [number, number];
  /** Goes on until the crew is thrown out. */
  endless?: boolean;
  crew: number;
  weapon?: WeaponName;
  rows: GateRow[];
  hordes: HordeSpec[];
  hazards: HazardSpec[];
  crates: CrateSpec[];
  boss: BossSpec;
  /** Members that throw one by one, if it is not the usual number. */
  throwers?: number;
}

/** A level as it is in its file, where empty lists may be left out. */
export type LevelFile = Omit<Level, 'hazards' | 'crates'> & Partial<Pick<Level, 'hazards' | 'crates'>>;

export const levelFrom = ({ hazards = [], crates = [], ...rest }: LevelFile): Level => ({ ...rest, hazards, crates });

/** What a level is called in a save: the name of its file without the number, so that levels can change places. */
export const idOf = (file: string): string => file.replace(/^.*\//, '').replace(/^\d+-|\.json$/g, '');
