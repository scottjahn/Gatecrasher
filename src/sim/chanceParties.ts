/**
 * Parties laid out by chance: one for each day, which is the same for everyone, and one that never ends. Those for a week
 * are in `weeklyParties.ts`, and made of the same parts.
 */
import type { GateRow, GateSpec, Level, WorldName } from './level.ts';
import { next, type Rng } from './rng.ts';
import { BOSS_STOP, type GuardKind, LANE_WIDTH, MOST_CREW, type WeaponName } from './rules.ts';

/** Metres from one row of gates to the next, to the guards behind it, and to what stands in between. */
export const SECTION = 56;
const TO_GUARDS = 29;
const TO_HAZARD = 15;
export const FIRST = 42;
const MOST_IN_HORDE = 130;

export const whole = (value: number, least = 1) => Math.max(least, Math.round(value));
/** Health in halves while it is small, as in the levels that are written by hand. */
export const health = (value: number) => (value < 5 ? Math.max(1, Math.round(value * 2) / 2) : Math.round(value));

export const between = (rng: Rng, from: number, to: number) => from + next(rng) * (to - from);
export const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(next(rng) * list.length)];
/** Takes one out of the list, and fills the list again when it is empty. So everything has its turn. */
export function deal<T>(rng: Rng, deck: T[], all: readonly T[]): T {
  if (!deck.length) deck.push(...all);
  return deck.splice(Math.floor(next(rng) * deck.length), 1)[0];
}

export type Hazard = 'speaker' | 'sprinkler' | 'tower' | 'crate';
export type RowKind = 'trade' | 'double' | 'faster' | 'locked' | 'mystery' | 'weapon' | 'trap';

const ROWS: readonly RowKind[] = ['trade', 'double', 'faster', 'locked', 'mystery', 'weapon', 'trap'];
export const PRIZE_WEAPONS: readonly WeaponName[] = ['popper', 'cake', 'laser'];
const SPECIALS: readonly GuardKind[] = ['runner', 'doorman', 'pinata', 'photographer'];
const HAZARDS: readonly Hazard[] = ['speaker', 'sprinkler', 'tower', 'crate'];

/** What there is to choose from on the way. */
interface Theme {
  weapons: readonly WeaponName[];
  specials: readonly GuardKind[];
  hazards: readonly Hazard[];
}

/**
 * Two gates for a crew that has about `crew` members by then. A pair always leaves something to decide. `gain` is how much
 * gates give, next to those of a party for a day.
 */
function gatesFor(rng: Rng, kind: RowKind, crew: number, weapons: readonly WeaponName[], gain: number): GateRow['gates'] {
  // The most shots such a crew can spend on a gate before it is there.
  const shots = Math.min(40, crew) * 15;
  const rise = Math.max(1, Math.round((crew * gain) / 60));
  const add = (part: number, cost: number): GateSpec => ({ kind: 'add', value: part < 0 ? -whole(-part * crew) : whole(part * crew, 2), cost, ...(rise > 1 && { rise }) });
  const good = add(between(rng, 0.2, 0.34) * gain, 14);
  if (kind === 'trade') return [good, add(-between(rng, 0.3, 0.7), 9)];
  if (kind === 'double') return [{ kind: 'times', value: 1, cost: whole((shots * between(rng, 0.62, 0.8)) / Math.sqrt(gain)) }, good];
  if (kind === 'faster') return [{ kind: 'rate', value: pick(rng, [5, 10, 15]), cost: 8 }, good];
  if (kind === 'locked') {
    const lock = whole(shots * between(rng, 0.6, 0.8));
    if (gain === 1) return [{ kind: 'times', value: 2, lock }, good];
    return [{ kind: 'add', value: whole(crew * gain), lock }, good];
  }
  if (kind === 'mystery') {
    const { cost: _, ...prize } = add(between(rng, 0.5, 0.8) * gain, 1);
    const { cost: __, ...trap } = add(-between(rng, 0.25, 0.5), 1);
    const hidden = whole(shots * 0.25);
    return [{ ...prize, hidden }, { ...trap, hidden }];
  }
  if (kind === 'weapon') return [{ kind: 'weapon', weapon: pick(rng, weapons) }, good];
  return [add(-between(rng, 0.7, 1), 7), { kind: 'times', value: 0, cost: whole(shots * between(rng, 0.5, 0.65)) }];
}

