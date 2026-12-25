import { expect, it } from 'vitest';
import { FIRST_RUN } from '../src/sim/level.ts';
import { newWorld } from '../src/sim/world.ts';
import { verdict } from '../src/ui/hud.ts';

it('says how the run ended, and how near a lost one was', () => {
  const world = newWorld(FIRST_RUN, 1);
  world.phase = 'lost';
  world.walked = 208;
  expect(verdict(world)).toBe('You got 50% of the way to the door.');
  world.boss.awake = 1;
  world.boss.health = 3;
  expect(verdict(world)).toBe('Angry Dad had 1% left in him.');
  world.phase = 'won';
  world.crew.count = 1;
  expect(verdict(world)).toBe('One of you got past Angry Dad.');
  world.crew.count = 40;
  expect(verdict(world)).toBe('40 of you got past Angry Dad.');
});
