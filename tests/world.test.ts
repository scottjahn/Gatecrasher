import { describe, expect, it } from 'vitest';
import { FIRST_RUN, type Level } from '../src/sim/level.ts';
import { BOSS_STOP, GUARD_RADIUS, MARCH_SPEED, SLAM_EVERY, STEPS_PER_SECOND } from '../src/sim/rules.ts';
import { isOver, newWorld, step, type RunEvent, type World } from '../src/sim/world.ts';
import { casual, idle, play, random, sensible } from '../tools/bots.ts';

/** An empty lane with whatever a test puts on it. */
const lane = (parts: Partial<Level> = {}): Level => ({ crew: 10, rows: [], hordes: [], boss: { at: 1000, health: 100 }, ...parts });

/** Runs until `until` says stop, always steering to `x`, and returns everything that happened. */
function run(world: World, x: number, until: (world: World) => boolean): RunEvent[] {
  const events: RunEvent[] = [];
  for (let i = 0; i < 20_000 && !until(world) && !isOver(world); i++) {
    step(world, { x });
    // Copied, because a gate goes on changing after the step it is in.
    events.push(...world.events.map((event) => structuredClone(event)));
  }
  return events;
}

const after = (seconds: number) => {
  let end: number | null = null;
  return (world: World) => world.tick >= (end ??= world.tick + seconds * STEPS_PER_SECOND);
};

/** A lane on which nobody throws anything, to look at one thing at a time. */
function quiet(world: World): World {
  world.throwing.due = -1e9;
  return world;
}

describe('marching', () => {
  it('goes at the same speed all the way', () => {
    const world = newWorld(lane(), 1);
    run(world, 0, after(100));
    expect(world.walked).toBeCloseTo(MARCH_SPEED * 100, 6);
  });

  it('keeps the whole crew on the lane', () => {
    const world = newWorld(lane({ crew: 150 }), 1);
    run(world, 99, after(2));
    expect(world.crew.x).toBeCloseTo(1.4);
  });
});

describe('gates', () => {
  const row = lane({ rows: [{ at: 6, gates: [{ kind: 'add', value: 5, cost: 1e9 }, { kind: 'times', value: 3, cost: 1e9 }] }] });

  it.each([-2, 2])('take the crew through the side its middle is on (%d)', (x) => {
    const world = newWorld(row, 1);
    const wanted = world.gates.find(({ side }) => side === Math.sign(x))!;
    const events = run(world, x, (w) => w.gates.length === 0);
    const passed = events.filter((event) => event.type === 'gate');
    expect(passed).toHaveLength(1);
    expect(passed[0]).toMatchObject({ gate: { kind: wanted.kind }, before: 10, after: wanted.kind === 'add' ? 15 : 30 });
    expect(world.crew.count).toBe(passed[0].after);
  });

  it('rise by one for every so many shots, on the side that is shot at', () => {
    const world = newWorld(lane({ rows: [{ at: 30, gates: [{ kind: 'add', value: -5, cost: 10 }, { kind: 'add', value: -5, cost: 10 }] }] }), 1);
    const events = run(world, -3, (w) => w.gates.length === 1 || w.walked > 25);
    const [left, right] = world.gates;
    const hits = events.filter(({ type }) => type === 'hit').length;
    expect(hits).toBeGreaterThan(50);
    expect(left.value).toBe(-5 + Math.floor(hits / 10));
    expect(right.value).toBe(-5);
  });

  it('can turn the whole crew away', () => {
    const world = newWorld(lane({ rows: [{ at: 6, gates: [{ kind: 'add', value: -50, cost: 1e9 }, { kind: 'add', value: -50, cost: 1e9 }] }] }), 1);
    run(world, 1, isOver);
    expect(world.phase).toBe('lost');
    expect(world.crew.count).toBe(0);
  });
});

