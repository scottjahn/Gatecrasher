/** What things are called on screen. */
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
