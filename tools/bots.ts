/** Players made of code, for tuning. `npm run bots` lets each play many runs and prints how they went. */
import { halfLength } from '../src/sim/formation.ts';
import { through } from '../src/sim/gates.ts';
import { FIRST_RUN, type Level } from '../src/sim/level.ts';
import { next, type Rng } from '../src/sim/rng.ts';
import { RANGE, SLAM_HALF_WIDTH, STEPS_PER_SECOND } from '../src/sim/rules.ts';
import { isOver, newWorld, step, type World } from '../src/sim/world.ts';

/** Says where the middle of the crew should be. */
export type Bot = (world: World) => number;

/** Stands still. */
export const idle = (): Bot => () => 0;

/** Wanders to a new place every second. */
export const random = (seed: number): Bot => {
  const rng: Rng = { state: seed };
  let x = 0;
  return (world) => {
    if (world.tick % STEPS_PER_SECOND === 0) x = next(rng) * 6 - 3;
    return x;
  };
};

/** Takes the gate that is better right now, shoots what is in front of it on that side, and dodges the boss. */
export const sensible = (): Bot => (world) => {
  const { gates, nextGate, guards, awake, crew, walked, boss, phase } = world;
  if (phase === 'boss') {
    if (boss.target === null) return boss.x;
    const away = SLAM_HALF_WIDTH + 0.3;
    return boss.target > 0 ? boss.target - away : boss.target + away;
  }
  const row = gates.slice(nextGate, nextGate + 2).filter(({ at }) => at === gates[nextGate].at);
  let side = 0;
  if (row.length && row[0].at - walked < RANGE) {
    const worth = (which: number) => {
      const gate = row.find((other) => other.side === which);
      return gate ? through(gate, crew.count) : crew.count;
    };
    side = worth(-1) > worth(1) ? -1 : 1;
  }
  const front = -halfLength(crew.count);
  for (let i = 0; i < awake; i++) {
    const { x, at } = guards[i];
    if (at - walked > front && at - walked < RANGE && (side === 0 || Math.sign(x) === side)) return x;
  }
  return side * 2;
};

/** The sensible player with human hands: it looks up twice a second and never lands quite where it meant to. */
export const casual = (seed: number): Bot => {
  const rng: Rng = { state: seed };
  const plan = sensible();
  let x = 0;
  return (world) => {
    if (world.tick % (STEPS_PER_SECOND / 2) === 0) x = plan(world) + (next(rng) - 0.5) * 2;
    return x;
  };
};

export interface Result {
  won: boolean;
  seconds: number;
  /** Crew at the end, and the biggest it ever was. */
  crew: number;
  most: number;
  /** Crew just before each row of gates, and when the boss came into view. */
  along: number[];
  mostShots: number;
}

export function play(level: Level, seed: number, bot: Bot): Result {
  const world = newWorld(level, seed);
  const along: number[] = [];
  let passed = 0;
  let most = 0;
  let mostShots = 0;
  let count = world.crew.count;
  while (!isOver(world) && world.tick < STEPS_PER_SECOND * 300) {
    const { phase } = world;
    step(world, { x: bot(world) });
    if (world.nextGate > passed || (phase === 'marching' && world.phase === 'boss')) along.push(count);
    passed = world.nextGate;
    count = world.crew.count;
    most = Math.max(most, count);
    mostShots = Math.max(mostShots, world.flying);
  }
  return { won: world.phase === 'won', seconds: world.tick / STEPS_PER_SECOND, crew: count, most, along, mostShots };
}

if (import.meta.main) {
  const RUNS = 40;
  const mean = (list: number[]) => Math.round(list.reduce((sum, n) => sum + n, 0) / Math.max(1, list.length));
  const players: [string, (seed: number) => Bot][] = [['idle', idle], ['random', random], ['casual', casual], ['sensible', sensible]];
  for (const [name, make] of players) {
    const results = Array.from({ length: RUNS }, (_, seed) => play(FIRST_RUN, seed, make(seed)));
    const stops = Math.max(...results.map(({ along }) => along.length));
    const along = Array.from({ length: stops }, (_, i) => mean(results.filter((r) => r.along.length > i).map((r) => r.along[i])));
    console.log(
      `${name.padEnd(9)} wins ${((100 * results.filter(({ won }) => won).length) / RUNS).toFixed(0)}%, ` +
        `${mean(results.map(({ seconds }) => seconds))} s, crew at the end ${mean(results.map(({ crew }) => crew))}, ` +
        `most ${mean(results.map(({ most }) => most))}, shots ${Math.max(...results.map(({ mostShots }) => mostShots))}, along the way ${along.join(' ')}`,
    );
  }
}
