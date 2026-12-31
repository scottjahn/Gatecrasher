/** What a run brings: stars, coins and records. */
import { LEADER_NAMES, LEADERS, type LeaderName } from './leaders.ts';
import { starsIn, type Feat, type Save } from './save.ts';
import { coinBonus } from './upgrades.ts';

/** What was played. `id` is the name of a level, the day, or the Monday of the week. */
export type Occasion = { kind: 'level'; id: string; number: number } | { kind: 'daily' | 'weekly'; id: string } | { kind: 'endless' };

/** Whether it is the same for everyone, so that nobody can bring upgrades or a leader. */
export const isFair = ({ kind }: Occasion): boolean => kind === 'daily' || kind === 'weekly';

/** How it went. `way` is the part of the way to the door, from 0 to 1. */
export interface Outcome {
  won: boolean;
  /** The crew at the end, how many metres it came, and the guards it knocked out. */
  crew: number;
  walked: number;
  way: number;
  beaten: number;
}

export interface Reward {
  stars: number;
  /** Stars that were not there before. */
  newStars: number;
  coins: number;
  /** Whether it went better than ever before. The first time does not count as a record. */
  record: boolean;
  /** Whoever has just been won over. */
  joined: LeaderName | null;
}

const PER_GUARD = 0.2;
const FOR_THE_WAY = 10;
const FOR_WINNING = 25;
/** More for each level further on. */
const PER_LEVEL = 3;
const PER_NEW_STAR = 15;
const FOR_THE_DAY = 100;
const FOR_THE_WEEK = 250;
const PER_METRE = 0.03;

/** One for getting in, and more for getting in with many. */
export const starsFor = ({ won, crew }: Pick<Outcome, 'won' | 'crew'>, goals: [number, number] = [Infinity, Infinity]): number =>
  won ? 1 + goals.filter((goal) => crew >= goal).length : 0;

/** Writes down what a run has brought. */
export function settle(save: Save, occasion: Occasion, outcome: Outcome, goals?: [number, number]): Reward {
  const { won, crew, walked, way, beaten } = outcome;
  const stars = starsFor(outcome, goals);
  const starsBefore = starsIn(save);
  let coins = beaten * PER_GUARD;
  let newStars = 0;
  let record = false;

  const improve = (before: Feat): Feat => {
    record = won && before.best > 0 && crew > before.best;
    newStars = Math.max(0, stars - before.stars);
    return { stars: Math.max(before.stars, stars), best: Math.max(before.best, won ? crew : 0) };
  };
  if (occasion.kind === 'endless') {
    const metres = Math.floor(walked);
    record = save.endless > 0 && metres > save.endless;
    save.endless = Math.max(save.endless, metres);
    coins += metres * PER_METRE;
  } else {
    coins += way * FOR_THE_WAY + (won ? FOR_WINNING : 0);
    if (occasion.kind === 'level') {
      if (won) {
        coins += occasion.number * PER_LEVEL;
        save.levels[occasion.id] = improve(save.levels[occasion.id] ?? { stars: 0, best: 0 });
        coins += newStars * PER_NEW_STAR;
      }
    } else if (won && occasion.kind === 'daily') {
      const { day, days } = save.daily;
      const today = day === occasion.id;
      if (!today) coins += FOR_THE_DAY;
      save.daily = { ...improve(today ? save.daily : { stars: 0, best: 0 }), day: occasion.id, days: today ? days : days + 1 };
    } else if (won) {
      const { week, weeks } = save.weekly;
      const thisWeek = week === occasion.id;
      if (!thisWeek) coins += FOR_THE_WEEK;
      save.weekly = { ...improve(thisWeek ? save.weekly : { stars: 0, best: 0 }), week: occasion.id, weeks: thisWeek ? weeks : weeks + 1 };
    }
  }
  const paid = Math.max(1, Math.round(coins * coinBonus(save.upgrades)));
  save.coins += paid;
  const starsNow = starsIn(save);
  const joined = LEADER_NAMES.findLast((name) => LEADERS[name].stars > starsBefore && LEADERS[name].stars <= starsNow) ?? null;
  return { stars, newStars, coins: paid, record, joined };
}
