/** What a crew brings along from outside: upgrades, and whoever leads it. */
export interface Perks {
  /** Members more at the start. */
  crew: number;
  /** Times as hard, and as often, as usual that it throws. */
  power: number;
  rate: number;
  /** Times as much that shots do to bosses, crates and towers, and to gates. */
  heavy: number;
  charge: number;
  /** The part of the usual that guards, hazards and a boss's blows take. */
  guards: number;
  hazards: number;
  blows: number;
}

export const NO_PERKS: Readonly<Perks> = { crew: 0, power: 1, rate: 1, heavy: 1, charge: 1, guards: 1, hazards: 1, blows: 1 };
