/** What the tests of the rules share. */
import type { HordeSpec, Level } from '../src/sim/level.ts';
import { STEPS_PER_SECOND } from '../src/sim/rules.ts';
import { isOver, step, type RunEvent, type World } from '../src/sim/world.ts';

/** An empty lane with whatever a test puts on it. */
export const lane = (parts: Partial<Level> = {}): Level => ({
  name: 'Test',
  world: 'backyard',
  crew: 10,
  rows: [],
  hordes: [],
  hazards: [],
  crates: [],
  lights: [],
  boss: { kind: 'dad', at: 1000, health: 100 },
  ...parts,
});

export const horde = (parts: Partial<HordeSpec> = {}): HordeSpec => ({ at: 20, kind: 'bouncer', guards: 1, health: 1, x: 0, width: 0, ...parts });

/** Copies of what happened in the last step, because the world uses its events again. */
export const happened = (world: World): RunEvent[] => structuredClone(world.events.slice(0, world.happened));

/** Runs until `until` says stop, steering to `x`, and returns everything that happened. */
export function run(world: World, x: number | ((world: World) => number), until: (world: World) => boolean): RunEvent[] {
  const events: RunEvent[] = [];
  for (let i = 0; i < 20_000 && !until(world) && !isOver(world); i++) {
    step(world, { x: typeof x === 'number' ? x : x(world) });
    events.push(...happened(world));
  }
  return events;
}

export const after = (seconds: number) => {
  let end: number | null = null;
  return (world: World) => world.tick >= (end ??= world.tick + seconds * STEPS_PER_SECOND);
};

/** A lane on which nobody throws anything, to look at one thing at a time. */
export function quiet(world: World): World {
  world.throwing.due = -1e9;
  return world;
}

/** The guards of the level itself, without those that wait for a boss to call. */
export const guardsOf = (world: World) => world.guards.filter(({ at }) => at > 0);
