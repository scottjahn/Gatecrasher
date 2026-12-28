import { describe, expect, it } from 'vitest';
import type { GateSpec } from '../src/sim/level.ts';
import { MARCH_SPEED, STEPS_PER_SECOND } from '../src/sim/rules.ts';
import { stressLevel } from '../src/sim/stress.ts';
import { isOver, newWorld, startAt, step, type World } from '../src/sim/world.ts';
import { casual, greedy, play } from '../tools/bots.ts';
import { readLevels } from '../tools/levels.ts';
import { usualPerks } from '../tools/usual.ts';
import { after, happened, lane, run } from './lane.ts';

const levels = readLevels();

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
  /** A row with the same gate on both sides. */
  const both = (gate: GateSpec, at = 30) => lane({ rows: [{ at, gates: [gate, gate] }] });

  it.each([-2, 2])('take the crew through the side its middle is on (%d)', (x) => {
    const world = newWorld(lane({ rows: [{ at: 6, gates: [{ kind: 'add', value: 5 }, { kind: 'times', value: 3 }] }] }), 1);
    const wanted = world.gates.find((gate) => Math.sign(gate.x) === Math.sign(x))!;
    const events = run(world, x, (w) => w.nextGate > 0);
    const passed = events.filter((event) => event.type === 'gate');
    expect(passed).toHaveLength(1);
    expect(passed[0]).toMatchObject({ prize: { kind: wanted.kind }, before: 10, after: wanted.kind === 'add' ? 15 : 30 });
    expect(world.crew.count).toBe(passed[0].after);
  });

  it('rise by one for every so many shots, on the side that is shot at', () => {
    const world = newWorld(both({ kind: 'add', value: -5, cost: 10 }), 1);
    const events = run(world, -3, (w) => w.walked > 25);
    const [left, right] = world.gates;
    const hits = events.filter(({ type }) => type === 'hit').length;
    expect(hits).toBeGreaterThan(50);
    expect(left.value).toBe(-5 + Math.floor(hits / 10));
    expect(right.value).toBe(-5);
  });

  it('can turn the whole crew away', () => {
    const world = newWorld(both({ kind: 'add', value: -50 }, 6), 1);
    run(world, 1, isOver);
    expect(world.phase).toBe('lost');
    expect(world.crew.count).toBe(0);
  });

  it('let shots through when shooting them does nothing', () => {
    const world = newWorld({ ...both({ kind: 'add', value: 5 }), hordes: [{ at: 34, kind: 'bouncer', guards: 1, health: 1, x: 1, width: 0 }] }, 1);
    run(world, () => world.guards.find(({ health }) => health > 0)?.x ?? 0, (w) => w.walked > 28);
    expect(world.knockedOut).toBe(1);
  });

  it('hand out weapons, and a faster or slower throw', () => {
    const armed = newWorld(both({ kind: 'weapon', weapon: 'cake' }, 6), 1);
    run(armed, 1, (w) => w.nextGate > 0);
    expect(armed.crew).toMatchObject({ weapon: 'cake', count: 10 });

    const shotsIn = (value: number) => {
      const world = newWorld(both({ kind: 'rate', value }, 6), 1);
      run(world, 1, (w) => w.nextGate > 0);
      const { next } = world.throwing;
      run(world, 1, after(10));
      return world.throwing.next - next;
    };
    expect(shotsIn(0)).toBeCloseTo(300, -1);
    expect(shotsIn(50)).toBeCloseTo(450, -1);
    expect(shotsIn(-20)).toBeCloseTo(240, -1);
    // Stays within bounds, however many of them there are.
    expect(shotsIn(900)).toBeCloseTo(750, -1);
  });

  it('do nothing while they are locked, and open when they have been shot often enough', () => {
    const shut = newWorld(both({ kind: 'add', value: 5, lock: 5000 }), 1);
    const events = run(shut, 2, (w) => w.nextGate > 0);
    expect(events.map(({ type }) => type)).toContain('gateShut');
    expect(shut.crew.count).toBe(10);

    const opened = newWorld(both({ kind: 'add', value: 5, lock: 40 }), 1);
    expect(run(opened, 2, (w) => w.nextGate > 0).filter(({ type }) => type === 'gateOpened')).toHaveLength(1);
    expect(opened.crew.count).toBe(15);
  });

  it('keep a hidden value until they are shot, but still do what they do', () => {
    const world = newWorld(both({ kind: 'add', value: -4, hidden: 5000 }), 1);
    run(world, 2, (w) => w.nextGate > 0);
    expect(world.gates.every(({ hidden }) => hidden > 0)).toBe(true);
    expect(world.crew.count).toBe(6);
  });

  it('slide from side to side without leaving the lane, and can be missed', () => {
    const alone = newWorld(lane({ rows: [{ at: 60, gates: [{ kind: 'add', value: 5 }, null], slides: 4 }] }), 3);
    const [gate] = alone.gates;
    const seen: number[] = [];
    run(alone, () => {
      seen.push(gate.x);
      return gate.x > 0 ? -4 : 4;
    }, (w) => w.nextGate > 0);
    expect(Math.min(...seen) - gate.half).toBeCloseTo(-4, 1);
    expect(Math.max(...seen) + gate.half).toBeCloseTo(4, 1);
    expect(alone.crew.count).toBe(10);
  });

  it('keep what stands in front of them on the same side, whichever way they are swapped', () => {
    const level = lane({ rows: [{ at: 60, gates: [{ kind: 'add', value: 1 }, { kind: 'times', value: 2 }] }], hordes: [{ at: 40, kind: 'bouncer', guards: 1, health: 1, x: 2, width: 0 }] });
    const sides = new Set<number>();
    for (let seed = 0; seed < 20; seed++) {
      const world = newWorld(level, seed);
      const better = Math.sign(world.gates.find(({ kind }) => kind === 'times')!.x);
      expect(Math.sign(world.guards.find(({ health }) => health > 0)!.x)).toBe(better);
      sides.add(better);
    }
    expect(sides.size).toBe(2);
  });
});

