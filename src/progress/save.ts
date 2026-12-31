/**
 * What the player has, as it is kept. A save from any older version still has to work: when the shape changes, raise
 * `VERSION`, add a step to `STEPS`, and add the old shape to `tests/save.test.ts`. Never change a step that has been out.
 */
import { LEADERS, LEADER_NAMES, type LeaderName } from './leaders.ts';
import { UPGRADE_NAMES, UPGRADES, type Bought } from './upgrades.ts';

export const VERSION = 3;

export interface Feat {
  stars: number;
  /** The most that ever got in. */
  best: number;
}

export interface Save {
  version: typeof VERSION;
  coins: number;
  upgrades: Bought;
  leader: LeaderName;
  /** By the name of the level's file, without its number. Only levels that have been won are here. */
  levels: Record<string, Feat>;
  /** Metres. */
  endless: number;
  /** The last day a party was crashed, how that went, and how many days there have been. */
  daily: Feat & { day: string; days: number };
  /** The same for weeks. `week` is the Monday it started on. */
  weekly: Feat & { week: string; weeks: number };
}

export const newSave = (): Save => ({
  version: VERSION,
  coins: 0,
  upgrades: { crew: 0, power: 0, rate: 0, coins: 0 },
  leader: 'hat',
  levels: {},
  endless: 0,
  daily: { day: '', stars: 0, best: 0, days: 0 },
  weekly: { week: '', stars: 0, best: 0, weeks: 0 },
});

/** The levels as they were up to 0.4.0, which kept only the place in this list. */
const FIRST_LEVELS = ['the-driveway', 'skate-night', 'pop', 'members-only', 'lawn-care', 'pinata-party', 'say-cheese', 'laser-show', 'champagne-reception', 'full-house'];

type Loose = Record<string, unknown>;

/** Each turns a save of that version into one of the next. */
const STEPS: Record<number, (old: Loose) => Loose> = {
  /** Up to 0.4.0 there was only `level`: how many had been won in a row. Those get the coins they would have brought. */
  1: ({ level }) => {
    const won = FIRST_LEVELS.slice(0, whole(level, FIRST_LEVELS.length));
    return { coins: won.length * 60, levels: Object.fromEntries(won.map((id) => [id, { stars: 1, best: 1 }])) };
  },
  /** Up to 0.8.0 there were no parties for a week. `tidy` adds that nobody has been to one. */
  2: (old) => old,
};

function whole(value: unknown, most = 1e9): number {
  const number = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : 0;
  return Math.min(most, Math.max(0, number));
}
const loose = (value: unknown): Loose => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Loose) : {});

const isDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value);

/** Makes sure that everything is there and makes sense, whatever has happened to it. */
function tidy(data: Loose): Save {
  const save = newSave();
  save.coins = whole(data.coins);
  for (const name of UPGRADE_NAMES) save.upgrades[name] = whole(loose(data.upgrades)[name], UPGRADES[name].most);
  for (const [id, value] of Object.entries(loose(data.levels))) {
    const { stars, best } = loose(value);
    if (/^[a-z0-9-]{1,40}$/.test(id) && whole(stars) > 0) save.levels[id] = { stars: whole(stars, 3), best: whole(best) };
  }
  save.endless = whole(data.endless);
  const { day, stars, best, days } = loose(data.daily);
  if (isDate(day)) save.daily = { day, stars: whole(stars, 3), best: whole(best), days: whole(days) };
  const { week, weeks, ...feat } = loose(data.weekly);
  if (isDate(week)) save.weekly = { week, stars: whole(feat.stars, 3), best: whole(feat.best), weeks: whole(weeks) };
  const leader = LEADER_NAMES.find((name) => name === data.leader);
  if (leader && LEADERS[leader].stars <= starsIn(save)) save.leader = leader;
  return save;
}

/** All stars, or those of some levels. */
export const starsIn = ({ levels }: Save, ids = Object.keys(levels)): number => ids.reduce((sum, id) => sum + (levels[id]?.stars ?? 0), 0);

/** Marks our files, so that no other can be mistaken for one. */
const GAME = 'Gatecrasher';

export const toText = (save: Save): string => JSON.stringify({ game: GAME, ...save });

export type Read = { save: Save } | { problem: 'broken' | 'newer' };

/** Reads what `toText` wrote, in this version or any before it. */
export function fromText(text: string): Read {
  let data: Loose;
  try {
    data = loose(JSON.parse(text));
  } catch {
    return { problem: 'broken' };
  }
  let version = whole(data.version);
  if (data.game !== GAME || version < 1) return { problem: 'broken' };
  if (version > VERSION) return { problem: 'newer' };
  for (; version < VERSION; version++) data = STEPS[version](data);
  return { save: tidy(data) };
}
