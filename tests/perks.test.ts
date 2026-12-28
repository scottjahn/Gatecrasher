import { describe, expect, it } from 'vitest';
import { NO_PERKS, type Perks } from '../src/sim/perks.ts';
import { newWorld } from '../src/sim/world.ts';
import { after, horde, lane, quiet, run } from './lane.ts';

const withPerks = (perks: Partial<Perks>): Perks => ({ ...NO_PERKS, ...perks });
/** The same run without and with something, and a number from the end of each. */
function compare(parts: Parameters<typeof lane>[0], perks: Partial<Perks>, seconds: number, what: (world: ReturnType<typeof newWorld>) => number, calm = false): [number, number] {
  return [NO_PERKS, withPerks(perks)].map((all) => {
    const world = newWorld(lane(parts), 1, all);
    if (calm) quiet(world);
    run(world, 0, after(seconds));
    return what(world);
  }) as [number, number];
}

describe('what a crew brings along', () => {
  it('more members', () => {
    expect(newWorld(lane({ crew: 10 }), 1, withPerks({ crew: 4 })).crew.count).toBe(14);
  });

  it('more throws', () => {
    const [usual, more] = compare({}, { rate: 1.5 }, 4, ({ throwing }) => throwing.next);
    expect(more / usual).toBeCloseTo(1.5, 1);
  });

  it('harder throws', () => {
    const [usual, more] = compare({ hordes: [horde({ at: 24, health: 1000 })] }, { power: 1.5 }, 2, ({ guards, awake }) => 1000 - guards.slice(0, awake)[0].health);
    expect(usual).toBeGreaterThan(5);
    expect(more / usual).toBeCloseTo(1.5);
  });

  it('more against a boss, and nothing more against guards', () => {
    const [usual, more] = compare({ boss: { kind: 'dad', at: 26, health: 5000 } }, { heavy: 1.5 }, 3, ({ boss }) => boss.full - boss.health);
    expect(more / usual).toBeCloseTo(1.5);
    const [same, still] = compare({ hordes: [horde({ at: 24, health: 1000 })] }, { heavy: 1.5 }, 2, ({ guards, awake }) => guards.slice(0, awake)[0].health);
    expect(still).toBe(same);
  });

  it('more on gates', () => {
    const gate = { kind: 'add', value: 0, cost: 2 } as const;
    const [usual, more] = compare({ rows: [{ at: 30, gates: [gate, gate] }] }, { charge: 1.5 }, 4, ({ gates }) => gates[0].value + gates[1].value);
    expect(more / usual).toBeCloseTo(1.5, 1);
  });

  it('a grip that guards cannot hold', () => {
    const lost = ({ crew }: ReturnType<typeof newWorld>) => 100 - crew.count;
    expect(compare({ crew: 100, hordes: [horde({ at: 20, guards: 40, width: 4 })] }, { guards: 0.75 }, 12, lost, true)).toEqual([40, 30]);
  });

  it('a way through hazards', () => {
    const [usual, less] = compare({ crew: 100, hazards: [{ at: 20, kind: 'speaker', x: 0, reach: 0, seconds: 5 }] }, { hazards: 0.5 }, 6, ({ crew }) => 100 - crew.count);
    expect(usual).toBeGreaterThan(10);
    // Not quite half, because a crew that stays bigger is in the way for longer.
    expect(less / usual).toBeGreaterThan(0.45);
    expect(less / usual).toBeLessThan(0.6);
  });

  it('a softer landing under blows', () => {
    const [usual, less] = compare({ crew: 100, boss: { kind: 'dad', at: 26, health: 1e6 } }, { blows: 0.5 }, 4.2, ({ crew }) => 100 - crew.count, true);
    expect(usual).toBe(20);
    expect(less).toBe(10);
  });
});

it('strong guards take more along', () => {
  const world = quiet(newWorld(lane({ crew: 100, hordes: [horde({ at: 20, guards: 5, width: 3, strong: 4 })] }), 1));
  run(world, 0, after(10));
  expect(world.crew.count).toBe(80);
});

it('gates can rise by more than one', () => {
  const gate = { kind: 'add', value: 0, cost: 5, rise: 10 } as const;
  const world = newWorld(lane({ rows: [{ at: 30, gates: [gate, gate] }] }), 1);
  run(world, 1, after(3));
  expect(Math.max(...world.gates.map(({ value }) => value))).toBeGreaterThan(20);
  expect(world.gates.every(({ value }) => value % 10 === 0)).toBe(true);
});