describe('a whole run', () => {
  /** Every step of a run by the same player, as text. */
  function trace(seed: number): string {
    const world = newWorld(levels.at(-1)!, seed);
    const player = casual(7);
    const steps: string[] = [];
    while (!isOver(world)) {
      step(world, { x: player(world) });
      if (world.tick % 120 === 0) steps.push(JSON.stringify(world));
    }
    return steps.join('\n');
  }

  it('is the same every time from the same seed, and different from another', () => {
    const first = trace(5);
    expect(trace(5) === first).toBe(true);
    expect(trace(6) === first).toBe(false);
  });

  it('can start part of the way up the lane', () => {
    const world = newWorld(levels[0], 1);
    startAt(world, 200, 77, 'laser');
    expect(world.gates[world.nextGate].at).toBeGreaterThan(200);
    step(world, { x: 0 });
    expect(world.crew).toMatchObject({ count: 77, weapon: 'laser' });
    expect(world.guards.slice(0, world.awake).every(({ at }) => at > 190)).toBe(true);
  });
});

describe.each(levels.map((level, i) => ({ level, number: i + 1, name: level.name })))('level $number, $name', ({ level }) => {
  /** Everything a world is made of, by identity. */
  const parts = (world: World) => new Set<object>([...world.shots, ...world.guards, ...world.gates, ...world.things, ...world.blasts, ...world.events]);

  it('makes nothing new during a run, changes nothing in the level, and keeps its numbers in bounds', () => {
    const text = JSON.stringify(level);
    const world = newWorld(level, 4);
    const before = parts(world);
    const player = greedy();
    let furthest = 0;
    while (!isOver(world)) {
      step(world, { x: player(world) });
      expect(Number.isInteger(world.crew.count) && world.crew.count >= 0).toBe(true);
      for (let i = 0; i < world.awake; i++) furthest = Math.max(furthest, Math.abs(world.guards[i].x));
    }
    const now = parts(world);
    expect(now.size).toBe(before.size);
    expect([...now].every((part) => before.has(part))).toBe(true);
    expect(JSON.stringify(level)).toBe(text);
    expect(furthest).toBeLessThan(4);
  });

  it('takes one to two minutes', () => {
    const { seconds } = play(level, 2, greedy(), usualPerks(levels.indexOf(level) + 1));
    expect(seconds).toBeGreaterThan(50);
    expect(seconds).toBeLessThan(120);
  });
});

describe('the stress test', () => {
  it('stays as crowded as the performance targets for as long as it runs', () => {
    const world = newWorld(stressLevel(2), 1);
    const inSight = () => {
      let many = world.awake;
      for (let i = world.asleep; i < world.guards.length && world.guards[i].at - world.walked < 95; i++) many += 1;
      return many;
    };
    let guards = 0;
    let shots = 0;
    const weapons = new Set<string>();
    const steps = 2 * 60 * STEPS_PER_SECOND;
    for (let i = 0; i < steps; i++) {
      step(world, { x: Math.sin(i / 90) * 1.4 });
      guards += inSight();
      shots += world.flying;
      weapons.add(world.crew.weapon);
    }
    expect(world.phase).toBe('marching');
    expect(happened(world).length).toBeGreaterThan(0);
    expect(weapons.size).toBe(4);
    expect(world.crew.count).toBeGreaterThan(1000);
    expect(guards / steps).toBeGreaterThan(390);
    expect(shots / steps).toBeGreaterThan(240);
  });
});
