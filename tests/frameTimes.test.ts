import { expect, it } from 'vitest';
import { FrameTimes } from '../src/ui/frameTimes.ts';

it('forgets frames older than its list', () => {
  const times = new FrameTimes(3);
  expect(times.average).toBe(0);
  for (const time of [100, 10, 20, 30]) times.add(time);
  expect(times.average).toBe(20);
  expect(times.worst).toBe(30);
});
