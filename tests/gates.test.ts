import { describe, expect, it } from 'vitest';
import { gateLabel, gateMood, through, type Prize } from '../src/sim/gates.ts';

type Sum = Pick<Prize, 'kind' | 'value'>;

const add = (value: number): Sum => ({ kind: 'add', value });
const times = (value: number): Sum => ({ kind: 'times', value });
const rate = (value: number): Sum => ({ kind: 'rate', value });

describe('gate sums', () => {
  it.each<[string, Sum, number, number]>([
    ['+10', add(10), 8, 18],
    ['+0', add(0), 8, 8],
    ['−5', add(-5), 8, 3],
    ['−30', add(-30), 8, 0],
    ['×3', times(3), 8, 24],
    ['×1', times(1), 8, 8],
    ['÷2', times(0), 8, 4],
    ['÷2', times(0), 9, 5],
    ['÷3', times(-1), 1, 1],
    ['×9', times(9), 5000, 9999],
    ['+15%', rate(15), 8, 8],
    ['−10%', rate(-10), 8, 8],
  ])('%s', (label, gate, before, after) => {
    expect(gateLabel(gate)).toBe(label);
    expect(through(gate, before)).toBe(after);
  });

  it('says whether a gate is worth taking', () => {
    expect([add(1), add(0), add(-1), times(2), times(1), times(0)].map(gateMood)).toEqual(['good', 'nothing', 'bad', 'good', 'nothing', 'bad']);
  });

  it('is never worse for being raised', () => {
    for (const kind of ['add', 'times'] as const) {
      for (let value = -40; value < 40; value++) {
        for (const crew of [1, 7, 150, 900]) {
          expect(through({ kind, value: value + 1 }, crew)).toBeGreaterThanOrEqual(through({ kind, value }, crew));
        }
      }
    }
  });
});
