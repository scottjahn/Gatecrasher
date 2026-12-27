import { describe, expect, it } from 'vitest';
import { HIGHEST, QualityGovernor } from '../src/quality.ts';

/** Plays for some seconds on a device that needs `cost(level)` milliseconds for a frame, on a 60 Hz screen. */
function play(governor: QualityGovernor, seconds: number, cost: (level: number) => number): number {
  let changes = 0;
  for (let time = 0; time < seconds * 1000; ) {
    const length = Math.ceil(cost(governor.level) / 16.67) * 16.67;
    time += length;
    if (governor.frame(length)) changes += 1;
  }
  return changes;
}

describe('quality', () => {
  it('stays high on a fast device', () => {
    const governor = new QualityGovernor();
    expect(play(governor, 120, () => 8)).toBe(0);
    expect(governor.level).toBe(HIGHEST);
  });

  it('goes down within seconds to a level the device can keep up with, and stays there', () => {
    const governor = new QualityGovernor();
    play(governor, 10, (level) => (level > 1 ? 25 : 12));
    expect(governor.level).toBe(1);
    // It may try the next level up once, but not again and again.
    expect(play(governor, 600, (level) => (level > 1 ? 25 : 12))).toBeLessThanOrEqual(2);
    expect(governor.level).toBe(1);
  });

  it('goes up again when a hot phone has cooled down', () => {
    const governor = new QualityGovernor(0);
    play(governor, 120, () => 8);
    expect(governor.level).toBe(HIGHEST);
  });

  it('keeps the looks when drawing less does not help, as with a battery saver', () => {
    const governor = new QualityGovernor();
    play(governor, 60, () => 33);
    expect(governor.level).toBe(HIGHEST);
  });

  it('takes no notice of one long pause', () => {
    const governor = new QualityGovernor();
    for (let i = 0; i < 50; i++) governor.frame(5000);
    expect(governor.level).toBe(HIGHEST);
  });

  it.each([Number.NaN, -3, 99])('starts at a level that exists, whatever was saved (%d)', (saved) => {
    const { level } = new QualityGovernor(saved);
    expect(level).toBeGreaterThanOrEqual(0);
    expect(level).toBeLessThanOrEqual(HIGHEST);
  });
});