/** Adds a row of gates at `at`, and what comes behind it. `hits` is the health of all guards together. */
export function addSection(level: Level, rng: Rng, at: number, crew: number, hits: number, kind: RowKind, special: GuardKind | null, hazard: Hazard | null, weapons: readonly WeaponName[], gain = 1): void {
  const slides = kind !== 'mystery' && kind !== 'locked' && next(rng) < 0.22;
  level.rows.push({ at, gates: gatesFor(rng, kind, crew, weapons, gain), ...(slides && { slides: whole(between(rng, 6.6, 9.4)) }) });

  const place = pick(rng, [-1.6, 0, 1.6]);
  const guards = at + TO_GUARDS;
  const many = Math.min(MOST_IN_HORDE, whole(9 + crew * 0.8));
  // So many fit on the lane. For a bigger crew each has to count for more.
  const strong = Math.max(1, Math.round((crew * 0.8) / MOST_IN_HORDE));
  const width = Math.min(LANE_WIDTH - Math.abs(place) * 2 - 0.6, 2.6 + Math.sqrt(many) * 0.42);
  level.hordes.push({ at: guards, kind: 'bouncer', guards: many, health: health((hits * (special ? 0.72 : 1)) / many), x: place, width: Number(width.toFixed(1)), ...(strong > 1 && { strong }) });
  if (special) {
    const [count, share, away] = {
      runner: [Math.min(60, 6 + many * 0.3), 0.28, 8],
      doorman: [Math.min(14, 2 + many * 0.08), 0.12, -2],
      pinata: [Math.min(7, 1 + many * 0.05), 0.08, 3],
      photographer: [Math.min(3, 1 + many * 0.02), 0.05, 7],
      bouncer: [1, 0, 0],
      guest: [1, 0, 0],
    }[special];
    const guardsThere = whole(count);
    level.hordes.push({ at: guards + away, kind: special, guards: guardsThere, health: health((hits * share) / guardsThere), x: special === 'doorman' ? place : 0, width: special === 'doorman' ? 4 : 5, ...(strong > 1 && { strong }) });
  }

  const there = at + TO_HAZARD;
  const side = place ? -Math.sign(place) : pick(rng, [-1, 1]);
  if (hazard === 'speaker') level.hazards.push({ at: there, kind: 'speaker', x: 0, reach: 3, seconds: Number(between(rng, 4, 5.4).toFixed(1)) });
  else if (hazard === 'sprinkler') level.hazards.push({ at: there, kind: 'sprinkler', x: side * 2.3, seconds: Number(between(rng, 3, 4).toFixed(1)) });
  // In front of the guards, so that it can fall on them.
  else if (hazard === 'tower') level.hazards.push({ at: guards - 7, kind: 'tower', x: place, health: whole(crew * 4) });
  else if (hazard === 'crate') level.crates.push({ at: there + 3, x: side * 2.4, health: whole(crew * 3.4), gives: { kind: 'add', value: whole(crew * 0.4 * gain, 3) } });
}

/** Where they can be. The moon is kept for those who get there. */
const PLACES: readonly WorldName[] = ['backyard', 'club', 'yacht', 'mansion'];

/** Every seed has its own place too. Only the look of it depends on that. */
export const nothing = (name: string, crew: number, seed: number): Level => ({ name, world: PLACES[(seed >>> 0) % PLACES.length], crew, rows: [], hordes: [], hazards: [], crates: [], lights: [], boss: { kind: 'dad', at: 0, health: 1 } });

export function sortByPlace(level: Level): Level {
  for (const list of [level.hordes, level.hazards, level.crates]) list.sort((a, b) => a.at - b.at);
  return level;
}

/** Short enough that any two of them fit on the screen. */
const KINDS = ['soggy', 'secret', 'posh', 'loud', 'awkward', 'wild', 'fancy', 'sleepy', 'crowded', 'rushed', 'serious', 'haunted'];
const OCCASIONS = ['barbecue', 'birthday', 'reunion', 'housewarming', 'quiz night', 'garden party', 'karaoke', 'book club', 'bake sale', 'disco', 'leaving do', 'wedding'];

