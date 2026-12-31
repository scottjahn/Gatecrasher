/** What can be played: a level, today's party, this week's, or the one that never ends. */
import { dayOf, seedOf, weekNumber } from './progress/day.ts';
import { isFair, type Occasion } from './progress/rewards.ts';
import { dailyLevel, endlessLevel } from './sim/chanceParties.ts';
import type { Level } from './sim/level.ts';
import { weeklyLevel } from './sim/weeklyParties.ts';

export interface Party {
  occasion: Occasion;
  heading: string;
  level: Level;
  /** What decides everything that is left to chance. */
  seed: number;
}

/** One that is the same for everyone. `id` is when. */
export type Fair = Party & { occasion: { kind: 'daily' | 'weekly'; id: string } };

export const levelParty = (level: Level, id: string, number: number): Party => ({ occasion: { kind: 'level', id, number }, heading: `${number}. ${level.name}`, level, seed: Date.now() });

/** The same for everyone, down to which side each gate is on. */
export function todaysParty(date = new Date()): Fair {
  const day = dayOf(date);
  const seed = seedOf(day);
  const level = dailyLevel(seed);
  return { occasion: { kind: 'daily', id: day }, heading: level.name, level, seed };
}

/** Weeks start on Monday. */
const daysIn = (date: Date): number => (date.getDay() + 6) % 7;
export const daysLeft = (date: Date): number => 7 - daysIn(date);
export const mondayOf = (date: Date): string => dayOf(new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysIn(date)));

/** The same for everyone, from Monday to Sunday. */
export function thisWeeksParty(date = new Date()): Fair {
  const monday = mondayOf(date);
  const level = weeklyLevel(weekNumber(monday));
  return { occasion: { kind: 'weekly', id: monday }, heading: level.name, level, seed: seedOf(monday) };
}

export function endlessParty(): Party {
  const seed = Date.now();
  const level = endlessLevel(seed);
  return { occasion: { kind: 'endless' }, heading: level.name, level, seed };
}

/** The same party once more. Only those that are the same for everyone are exactly as they were. */
export function onceMore(party: Party): Party {
  if (party.occasion.kind === 'endless') return endlessParty();
  return isFair(party.occasion) ? party : { ...party, seed: Date.now() };
}
