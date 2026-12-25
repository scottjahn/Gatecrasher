import { describe, expect, it } from 'vitest';
import { footprint, forwards, shown, sideways, steerLimit } from '../src/sim/formation.ts';

describe.each([1, 2, 8, 40, 150, 151, 9999])('a crew of %d', (crew) => {
  it('stands inside its footprint', () => {
    const { halfWidth, halfLength } = footprint(crew);
    for (let i = 0; i < shown(crew); i++) {
      expect(Math.abs(sideways(i, crew))).toBeLessThanOrEqual(halfWidth);
      expect(Math.abs(forwards(i, crew))).toBeLessThanOrEqual(halfLength);
    }
  });

  it('always has room to pick either gate', () => {
    expect(steerLimit(crew)).toBeGreaterThan(1);
  });
});

it('stops growing on screen at the biggest crew that is drawn', () => {
  expect(shown(5000)).toBe(150);
  expect(footprint(5000)).toEqual(footprint(150));
});
