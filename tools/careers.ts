/** Whole careers: players made of code start with an empty save, play one level after the other, and spend their coins. */
import { LEADERS } from '../src/progress/leaders.ts';
import { isFair, settle, type Occasion } from '../src/progress/rewards.ts';
import { newSave, starsIn } from '../src/progress/save.ts';
import { costOf, perksOf, UPGRADE_NAMES } from '../src/progress/upgrades.ts';
import { dailyLevel } from '../src/sim/chanceParties.ts';
import { weeklyLevel } from '../src/sim/weeklyParties.ts';
import type { Level } from '../src/sim/level.ts';
import { BOSS_STOP } from '../src/sim/rules.ts';
import { play, PLAYERS, type PlayerName } from './bots.ts';
import { levelIds, readLevels } from './levels.ts';
import { doAll, work } from './pool.ts';

export interface Career {
  /** Runs it took to win each level, and the stars at the first win. */
  tries: number[];
  stars: number[];
  /** After how many runs in all, and minutes of play, the last level was won. */
  runs: number;
  minutes: number;
  /** The run after which each upgrade was bought. */
  bought: number[];
  /** Upgrades and stars at the end of the last level. */
  upgrades: number;
  allStars: number;
}

export interface CareerJob {
  player: PlayerName;
  seed: number;
  /** How many levels to play, if not all. */
  upTo?: number;
  /** Whether to go on until everything is bought. */
  toTheEnd?: boolean;
  /** Buys nothing, to see what upgrades are worth. */
  thrifty?: boolean;
}

/** Nobody goes on for longer than this. */
const MOST_TRIES = 40;
const MOST_RUNS = 400;

function live({ player, seed, upTo, toTheEnd, thrifty }: CareerJob): Career {
  const levels = readLevels().slice(0, upTo);
  const ids = levelIds();
  const save = newSave();
  const career: Career = { tries: [], stars: [], runs: 0, minutes: 0, bought: [], upgrades: 0, allStars: 0 };
  let runs = 0;
  let minutes = 0;

  const once = (level: Level, occasion: Occasion): number => {
    runs += 1;
    const chance = seed * 1000 + runs;
    const { won, crew, walked, beaten, seconds } = play(level, chance, PLAYERS[player](chance), isFair(occasion) ? undefined : perksOf(save.upgrades, LEADERS[save.leader].perks));
    minutes += seconds / 60;
    const reward = settle(save, occasion, { won, crew, walked, beaten, way: Math.min(1, walked / (level.boss.at - BOSS_STOP)) }, level.stars);
    if (reward.joined) save.leader = reward.joined;
    // Always buys what is cheapest, as most people do.
    while (!thrifty) {
      const [next] = UPGRADE_NAMES.map((name) => ({ name, cost: costOf(name, save.upgrades) ?? Infinity })).sort((a, b) => a.cost - b.cost);
      if (next.cost > save.coins) break;
      save.coins -= next.cost;
      save.upgrades[next.name] += 1;
      career.bought.push(runs);
    }
    return reward.stars;
  };

  levels.forEach((level, i) => {
    let stars = 0;
    let tries = 0;
    for (; !stars && tries < MOST_TRIES; tries++) stars = once(level, { kind: 'level', id: ids[i], number: i + 1 });
    career.tries.push(stars ? tries : Infinity);
    career.stars.push(stars);
  });
  career.runs = runs;
  career.minutes = minutes;
  career.upgrades = career.bought.length;
  career.allStars = starsIn(save);
  const more = () => UPGRADE_NAMES.some((name) => costOf(name, save.upgrades) !== null);
  // After that, today's party and this week's now and then, and the level with the fewest stars.
  while (toTheEnd && more() && runs < MOST_RUNS) {
    if (runs % 40 === 0) {
      once(weeklyLevel(seed + runs / 40), { kind: 'weekly', id: `week ${runs}` });
    } else if (runs % 6 === 0) {
      once(dailyLevel(seed * 77 + runs), { kind: 'daily', id: `day ${runs}` });
    } else {
      const fewest = Math.min(...ids.map((id) => save.levels[id]?.stars ?? 0));
      const open = ids.flatMap((id, i) => ((save.levels[id]?.stars ?? 0) === fewest ? [i] : []));
      const i = open[runs % open.length];
      once(levels[i], { kind: 'level', id: ids[i], number: i + 1 });
    }
  }
  return career;
}

export const liveAll = (jobs: CareerJob[]): Promise<Career[]> => doAll(import.meta.url, jobs, ({ toTheEnd }) => !!toTheEnd);

work(live);
