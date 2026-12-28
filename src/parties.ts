/** What can be played: a level, today's party, or the one that never ends. */
import { dayOf, seedOf } from './progress/day.ts';
import type { Occasion } from './progress/rewards.ts';
import { dailyLevel, endlessLevel } from './sim/chanceParties.ts';
import type { Level } from './sim/level.ts';

export interface Party {
  occasion: Occasion;
  heading: string;
  level: Level;
  /** What decides everything that is left to chance. */
  seed: number;
}

export const levelParty = (level: Level, id: string, number: number): Party => ({ occasion: { kind: 'level', id, number }, heading: `${number}. ${level.name}`, level, seed: Date.now() });

/** The same for everyone, down to which side each gate is on. */
export function todaysParty(): Party {
  const day = dayOf(new Date());
  const seed = seedOf(day);
  const level = dailyLevel(seed);
  return { occasion: { kind: 'daily', id: day }, heading: level.name, level, seed };
}

export function endlessParty(): Party {
  const seed = Date.now();
  const level = endlessLevel(seed);
  return { occasion: { kind: 'endless' }, heading: level.name, level, seed };
}

/** The same party once more. Only today's is exactly as it was. */
export function onceMore(party: Party): Party {
  if (party.occasion.kind === 'endless') return endlessParty();
  return party.occasion.kind === 'daily' ? party : { ...party, seed: Date.now() };
}
