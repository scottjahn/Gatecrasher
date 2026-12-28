/** The levels, in the order of their files. While `npm run dev` runs, a level that is saved is laid out anew at once. */
import { idOf, levelFrom, type Level, type LevelFile } from './sim/level.ts';

const files = import.meta.glob<LevelFile>('../content/levels/*.json', { eager: true, import: 'default' });
const names = Object.keys(files).sort();

export const LEVELS: Level[] = names.map((name) => levelFrom(files[name]));
/** What they are called in a save. */
export const LEVEL_IDS = names.map(idOf);
/** For the level page, which says what to edit. */
export const FILES = names.map((name) => name.replace('../', ''));

type Listener = (levels: Level[]) => void;
// Kept by the dev server from one version of this file to the next.
const listeners: Set<Listener> = (import.meta.hot?.data.listeners as Set<Listener>) ?? new Set();
if (import.meta.hot) {
  import.meta.hot.data.listeners = listeners;
  import.meta.hot.accept((next) => {
    if (next) for (const listener of listeners) listener((next as unknown as { LEVELS: Level[] }).LEVELS);
  });
}

/** Calls `listener` with all levels whenever one of them has changed. */
export function onLevelChange(listener: Listener): void {
  listeners.add(listener);
}
