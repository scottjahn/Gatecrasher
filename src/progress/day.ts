/** Days and weeks, for the parties that are the same for everyone. */

/** A date on the player's own calendar, such as 2026-12-27. */
export const dayOf = (date: Date): string => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-');

/** Which week this is, counted from the first one of 1970. `monday` is the day it starts, such as 2026-12-28. */
export const weekNumber = (monday: string): number => Math.floor((Date.parse(monday) / 86_400_000 + 3) / 7);

/** A number that belongs to the day, and has nothing to do with that of the day before. */
export function seedOf(day: string): number {
  let hash = 0x811c9dc5;
  for (const letter of `gatecrasher ${day}`) hash = Math.imul(hash ^ letter.codePointAt(0)!, 0x01000193);
  // Without this, days that differ only in the last digit would start out alike.
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  return (hash ^ (hash >>> 13)) | 0;
}
