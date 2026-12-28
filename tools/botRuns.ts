/** Plays many runs at once. */
import type { Level } from '../src/sim/level.ts';
import type { Perks } from '../src/sim/perks.ts';
import { play, PLAYERS, type PlayerName, type Result } from './bots.ts';
import { doAll, work } from './pool.ts';

export interface Job {
  level: Level;
  player: PlayerName;
  seed: number;
  perks?: Perks;
  /** What makes this player different from others at the same party. Usually it goes with the party. */
  hand?: number;
}

/** The results are in the same order as the jobs. */
export const playAll = (jobs: Job[]): Promise<Result[]> => doAll(import.meta.url, jobs, ({ player }) => player === 'best');

work(({ level, player, seed, perks, hand = seed }: Job) => play(level, seed, PLAYERS[player](hand), perks));
