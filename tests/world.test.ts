import { expect, it } from 'vitest';
import { MARCH_SPEED, newWorld, step, STEPS_PER_SECOND } from '../src/sim/world.ts';

it('marches at the same speed all the way through a long run', () => {
  const world = newWorld();
  for (let i = 0; i < STEPS_PER_SECOND * 600; i++) step(world);
  expect(world.tick).toBe(36_000);
  expect(world.walked).toBe(MARCH_SPEED * 600);
});
