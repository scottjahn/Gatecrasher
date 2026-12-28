import { expect, it } from 'vitest';
import { newWorld } from '../src/sim/world.ts';
import { news } from '../src/ui/hud.ts';
import { verdict } from '../src/ui/result.ts';
import { lane } from './lane.ts';

it('says how the run ended, and how near a lost one was', () => {
  const world = newWorld(lane({ boss: { kind: 'dad', at: 440, health: 5000 } }), 1);
  world.phase = 'lost';
  world.walked = 208;
  expect(verdict(world)).toBe('You got 50% of the way to the door.');
  world.boss.awake = 1;
  world.boss.health = 3;
  expect(verdict(world)).toBe('Angry Dad had 1% left.');
  world.phase = 'won';
  world.crew.count = 1;
  expect(verdict(world)).toBe('One of you got past Angry Dad.');
  world.crew.count = 40;
  world.boss.kind = 'security';
  expect(verdict(world)).toBe('40 of you got past Head of Security.');
});

it('says what a gate did', () => {
  const prize = { weapon: null, value: 1 };
  expect(news({ ...prize, kind: 'add' }, 8, 13)).toEqual({ text: '+5', good: true });
  expect(news({ ...prize, kind: 'times' }, 9, 5)).toEqual({ text: '−4', good: false });
  expect(news({ ...prize, kind: 'times' }, 9, 9)).toBeNull();
  expect(news({ ...prize, kind: 'rate', value: -10 }, 9, 9)).toEqual({ text: '−10% slower', good: false });
  expect(news({ kind: 'weapon', value: 0, weapon: 'cake' }, 9, 9)).toEqual({ text: 'Cake launcher!', good: true });
});
