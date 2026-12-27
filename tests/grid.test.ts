import { expect, it } from 'vitest';
import { Grid } from '../src/sim/grid.ts';
import { next } from '../src/sim/rng.ts';

it('finds every guard that touches a box, wherever it is on the lane', () => {
  const rng = { state: 3 };
  const grid = new Grid(300);
  for (const walked of [0, 0.4, 417.3, 5400.9]) {
    const guards = Array.from({ length: 300 }, () => ({ x: next(rng) * 7.2 - 3.6, at: walked - 5 + next(rng) * 38 }));
    grid.clear(walked);
    guards.forEach((guard, i) => grid.add(i, guard));
    for (let i = 0; i < 200; i++) {
      const x = next(rng) * 8 - 4;
      const from = walked - 5 + next(rng) * 37;
      const to = from + 1.5;
      const found = new Set<number>();
      grid.near({ left: x - 0.54, right: x + 0.54, from, to }, (index) => found.add(index));
      guards.forEach((guard, index) => {
        if (Math.abs(guard.x - x) <= 0.54 && guard.at >= from && guard.at <= to) expect(found.has(index)).toBe(true);
      });
      expect(found.size).toBeLessThan(80);
    }
  }
});
