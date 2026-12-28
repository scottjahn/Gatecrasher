/** What is open to the player. */
import type { Reward } from './rewards.ts';
import type { Save } from './save.ts';

/** Levels to win before today's party and the endless one open. Until then there is enough that is new. */
export const EXTRAS_AFTER = 3;

export const hasWon = ({ levels }: Save, id: string): boolean => (levels[id]?.stars ?? 0) > 0;

/** `ids` are all levels in order. Winning one opens the next. */
export const isOpen = (save: Save, ids: string[], number: number): boolean => number === 0 || hasWon(save, ids[number - 1]) || hasWon(save, ids[number]);

const wins = (save: Save, ids: string[]): number => ids.filter((id) => hasWon(save, id)).length;

/** The first level that has not been won, or the last one. */
export function nextLevel(save: Save, ids: string[]): number {
  const next = ids.findIndex((id) => !hasWon(save, id));
  return next < 0 ? ids.length - 1 : next;
}

export const extrasOpen = (save: Save, ids: string[]): boolean => wins(save, ids) >= EXTRAS_AFTER;

/** Levels won after which the game offers to be installed. Whoever plays on without has said no often enough. */
export const OFFERS_AFTER = [3, 10, 20];

/** Whether this is the moment for that: just after winning a level for the first time. `reward` is what that brought. */
export const timeToOffer = (save: Save, ids: string[], { stars, newStars }: Pick<Reward, 'stars' | 'newStars'>): boolean =>
  stars > 0 && newStars === stars && OFFERS_AFTER.includes(wins(save, ids));