describe('guards', () => {
  it('trade one for one with the crew when they reach it', () => {
    const world = quiet(newWorld(lane({ hordes: [{ at: 20, guards: 6, health: 99, x: 0, width: 2 }] }), 1));
    const events = run(world, 0, (w) => w.walked > 30);
    expect(events.filter(({ type }) => type === 'bump')).toHaveLength(6);
    expect(world.crew.count).toBe(4);
    expect(world.guards).toHaveLength(0);
    expect(world.knockedOut).toBe(0);
  });

  it('take as many hits as they have health', () => {
    const world = newWorld(lane({ crew: 1, hordes: [{ at: 25, guards: 1, health: 4, x: 0, width: 0 }] }), 1);
    const events = run(world, world.guards[0].x, (w) => w.guards.length === 0);
    expect(events.filter(({ type }) => type === 'hit')).toHaveLength(3);
    expect(events.filter(({ type }) => type === 'guardOut')).toHaveLength(1);
    expect(world.knockedOut).toBe(1);
    expect(world.crew.count).toBe(1);
  });

  it('shield what is behind them', () => {
    const gate = { kind: 'add', value: 0, cost: 1 } as const;
    const world = newWorld(lane({ crew: 1, hordes: [{ at: 12, guards: 1, health: 1e9, x: 0, width: 0 }], rows: [{ at: 25, gates: [gate, gate] }] }), 1);
    const [guard] = world.guards;
    const events: RunEvent[] = [];
    while (guard.at - world.walked > 1) {
      guard.x = world.crew.x;
      step(world, { x: 0 });
      events.push(...world.events);
    }
    expect(events.some(({ type }) => type === 'hit')).toBe(true);
    expect(events.some(({ type }) => type === 'gateRaised')).toBe(false);
  });

  it('can be dodged when there are few of them', () => {
    const world = quiet(newWorld(lane({ crew: 1, hordes: [{ at: 40, guards: 1, health: 9, x: 3.5, width: 0 }] }), 1));
    const away = -Math.sign(world.guards[0].x) * 4;
    run(world, away, (w) => w.walked > 60);
    expect(world.crew.count).toBe(1);
    expect(world.guards).toHaveLength(0);
  });
});

describe('the boss', () => {
  const door = (health: number) => lane({ boss: { at: BOSS_STOP + 1, health } });

  it('is beaten by shots that land on him', () => {
    const world = newWorld(door(50), 1);
    for (let i = 0; i < 3000 && !isOver(world); i++) step(world, { x: world.boss.x });
    expect(world.phase).toBe('won');
    expect(world.events.at(-1)).toEqual({ type: 'won' });
    expect(world.walked).toBeCloseTo(1, 0);
  });

  it('marks where he will strike, and misses a crew that moves away', () => {
    const stay = quiet(newWorld(door(1e9), 1));
    const hits = run(stay, 0, after(SLAM_EVERY + 0.5)).filter((event) => event.type === 'slam');
    expect(hits).toEqual([{ type: 'slam', x: 0, lost: 3 }]);
    expect(stay.crew.count).toBe(7);

    const move = quiet(newWorld(door(1e9), 1));
    run(move, 0, (w) => w.boss.target !== null);
    const misses = run(move, 2, after(1.5)).filter((event) => event.type === 'slam');
    expect(misses).toEqual([{ type: 'slam', x: 0, lost: 0 }]);
    expect(move.crew.count).toBe(10);
  });

  it('ends the run by himself if he is ignored', () => {
    const world = quiet(newWorld(door(1e9), 1));
    run(world, 0, isOver);
    expect(world.phase).toBe('lost');
    expect(world.tick / STEPS_PER_SECOND).toBeLessThan(60);
  });
});

describe('a whole run', () => {
  /** Every step of a run by the same player, as text. */
  function trace(seed: number): string {
    const world = newWorld(FIRST_RUN, seed);
    const player = casual(7);
    const steps: string[] = [];
    while (!isOver(world)) {
      step(world, { x: player(world) });
      if (world.tick % 30 === 0) steps.push(JSON.stringify(world));
    }
    return steps.join('\n');
  }

  it('is the same every time from the same seed, and different from another', () => {
    const first = trace(5);
    expect(trace(5) === first).toBe(true);
    expect(trace(6) === first).toBe(false);
  });

  it('never changes the level it was made from', () => {
    const before = JSON.stringify(FIRST_RUN);
    play(FIRST_RUN, 3, sensible());
    expect(JSON.stringify(FIRST_RUN)).toBe(before);
  });

  const seeds = [1, 2, 3, 4, 5, 6];
  const wins = (results: { won: boolean }[]) => results.filter(({ won }) => won).length;

  it('rewards good choices and punishes having none', () => {
    const good = seeds.map((seed) => play(FIRST_RUN, seed, sensible()));
    expect(wins(good)).toBe(seeds.length);
    for (const { seconds } of good) {
      expect(seconds).toBeGreaterThan(60);
      expect(seconds).toBeLessThan(120);
    }
    expect(wins(seeds.map((seed) => play(FIRST_RUN, seed, idle())))).toBe(0);
    expect(wins(seeds.map((seed) => play(FIRST_RUN, seed, random(seed))))).toBeLessThanOrEqual(1);
  });

  it('keeps the numbers on screen in bounds', () => {
    const world = newWorld(FIRST_RUN, 2);
    const player = sensible();
    let shots = 0;
    let furthest = 0;
    while (!isOver(world)) {
      step(world, { x: player(world) });
      shots = Math.max(shots, world.shots.length);
      for (const { x } of world.guards) furthest = Math.max(furthest, Math.abs(x));
    }
    expect(shots).toBeLessThan(300);
    expect(furthest).toBeLessThanOrEqual(4 - GUARD_RADIUS);
  });
});
