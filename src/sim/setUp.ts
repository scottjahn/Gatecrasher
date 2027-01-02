/** Lays out a level for a run. */
import type { Prize } from './gates.ts';
import type { GateSpec, HazardSpec, Level, PrizeSpec } from './level.ts';
import { NO_PERKS, type Perks } from './perks.ts';
import { next, type Rng } from './rng.ts';
import {
  BOSS_STOP,
  CRATE_RADIUS,
  GUARDS,
  LANE_WIDTH,
  MOST_CALLED,
  MOST_SHOTS,
  MOST_THROWERS,
  SLIDING_HALF_WIDTH,
  SPEAKER_RADIUS,
  SPRINKLER_RADIUS,
  TOWER_RADIUS,
  TRAMPOLINE_RADIUS,
  type WeaponName,
} from './rules.ts';
import { inLane, type Blast, type Gate, type Guard, type Light, type RunEvent, type Shot, type Thing, type World } from './state.ts';

/** Things that can happen in one step. More than that and the last ones go unseen. */
const MOST_EVENTS = 512;
const MOST_BLASTS = 128;
const RADII: Record<HazardSpec['kind'], number> = { speaker: SPEAKER_RADIUS, tower: TOWER_RADIUS, sprinkler: SPRINKLER_RADIUS };

const prizeOf = ({ kind, value = 0, weapon = undefined }: PrizeSpec): Prize => ({ kind, value, weapon: weapon ?? null });

const newGuard = (): Guard => ({ id: 0, kind: 'bouncer', x: 0, at: 0, was: 0, health: 0, strong: 1, clock: 0, aim: 0 });