const SECTIONS = 6;
const DAILY_CREW = 12;
/** How much bigger the crew of an ordinary player is after each section, and how many hits the guards then take for each member. */
const DAILY_GROWS = 1.42;
const DAILY_HITS = 11.5;
const DAILY_BOSS = 72;

/** The party for a day. The same seed always gives the same one. */
export function dailyLevel(seed: number): Level {
  const rng: Rng = { state: seed };
  const level = nothing(`The ${pick(rng, KINDS)} ${pick(rng, OCCASIONS)}`, DAILY_CREW, seed);
  // Every day has a taste of its own: one weapon, two kinds of guests to avoid, and one or two hazards.
  const taste = <T>(all: readonly T[], many: number): T[] => {
    const deck: T[] = [];
    return Array.from({ length: many }, () => deal(rng, deck, all));
  };
  const theme: Theme = { weapons: taste(PRIZE_WEAPONS, 1), specials: taste(SPECIALS, 2), hazards: taste(HAZARDS, 2) };
  const rows: RowKind[] = [];
  let crew = DAILY_CREW;
  for (let i = 0; i < SECTIONS; i++) {
    const kind = i === 0 ? pick(rng, ['trade', 'faster', 'weapon'] as const) : deal(rng, rows, ROWS);
    const special = i > 0 && next(rng) < 0.7 ? pick(rng, theme.specials) : null;
    const hazard = next(rng) < 0.65 ? pick(rng, theme.hazards) : null;
    addSection(level, rng, FIRST + i * SECTION, crew, crew * DAILY_HITS * (0.8 + i * 0.12), kind, special, hazard, theme.weapons);
    crew *= DAILY_GROWS;
  }
  const kind = pick(rng, ['dad', 'security'] as const);
  // The one who whistles is harder to hit, because runners get in the way.
  const boss = whole((crew * DAILY_BOSS * (kind === 'dad' ? 1 : 0.6)) / 100) * 100;
  level.boss = { kind, at: FIRST + SECTIONS * SECTION + 30, health: boss, ...(kind === 'security' && { calls: { guards: 12, health: health(crew / 8) } }) };
  level.stars = [whole(crew * 0.65), whole(crew * 1.25)];
  return sortByPlace(level);
}

const ENDLESS_CREW = 12;
/** Gates give less than on other days, because there are so many. */
const ENDLESS_GAIN = 0.7;
/** As for a day, and how much harder the guards get with each section. */
const ENDLESS_GROWS = 1.3;
const ENDLESS_HITS = 14;
const ENDLESS_HARDER = 1.14;
/** Long enough that nobody gets to the end of it: ten minutes. */
const ENDLESS_SECTIONS = 64;

/** The party that never ends. It gets harder until the crew is thrown out. */
export function endlessLevel(seed: number): Level {
  const rng: Rng = { state: seed };
  const level = { ...nothing('Endless party', ENDLESS_CREW, seed), endless: true };
  const decks = { rows: [] as RowKind[], specials: [] as GuardKind[], hazards: [] as Hazard[] };
  let crew = ENDLESS_CREW;
  for (let i = 0; i < ENDLESS_SECTIONS; i++) {
    const kind = i === 0 ? 'trade' : deal(rng, decks.rows, ROWS);
    // One new thing after the other.
    const special = i > 1 && next(rng) < 0.8 ? deal(rng, decks.specials, SPECIALS.slice(0, i)) : null;
    const hazard = i > 0 && next(rng) < 0.7 ? deal(rng, decks.hazards, HAZARDS) : null;
    addSection(level, rng, FIRST + i * SECTION, crew, crew * ENDLESS_HITS * ENDLESS_HARDER ** i, kind, special, hazard, PRIZE_WEAPONS, ENDLESS_GAIN);
    crew = Math.min(MOST_CREW, crew * ENDLESS_GROWS);
  }
  level.boss = { kind: 'security', at: FIRST + ENDLESS_SECTIONS * SECTION + BOSS_STOP, health: crew * 1000 };
  return sortByPlace(level);
}
