/** What things are called on screen. */
import { LEADERS, type LeaderName } from './progress/leaders.ts';
import { UPGRADES, type UpgradeName } from './progress/upgrades.ts';
import type { BossKind, WeaponName } from './sim/rules.ts';

export const WEAPON_NAMES: Record<WeaponName, string> = {
  confetti: 'Confetti cannon',
  popper: 'Party popper',
  cake: 'Cake launcher',
  laser: 'Disco laser',
};

/** Short enough for a gate, and for the line over the run. */
export const WEAPON_WORDS: Record<WeaponName, string> = { confetti: 'Confetti', popper: 'Popper', cake: 'Cake', laser: 'Laser' };

export const BOSS_NAMES: Record<BossKind, string> = { dad: 'Angry Dad', security: 'Head of Security' };

export const LEADER_WORDS: Record<LeaderName, string> = { hat: 'Party hat', banana: 'Banana', cone: 'Traffic cone', duck: 'Rubber duck', shark: 'Shark', robot: 'Robot' };

const percent = (part: number) => `${Math.round(part * 100)}%`;

/** What a leader does for the crew. */
export function leaderLine(name: LeaderName): string {
  const { crew, guards, hazards, blows, heavy, charge } = LEADERS[name].perks;
  if (crew) return `Brings ${crew} more friends`;
  if (guards) return `Guards grab ${percent(1 - guards)} fewer`;
  if (hazards) return `Hazards take ${percent(1 - hazards)} fewer`;
  if (blows) return `A boss’s blows take ${percent(1 - blows)} fewer`;
  if (heavy) return `Hits bosses, crates and towers ${percent(heavy - 1)} harder`;
  return `Shots count ${percent((charge ?? 1) - 1)} more on gates`;
}

export const UPGRADE_WORDS: Record<UpgradeName, string> = { crew: 'More friends', power: 'Stronger arms', rate: 'Quicker hands', coins: 'Deeper pockets' };

/** What an upgrade does once it has been bought this many times. */
export function upgradeLine(name: UpgradeName, times: number): string {
  const sum = times * UPGRADES[name].adds;
  if (name === 'crew') return `${sum} more at the start`;
  if (name === 'power') return `Throws ${percent(sum)} harder`;
  if (name === 'rate') return `Throws ${percent(sum)} more often`;
  return `${percent(sum)} more coins`;
}
