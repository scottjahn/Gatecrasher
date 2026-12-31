/** One party for each week, the same for everyone, with a twist that asks for another way of playing. */
import { addSection, between, deal, FIRST, type Hazard, health, nothing, pick, PRIZE_WEAPONS, type RowKind, SECTION, sortByPlace, whole } from './chanceParties.ts';
import type { Level, WorldName } from './level.ts';
import { next, type Rng } from './rng.ts';
import { type BossKind, BOSSES, type GuardKind, LANE_WIDTH, type WeaponName } from './rules.ts';

export interface Twist {
  name: string;
  /** Says what is different, before the start and on the map. */
  tip: string;
  world: WorldName;
  boss: BossKind;
  /** What the crew throws from the start. */
  weapon?: WeaponName;
  /** What there is to choose from on the way. */
  rows: readonly RowKind[];
  specials: readonly GuardKind[];
  hazards: readonly Hazard[];
  /** How many hits guards and the boss take, next to those of a party for a day. Found with `npm run bots -- week`. */
  hits: number;
  door: number;
  /** The part of the crew that is expected at the end which brings two stars, and three. */
  stars: [number, number];
  /** Which of all the ways it can be laid out are played, one each time it comes round. `npm run weeks` finds fair ones. */
  layouts: readonly number[];
  /** What is different once everything has been laid out. */
  change?: (level: Level, rng: Rng) => void;
}

const ANY_ROW: readonly RowKind[] = ['trade', 'double', 'faster', 'locked', 'mystery', 'weapon', 'trap'];
const NO_WEAPONS = ANY_ROW.filter((kind) => kind !== 'weapon');

/** They come round one after the other. A new one, or another order, gives players with the old version another party. */
export const TWISTS: readonly Twist[] = [
  {
    name: 'Roller disco',
    tip: 'Everyone is on skates tonight.',
    world: 'club',
    boss: 'dj',
    rows: ANY_ROW,
    specials: ['doorman'],
    hazards: ['speaker'],
    hits: 0.62,
    door: 0.85,
    stars: [0.7, 1.25],
    layouts: [47, 30, 1, 11, 60, 13],
    change({ hordes }) {
      for (const horde of hordes) {
        if (horde.kind !== 'bouncer') continue;
        horde.kind = 'runner';
        horde.guards = whole(horde.guards * 0.7);
      }
    },
  },
  {
    name: 'Food fight',
    tip: 'Nothing but cake. Aim for the thick of it.',
    world: 'backyard',
    boss: 'dad',
    weapon: 'cake',
    rows: NO_WEAPONS,
    specials: ['doorman', 'runner'],
    hazards: ['sprinkler', 'crate'],
    hits: 1,
    door: 1,
    stars: [1.1, 1.5],
    layouts: [52, 58, 18, 22, 23, 44],
  },
  {
    name: 'Hurricane party',
    tip: 'Mind the wind. It turns.',
    world: 'yacht',
    boss: 'captain',
    rows: ANY_ROW,
    specials: ['runner', 'doorman'],
    hazards: ['speaker', 'crate'],
    hits: 1.25,
    door: 1.2,
    stars: [0.65, 1.2],
    layouts: [33, 15, 16, 10, 37, 1],
    change(level) {
      level.wind = { reach: 5, seconds: 9 };
    },
  },
  {
    name: 'Masquerade',
    tip: 'Friends in masks everywhere. Hold your fire.',
    world: 'mansion',
    boss: 'host',
    rows: ANY_ROW,
    specials: ['doorman', 'photographer'],
    hazards: ['speaker'],
    hits: 0.9,
    door: 0.85,
    stars: [0.6, 1.25],
    layouts: [17, 39, 16, 1, 48, 10],
    change({ hordes }, rng) {
      for (const { kind, at, x, guards, health: hits, strong } of [...hordes]) {
        if (kind !== 'bouncer') continue;
        const side = x ? -Math.sign(x) : pick(rng, [-1, 1]);
        // In front of the guards, on the side where there is room to fetch them.
        hordes.push({ at: at - 7, kind: 'guest', guards: whole(guards * 0.22), health: health(hits * 0.5), x: side * 2.4, width: 1.8, ...(strong && { strong }) });
      }
    },
  },
  {
    name: 'Piñata factory',
    tip: 'One goes off, and they all do.',
    world: 'backyard',
    boss: 'security',
    rows: ANY_ROW,
    specials: ['pinata'],
    hazards: ['tower', 'crate'],
    hits: 2.6,
    door: 1.9,
    stars: [1.25, 1.65],
    layouts: [13, 41, 22, 23, 25, 50],
    change({ hordes }) {
      for (const horde of hordes) if (horde.kind === 'pinata') Object.assign(horde, { guards: whole(horde.guards * 2, 3), health: health(horde.health * 0.6) });
    },
  },
  {
    name: 'In the spotlight',
    tip: 'Security is tough. Stay in the light.',
    world: 'club',
    boss: 'dj',
    rows: ANY_ROW,
    specials: ['doorman', 'runner'],
    hazards: ['speaker'],
    hits: 1.4,
    door: 1,
    stars: [0.75, 1.5],
    layouts: [60, 13, 1, 2, 30, 29],
    change({ rows, lights }, rng) {
      for (const { at } of rows) lights.push({ at: at + 5, long: 47, x: 0, reach: Number(between(rng, 1.8, 2.6).toFixed(1)), seconds: Number(between(rng, 7.5, 9.5).toFixed(1)) });
    },
  },
  {
    name: 'Merry-go-round',
    tip: 'No gate stands still.',
    world: 'yacht',
    boss: 'captain',
    rows: ['trade', 'double', 'faster', 'weapon', 'trap'],
    specials: ['runner', 'pinata'],
    hazards: ['speaker'],
    hits: 1,
    door: 1,
    stars: [0.7, 1.25],
    layouts: [19, 29, 43, 30, 58, 23],
    change({ rows }, rng) {
      for (const row of rows) row.slides = Number(between(rng, 5.6, 7.6).toFixed(1));
    },
  },
  {
    name: 'Heavyweights',
    tip: 'Few guards, but each grabs five.',
    world: 'mansion',
    boss: 'security',
    rows: ANY_ROW,
    specials: ['photographer', 'pinata'],
    hazards: ['tower', 'speaker'],
    hits: 1.15,
    door: 1.05,
    stars: [0.75, 1.35],
    layouts: [115, 168, 171, 56, 167, 63],
    change({ hordes }) {
      for (const horde of hordes) {
        if (horde.kind !== 'bouncer') continue;
        const { guards, health: hits, strong = 1 } = horde;
        horde.guards = whole(guards / 5, 2);
        horde.health = health((guards * hits) / horde.guards);
        horde.strong = strong * 5;
      }
    },
  },
  {
    name: 'Lucky dip',
    tip: 'No gate says what it does. Shoot to find out.',
    world: 'backyard',
    boss: 'dad',
    rows: ['trade', 'mystery', 'double', 'trap', 'weapon'],
    specials: ['doorman', 'pinata'],
    hazards: ['sprinkler', 'crate'],
    hits: 0.65,
    door: 0.7,
    stars: [0.85, 1.2],
    layouts: [34, 19, 4, 50, 43, 7],
    change({ rows }) {
      // Fewer shots than it takes for the prizes that are hidden on other days, because here it is every gate.
      for (const { gates } of rows) for (const gate of gates) if (gate) gate.hidden = whole((gate.hidden ?? 100) * 0.4);
    },
  },
  {
    name: 'Red carpet',
    tip: 'Smile! Or better, step aside.',
    world: 'mansion',
    boss: 'host',
    rows: ANY_ROW,
    specials: ['photographer'],
    hazards: ['speaker', 'tower'],
    hits: 0.7,
    door: 0.7,
    stars: [0.65, 1.25],
    layouts: [42, 55, 16, 39, 37, 40],
    change({ hordes }) {
      // One on either side, so that there is always somewhere to look out for.
      for (const { kind, at, x, health: hits } of [...hordes]) {
        if (kind !== 'photographer') continue;
        const width = LANE_WIDTH / 2;
        hordes.push({ at: at - 16, kind, guards: 2, health: hits, x, width });
      }
    },
  },
];

