import { describe, expect, it } from 'vitest';
import { FixedStep } from '../src/fixedStep.ts';

/** Steps run in ten seconds at this many frames a second. */
function stepsAt(framesPerSecond: number): number {
  const steps = new FixedStep(60);
  let total = 0;
  for (let i = 0; i < framesPerSecond * 10; i++) total += steps.take(1 / framesPerSecond);
  return total;
}

describe('fixed steps', () => {
  it.each([24, 30, 59.94, 60, 90, 120, 144])('runs 60 steps a second on a %d Hz screen', (framesPerSecond) => {
    expect(Math.abs(stepsAt(framesPerSecond) - 600)).toBeLessThanOrEqual(1);
  });

  it('says how far the screen is between two steps', () => {
    const steps = new FixedStep(60);
    expect(steps.take(1.25 / 60)).toBe(1);
    expect(steps.between).toBeCloseTo(0.25);
  });

  it('drops lost time after a long gap instead of catching up', () => {
    const steps = new FixedStep(60, 5);
    expect(steps.take(30)).toBe(5);
    expect(steps.between).toBe(0);
    expect(steps.take(1 / 60)).toBe(1);
  });

  it('ignores a clock that goes backwards', () => {
    const steps = new FixedStep(60);
    expect(steps.take(-1)).toBe(0);
    expect(steps.take(1 / 60)).toBe(1);
  });
});
