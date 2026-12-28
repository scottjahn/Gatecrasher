import { describe, expect, it } from 'vitest';
import type { HordeSpec } from '../src/sim/level.ts';
import { DAZZLED, PHOTO_EVERY, type WeaponName } from '../src/sim/rules.ts';
import { newWorld, type RunEvent } from '../src/sim/world.ts';
import { after, guardsOf, horde, lane, quiet, run } from './lane.ts';

const count = (events: RunEvent[], type: RunEvent['type']) => events.filter((event) => event.type === type).length;

describe('guards', () => {
  it('trade one for one with the crew when they reach it', () => {
    const world = quiet(newWorld(lane({ hordes: [horde({ guards: 6, health: 99, width: 2 })] }), 1));
    const events = run(world, 0, (w) => w.walked > 30);
    expect(count(events, 'bump')).toBe(6);
    expect(world.crew.count).toBe(4);
    expect(world.awake).toBe(0);
    expect(world.knockedOut).toBe(0);
  });

  it('take as many hits as they have health', () => {
    const world = newWorld(lane({ crew: 1, hordes: [horde({ at: 25, health: 4 })] }), 1);
    const events = run(world, guardsOf(world)[0].x, (w) => w.knockedOut === 1);
    expect(count(events, 'hit')).toBe(3);
    expect(count(events, 'guardOut')).toBe(1);
    expect(world.crew.count).toBe(1);
  });

  it('shield what is behind them', () => {
    const gate = { kind: 'add', value: 0, cost: 1 } as const;
    const world = newWorld(lane({ crew: 1, hordes: [horde({ at: 12, health: 1e9 })], rows: [{ at: 25, gates: [gate, gate] }] }), 1);
    const [guard] = guardsOf(world);
    const events = run(world, () => {
      guard.x = world.crew.x;
      return 0;
    }, (w) => guard.at - w.walked <= 1);
    expect(count(events, 'hit')).toBeGreaterThan(0);
    expect(count(events, 'gateRaised')).toBe(0);
  });

  it('can be dodged when there are few of them', () => {
    const world = quiet(newWorld(lane({ crew: 1, hordes: [horde({ at: 40, health: 9, x: 3.5 })] }), 1));
    run(world, -Math.sign(guardsOf(world)[0].x) * 4, (w) => w.walked > 60);
    expect(world.crew.count).toBe(1);
    expect(world.awake).toBe(0);
  });
});

describe('each kind of guard', () => {
  it('runners arrive long before bouncers do', () => {
    const arrival = (kind: HordeSpec['kind']) => {
      const world = quiet(newWorld(lane({ hordes: [horde({ at: 50, kind })] }), 1));
      run(world, 0, (w) => w.crew.count < 10);
      return world.tick;
    };
    expect(arrival('runner')).toBeLessThan(arrival('bouncer') * 0.7);
  });

  it('a doorman takes a quarter of what is thrown at his tray, but all of a cake', () => {
    const shotsFor = (kind: HordeSpec['kind'], weapon: WeaponName) => {
      const world = newWorld(lane({ crew: 40, weapon, hordes: [horde({ at: 26, kind, health: 60 })] }), 1);
      run(world, 0, (w) => w.knockedOut > 0);
      return world.throwing.next;
    };
    expect(shotsFor('doorman', 'confetti')).toBeGreaterThan(shotsFor('bouncer', 'confetti') * 2);
    expect(shotsFor('doorman', 'cake')).toBeLessThan(shotsFor('bouncer', 'cake') * 1.3);
  });

  it('a piñata takes everyone near it along, and lights the next', () => {
    const level = lane({ hordes: [horde({ at: 24, kind: 'pinata', health: 1 }), horde({ at: 25.5, kind: 'pinata', health: 9 }), horde({ at: 26.5, guards: 4, health: 9, width: 2 })] });
    const world = newWorld(level, 1);
    const events = run(world, 0, (w) => w.knockedOut > 0);
    expect(count(events, 'blast')).toBe(2);
    expect(world.knockedOut).toBe(6);
    expect(world.crew.count).toBe(10);
  });

  it('a piñata that reaches the crew costs more than a guard, once', () => {
    const world = quiet(newWorld(lane({ hordes: [horde({ kind: 'pinata', health: 50 })] }), 1));
    run(world, 0, (w) => w.walked > 25);
    expect(world.crew.count).toBe(4);
  });

  it('a photographer dazzles a crew that stays in the picture, and misses one that leaves it', () => {
    const level = lane({ hordes: [horde({ at: 40, kind: 'photographer', health: 1e6 })] });
    const stay = newWorld(level, 1);
    const flashes = run(stay, 0, (w) => w.crew.dazzled > 0).filter(({ type }) => type === 'flash');
    expect(flashes).toMatchObject([{ after: 1 }]);
    const { next } = stay.throwing;
    run(stay, 0, after(DAZZLED - 0.1));
    expect(stay.throwing.next).toBe(next);
    run(stay, 0, after(0.5));
    expect(stay.throwing.next).toBeGreaterThan(next);

    const move = newWorld(level, 1);
    const [guard] = guardsOf(move);
    const misses = run(move, () => (guard.clock > PHOTO_EVERY - 1 ? 3 : 0), (w) => w.walked > 34).filter(({ type }) => type === 'flash');
    expect(misses[0]).toMatchObject({ after: 0 });
  });
});