export function newWorld(level: Level, seed: number, perks: Readonly<Perks> = NO_PERKS): World {
  const rng: Rng = { state: seed | 0 };
  const rows = [...level.rows].sort((a, b) => a.at - b.at);
  // Each row of gates is swapped left to right by chance, together with all that comes between it and the row before. So
  // no two runs are alike, while what stands in front of which gate stays as it was laid out.
  const sides = Array.from({ length: rows.length + 1 }, () => (next(rng) < 0.5 ? -1 : 1));
  const sideAt = (at: number) => sides[rows.filter((row) => row.at < at).length];

  const gates = rows.flatMap(({ at, gates: pair, slides = 0 }) => {
    const alone = pair.includes(null);
    const half = slides ? SLIDING_HALF_WIDTH : LANE_WIDTH / 4;
    const reach = slides ? LANE_WIDTH / 2 - half * (alone ? 1 : 2) : 0;
    const phase = next(rng);
    const made = pair.map((spec, i): Gate | null => {
      if (!spec) return null;
      const { cost = 0, lock = 0, hidden = 0, rise = 1 }: GateSpec = spec;
      const middle = slides && alone ? 0 : (i ? 1 : -1) * half * sideAt(at);
      return { ...prizeOf(spec), x: middle, half, at, middle, reach, seconds: slides, phase, cost, lock, hidden, charge: 0, rise };
    });
    return made.filter((gate) => gate !== null).sort((a, b) => a.x - b.x);
  });

  const guards = level.hordes.flatMap(({ at, kind, guards: many, health, strong = 1, x, width }) => {
    const { radius } = GUARDS[kind];
    const middle = x * sideAt(at);
    const perRow = Math.max(1, Math.floor(width / (radius * 2.3)));
    return Array.from({ length: many }, (_, i): Guard => {
      const across = perRow === 1 ? 0 : ((i % perRow) / (perRow - 1) - 0.5) * (width - radius * 2);
      const deep = at + Math.floor(i / perRow) * radius * 2.64 + next(rng) * 0.4;
      return {
        ...newGuard(),
        kind,
        x: inLane(middle + across + (next(rng) - 0.5) * 0.3, radius),
        at: deep,
        was: deep,
        health,
        strong,
        // Photographers do not all press the button at once.
        clock: next(rng),
      };
    });
  });
  guards.sort((a, b) => a.at - b.at);
  // The first ones have not been called, and wait outside the lane until a boss does.
  guards.unshift(...Array.from({ length: MOST_CALLED }, newGuard));
  guards.forEach((guard, id) => (guard.id = id));

  const things = [
    ...level.hazards.map(({ at, kind, x, reach = 0, seconds = 0, health = 0 }): Thing => {
      const middle = x * sideAt(at);
      return { kind, x: middle, at, radius: RADII[kind], health, full: health, turn: 0, gone: false, prize: null, middle, reach, seconds, phase: next(rng) };
    }),
    ...level.crates.map(({ at, x, health, gives }): Thing => {
      const middle = x * sideAt(at);
      return { kind: 'crate', x: middle, at, radius: CRATE_RADIUS, health, full: health, turn: 0, gone: false, prize: prizeOf(gives), middle, reach: 0, seconds: 0, phase: 0 };
    }),
    ...(level.trampolines ?? []).map(({ at, x, reach = 0, seconds = 0 }): Thing => {
      const middle = x * sideAt(at);
      return { kind: 'trampoline', x: middle, at, radius: TRAMPOLINE_RADIUS, health: 0, full: 0, turn: 0, gone: false, prize: null, middle, reach, seconds, phase: next(rng) };
    }),
  ].sort((a, b) => a.at - b.at);

  const lights = level.lights
    .map(({ at, long, x, reach, seconds }): Light => {
      const middle = x * sideAt(at);
      return { x: middle, at, until: at + long, middle, reach, seconds, phase: next(rng) };
    })
    .sort((a, b) => a.at - b.at);

  const { boss, wind } = level;
  return {
    tick: 0,
    phase: 'marching',
    rng,
    perks: { ...perks },
    walked: 0,
    crew: { x: 0, count: level.crew + perks.crew, weapon: level.weapon ?? 'confetti', rate: 1, dazzled: 0, lit: false, air: 0, flight: 0 },
    throwing: { due: 0, next: 0, most: level.throwers ?? MOST_THROWERS },
    shots: Array.from({ length: MOST_SHOTS }, (): Shot => ({ weapon: 'confetti', x: 0, at: 0, until: 0, strength: 0, aside: 0 })),
    flying: 0,
    guards,
    awake: 0,
    asleep: MOST_CALLED,
    gates,
    nextGate: 0,
    things,
    nextThing: 0,
    lights,
    nextLight: 0,
    wind: { now: 0, middle: 0, reach: wind?.reach ?? 0, seconds: wind?.seconds ?? 0, phase: wind ? next(rng) : 0 },
    boss: {
      kind: boss.kind,
      x: 0,
      at: boss.at,
      health: boss.health,
      full: boss.health,
      awake: 0,
      move: 0,
      clock: 0,
      angry: false,
      warning: false,
      strips: [{ x: 0, half: 0 }, { x: 0, half: 0 }],
      gap: 0,
      calls: { ...(boss.calls ?? { guards: 0, health: 1 }) },
    },
    blasts: Array.from({ length: MOST_BLASTS }, (): Blast => ({ x: 0, at: 0, radius: 0, power: 0, heavy: 0, takes: 0 })),
    lit: 0,
    knockedOut: 0,
    owed: 0,
    events: Array.from({ length: MOST_EVENTS }, (): RunEvent => ({ type: 'hit', x: 0, at: 0, prize: null, guard: 'bouncer', before: 0, after: 0 })),
    happened: 0,
  };
}

/** Starts a run part of the way up the lane, for trying out one spot of a level. */
export function startAt(world: World, wanted: number, count: number, weapon: WeaponName): void {
  // Never behind the boss.
  const at = Math.min(wanted, world.boss.at - BOSS_STOP - 1);
  world.walked = at;
  world.crew.count = count;
  world.crew.weapon = weapon;
  while (world.nextGate < world.gates.length && world.gates[world.nextGate].at <= at) world.nextGate += 1;
  while (world.nextThing < world.things.length && world.things[world.nextThing].at <= at) world.nextThing += 1;
  while (world.asleep < world.guards.length && world.guards[world.asleep].at <= at) world.asleep += 1;
}
