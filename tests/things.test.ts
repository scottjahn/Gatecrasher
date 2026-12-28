import { describe, expect, it } from 'vitest';
import type { HazardSpec } from '../src/sim/level.ts';
import { CRATE_TRIPS } from '../src/sim/rules.ts';
import { newWorld } from '../src/sim/world.ts';
import { horde, lane, quiet, run } from './lane.ts';

/** The crew that is left after passing a hazard, steering to `x` on the side it is on. */
function left(hazard: HazardSpec, x: number, seed = 1): number {
  const world = quiet(newWorld(lane({ crew: 100, hazards: [hazard] }), seed));
  run(world, x * (Math.sign(world.things[0].middle) || 1), (w) => w.walked > hazard.at + 12);
  return world.crew.count;
}

describe('hazards', () => {
  it('cost a crew that goes through them, and nothing when there is room to go around', () => {
    const tower: HazardSpec = { at: 30, kind: 'tower', x: 2.4, health: 1e9 };
    expect(left(tower, 2)).toBeLessThan(90);
    expect(left(tower, -2)).toBe(100);
    // Brushing past costs less.
    expect(left(tower, 0.4)).toBeGreaterThan(left(tower, 2));
  });

  it('sprinklers are harmless while they are off', () => {
    const results = Array.from({ length: 30 }, (_, seed) => left({ at: 30, kind: 'sprinkler', x: 2, seconds: 8 }, 2, seed));
    expect(Math.max(...results)).toBe(100);
    expect(Math.min(...results)).toBeLessThan(90);
  });

  it('speakers roll from side to side, and shots end at them', () => {
    const world = newWorld(lane({ hazards: [{ at: 22, kind: 'speaker', x: 0, reach: 3, seconds: 2 }], hordes: [horde({ at: 26 })] }), 1);
    const [speaker] = world.things;
    const guard = world.guards.find(({ at }) => at > 0)!;
    const seen: number[] = [];
    run(world, () => {
      seen.push(speaker.x);
      // Always right behind the speaker.
      guard.x = speaker.x;
      return speaker.x;
    }, (w) => w.walked > 12);
    expect(Math.max(...seen)).toBeGreaterThan(2);
    expect(Math.min(...seen)).toBeLessThan(-1);
    expect(guard.health).toBe(1);
  });

  it('a tower that is shot down falls on those behind it, and not on those beside it', () => {
    const level = lane({
      hazards: [{ at: 25, kind: 'tower', x: 1.5, health: 10 }],
      hordes: [horde({ at: 29, guards: 6, health: 1e6, x: 1.5, width: 2 }), horde({ at: 29, guards: 3, health: 1e6, x: -3, width: 0 })],
    });
    const world = newWorld(level, 1);
    const events = run(world, world.things[0].x, (w) => w.knockedOut > 0);
    expect(events.map(({ type }) => type)).toContain('topple');
    expect(world.knockedOut).toBe(6);
  });
});

describe('crates', () => {
  const crate = lane({ crates: [{ at: 25, x: 2, health: 20, gives: { kind: 'add', value: 7 } }] });

  it('give what is in them when they are shot open', () => {
    const world = newWorld(crate, 1);
    const events = run(world, world.things[0].x, (w) => w.walked > 30);
    expect(events.filter(({ type }) => type === 'crate')).toMatchObject([{ before: 10, after: 17 }]);
    expect(world.crew.count).toBe(17);
  });

  it('trip up a crew that walks into one', () => {
    const world = quiet(newWorld(crate, 1));
    run(world, world.things[0].x, (w) => w.walked > 30);
    expect(world.crew.count).toBe(10 - CRATE_TRIPS);
  });

  it('can hold a weapon', () => {
    const world = newWorld(lane({ crates: [{ at: 25, x: 0, health: 5, gives: { kind: 'weapon', weapon: 'popper' } }] }), 1);
    run(world, 0, (w) => w.things[0].gone);
    expect(world.crew.weapon).toBe('popper');
  });
});
