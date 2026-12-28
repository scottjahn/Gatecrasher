/** What a normal player brings along to a level, by what `npm run economy` says people have bought by then. */
import { LEADER_NAMES, LEADERS } from '../src/progress/leaders.ts';
import { perksOf } from '../src/progress/upgrades.ts';
import { NO_PERKS, type Perks } from '../src/sim/perks.ts';

/** The levels of the first world have to be fair for those who buy nothing. */
const WITHOUT = 10;
/** Upgrades at the level after that, and more for each one further on. */
const FIRST = 13;
const MORE = 0.78;

/** `number` is that of the level, from 1 on. */
export function usualPerks(number: number): Readonly<Perks> {
  if (number <= WITHOUT) return NO_PERKS;
  const all = Math.round(FIRST + (number - WITHOUT - 1) * MORE);
  // Always the cheapest one, so they stay about even.
  const [crew, power, rate, coins] = [0, 1, 2, 3].map((later) => Math.min(10, Math.ceil((all - later) / 4)));
  return perksOf({ crew, power, rate, coins }, LEADERS[LEADER_NAMES[number < 16 ? 4 : 5]].perks);
}