describe('weapons', () => {
  /** How hard a crew of 40 hits a horde that cannot be beaten, before it arrives. */
  function dealt(weapon: WeaponName, x: number, ...hordes: HordeSpec[]): number {
    const much = 1e6;
    const world = newWorld(lane({ crew: 40, weapon, hordes: hordes.map((spec) => ({ ...spec, health: much })) }), 5);
    const side = Math.sign(world.guards.find(({ at }) => at > 0)!.x) || 1;
    run(world, x * side, (w) => w.crew.count < 40);
    return world.guards.reduce((sum, { health }) => sum + (health > much / 2 ? much - health : 0), 0);
  }
  const wide = horde({ at: 50, guards: 24, width: 7.2 });
  const column = horde({ at: 50, guards: 30, width: 1.7 });

  it('the popper is best against a wide line, and hardly minds where it stands', () => {
    expect(dealt('popper', 0, wide)).toBeGreaterThan(dealt('confetti', 0, wide) * 1.4);
    expect(dealt('popper', 3, column)).toBeGreaterThan(dealt('popper', 0, column) * 0.8);
  });

  it('the laser is best in line with a column, and poor beside it', () => {
    const others = (['confetti', 'popper', 'cake'] as const).map((weapon) => dealt(weapon, 0, column));
    expect(dealt('laser', 0, column)).toBeGreaterThan(Math.max(...others) * 1.8);
    expect(dealt('laser', 0, column)).toBeGreaterThan(dealt('laser', 3, column) * 3);
  });

  it('cake is best against silver trays, and the laser worst', () => {
    const trays = [horde({ at: 50, kind: 'doorman', guards: 6, width: 4 }), horde({ at: 53, guards: 30, width: 4 })];
    const [cake, confetti, laser] = (['cake', 'confetti', 'laser'] as const).map((weapon) => dealt(weapon, 0, ...trays));
    expect(cake).toBeGreaterThan(confetti * 2);
    expect(laser).toBeLessThan(confetti);
  });

  it('a laser hits everyone in its way exactly once', () => {
    const level = lane({ crew: 1, weapon: 'laser', hordes: [20, 21, 22, 23].map((at) => horde({ at, health: 100 })) });
    const world = newWorld(level, 1);
    const guards = guardsOf(world);
    for (const guard of guards) guard.x = 0;
    run(world, 0, (w) => w.flying > 0);
    // Only this one shot.
    quiet(world);
    run(world, 0, (w) => w.flying === 0);
    expect(new Set(guards.map(({ health }) => health.toFixed(6))).size).toBe(1);
    expect(guards[0].health).toBeLessThan(100);
    expect(guards[0].health).toBeGreaterThan(99);
  });

  it('none is hopeless against a boss', () => {
    const seconds = (weapon: WeaponName) => {
      const world = newWorld(lane({ crew: 40, weapon, boss: { kind: 'dad', at: 30, health: 1500 } }), 1);
      run(world, (w) => w.boss.x, () => false);
      expect(world.phase).toBe('won');
      return world.tick / 60;
    };
    const times = (['confetti', 'popper', 'cake', 'laser'] as const).map(seconds);
    expect(Math.max(...times)).toBeLessThan(Math.min(...times) * 2.2);
  });
});