const SECTIONS = 6;
const CREW = 12;
/** As for a day. */
const GROWS = 1.42;
const HITS = 11.5;
const BOSS = 72;

/** A week is played for seven days, so its layout is one that has been found fair, and not left to chance like that of a day. */
export function weeklyLevel(week: number): Level {
  const twist = TWISTS[week % TWISTS.length];
  return twistLevel(twist, twist.layouts[Math.floor(week / TWISTS.length) % twist.layouts.length]);
}

export function twistLevel(twist: Twist, seed: number): Level {
  const rng: Rng = { state: seed };
  const level: Level = { ...nothing(twist.name, CREW, seed), world: twist.world, tip: twist.tip, ...(twist.weapon && { weapon: twist.weapon }) };
  const rows: RowKind[] = [];
  const specials: GuardKind[] = [];
  const hazards: Hazard[] = [];
  let crew = CREW;
  for (let i = 0; i < SECTIONS; i++) {
    const kind = i === 0 ? 'trade' : deal(rng, rows, twist.rows);
    const special = i > 0 ? deal(rng, specials, twist.specials) : null;
    const hazard = i > 0 && next(rng) < 0.6 ? deal(rng, hazards, twist.hazards) : null;
    addSection(level, rng, FIRST + i * SECTION, crew, crew * HITS * twist.hits * (0.8 + i * 0.12), kind, special, hazard, PRIZE_WEAPONS);
    crew *= GROWS;
  }
  twist.change?.(level, rng);
  // Those who whistle are harder to hit, because runners get in the way.
  const calls = BOSSES[twist.boss].angry.includes('call');
  level.boss = { kind: twist.boss, at: FIRST + SECTIONS * SECTION + 30, health: whole((crew * BOSS * twist.door * (calls ? 0.6 : 1)) / 100) * 100, ...(calls && { calls: { guards: 12, health: health(crew / 8) } }) };
  level.stars = [whole(crew * twist.stars[0]), whole(crew * twist.stars[1])];
  return sortByPlace(level);
}
