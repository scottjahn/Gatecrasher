/** What is open to the player. */
import type { Save } from './save.ts';

/** Levels to win before today's party and the endless one open. Until then there is enough that is new. */
export const EXTRAS_AFTER = 3;

export const hasWon = ({ levels }: Save, id: string): boolean => (levels[id]?.stars ?? 0) > 0;

/** `ids` are all levels in order. Winning one opens the next. */
export const isOpen = (save: Save, ids: string[], number: number): boolean => number === 0 || hasWon(save, ids[number - 1]) || hasWon(save, ids[number]);

/** The first level that has not been won, or the last one. */
export function nextLevel(save: Save, ids: string[]): number {
  const next = ids.findIndex((id) => !hasWon(save, id));
  return next < 0 ? ids.length - 1 : next;
}

export const extrasOpen = (save: Save, ids: string[]): boolean => ids.filter((id) => hasWon(save, id)).length >= EXTRAS_AFTER;
