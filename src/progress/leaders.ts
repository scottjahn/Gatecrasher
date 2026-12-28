/** Who can lead the crew. Each makes a small difference, and half of the crew comes dressed the same. */
import type { Perks } from '../sim/perks.ts';

export type LeaderName = 'hat' | 'banana' | 'cone' | 'duck' | 'shark' | 'robot';

export interface Leader {
  /** Stars it takes to win them over. */
  stars: number;
  perks: Partial<Perks>;
}

export const LEADERS: Record<LeaderName, Leader> = {
  hat: { stars: 0, perks: { crew: 2 } },
  banana: { stars: 4, perks: { guards: 0.75 } },
  cone: { stars: 8, perks: { hazards: 0.5 } },
  duck: { stars: 13, perks: { blows: 0.75 } },
  shark: { stars: 18, perks: { heavy: 1.12 } },
  robot: { stars: 24, perks: { charge: 1.1 } },
};
export const LEADER_NAMES = Object.keys(LEADERS) as LeaderName[];
