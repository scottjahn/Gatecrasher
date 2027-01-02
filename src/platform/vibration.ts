/** Lets a phone tremble at the moments that matter. Computers and iPhones do nothing. */
import type { World } from '../sim/world.ts';

/** Milliseconds between two of them, so that it never becomes one long buzz. */
const GAP = 140;

export class Vibration {
  on = true;
  private last = 0;

  /** Whether this device can do it at all. */
  static get here(): boolean {
    return typeof navigator.vibrate === 'function' && matchMedia('(pointer: coarse)').matches;
  }

  /** Takes in what happened in the last step. */
  take({ events, happened }: World): void {
    if (!this.on) return;
    for (let i = 0; i < happened; i++) {
      const { type, before, after } = events[i];
      if (type === 'won') this.shake([50, 60, 50, 60, 160], true);
      else if (type === 'lost') this.shake(260, true);
      else if (type === 'blow') this.shake(after < before ? 110 : 40, true);
      else if (type === 'gate') this.shake(after < before ? [30, 40, 30] : 22, true);
      else if (type === 'crate' || type === 'topple' || type === 'gateOpened') this.shake(20);
      else if (type === 'bump' || type === 'tripped' || type === 'offended') this.shake(14);
      else if (type === 'blast' && after > 0) this.shake(50);
      else if (type === 'bounced') this.shake(30, true);
      else if (type === 'landed') this.shake(60, true);
    }
  }

  private shake(pattern: number | number[], matters = false): void {
    const now = performance.now();
    if (!matters && now - this.last < GAP) return;
    // Before the first tap a browser refuses, and complains about it.
    if (!navigator.userActivation?.hasBeenActive) return;
    this.last = now;
    navigator.vibrate?.(pattern);
  }
}
