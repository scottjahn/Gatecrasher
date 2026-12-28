/** What coins buy, for good. */
import { NO_PERKS, type Perks } from '../sim/perks.ts';

export type UpgradeName = 'crew' | 'power' | 'rate' | 'coins';

export interface Upgrade {
  /** How often it can be bought, and what each time adds: members, or parts of the usual. */
  most: number;
  adds: number;
}

export const UPGRADES: Record<UpgradeName, Upgrade> = {
  crew: { most: 10, adds: 1 },
  power: { most: 10, adds: 0.05 },
  rate: { most: 10, adds: 0.04 },
  coins: { most: 10, adds: 0.1 },
};
export const UPGRADE_NAMES = Object.keys(UPGRADES) as UpgradeName[];
/** How many times each has been bought. */
export type Bought = Record<UpgradeName, number>;

const FIRST_COST = 80;
const COSTS_MORE = 1.45;

/** What the next one costs, in coins, or `null` when there are no more. */
export function costOf(name: UpgradeName, bought: Bought): number | null {
  const have = bought[name];
  return have >= UPGRADES[name].most ? null : Math.round((FIRST_COST * COSTS_MORE ** have) / 5) * 5;
}

/** Everything a crew brings along. `leader` is what comes with whoever leads it. */
export function perksOf(bought: Bought, leader: Partial<Perks>): Perks {
  const all = { ...NO_PERKS, ...leader };
  all.crew += bought.crew * UPGRADES.crew.adds;
  all.power *= 1 + bought.power * UPGRADES.power.adds;
  all.rate *= 1 + bought.rate * UPGRADES.rate.adds;
  return all;
}

export const coinBonus = ({ coins }: Bought): number => 1 + coins * UPGRADES.coins.adds;
