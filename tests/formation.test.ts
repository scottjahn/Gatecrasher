import { describe, expect, it } from 'vitest';
import { forwards, halfLength, halfWidth, shown, sideways, steerLimit } from '../src/sim/formation.ts';

describe.each([1, 2, 8, 40, 150, 151, 9999])('a crew of %d', (crew) => {
  it('stands inside its crowd', () => {
    for (let i = 0; i < shown(crew); i++) {
      expect(Math.abs(sideways(i, crew))).toBeLessThanOrEqual(halfWidth(crew));
      expect(Math.abs(forwards(i, crew))).toBeLessThanOrEqual(halfLength(crew));
    }
  });

  it('always has room to pick either gate', () => {
    expect(steerLimit(crew)).toBeGreaterThan(1);
  });
});

it('stops growing on screen at the biggest crew that is drawn', () => {
  expect(shown(5000)).toBe(150);
  expect(halfWidth(5000)).toBe(halfWidth(150));
  expect(halfLength(5000)).toBe(halfLength(150));
});
