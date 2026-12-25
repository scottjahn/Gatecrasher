/** The state of a run and the only way it moves on. Nothing here may touch the screen, a clock or `Math.random`. */
import { footprint, forwards, shown, sideways, steerLimit } from './formation.ts';
import { through, type GateSum } from './gates.ts';
import type { Level } from './level.ts';
import { next, type Rng } from './rng.ts';
import {
  BOSS_GRABS,
  BOSS_RADIUS,
  BOSS_SPEED,
  BOSS_STOP,
  BOSS_SWAY,
  GUARD_CHASES,
  GUARD_RADIUS,
  GUARD_SIDE_SPEED,
  GUARD_SPEED,
  GUARD_WAKES,
  LANE_WIDTH,
  MARCH_SPEED,
  MOST_THROWERS,
  RANGE,
  SHOT_RADIUS,
  SHOT_SPEED,
  SLAM_EVERY,
  SLAM_HALF_WIDTH,
  SLAM_LEAST,
  SLAM_SHARE,
  SLAM_WARNING,
  STEER_SPEED,
  STEPS_PER_SECOND,
  THROWS_PER_SECOND,
} from './rules.ts';

const STEP = 1 / STEPS_PER_SECOND;

/** In every place `x` is metres from the middle of the lane and `at` metres from the start. */
export interface Shot {
  x: number;
  at: number;
  /** Where it falls to the ground. */
  until: number;
  power: number;
}

export interface Guard {
  id: number;
  x: number;
  at: number;
  health: number;
}

export interface Gate extends GateSum {
  /** -1 is the left half of the lane, 1 the right. */
  side: -1 | 1;
  at: number;
  cost: number;
  /** Shots taken towards the next rise. */
  charge: number;
}

export interface Boss {
  x: number;
  at: number;
  health: number;
  full: number;
  /** Steps since the crew stopped in front of him. */
  awake: number;
  /** Middle of the strip of ground he is about to hit, or `null` between blows. */
  target: number | null;
}

export type Phase = 'marching' | 'boss' | 'won' | 'lost';

/** Things that happened in the last step, for the screen and later the sound. The rules never read them. */
export type RunEvent =
  | { type: 'hit'; x: number; at: number }
  | { type: 'guardOut'; x: number; at: number }
  | { type: 'bump'; x: number; at: number }
  | { type: 'gateRaised'; gate: Gate }
  | { type: 'gate'; gate: Gate; before: number; after: number }
  | { type: 'slam'; x: number; lost: number }
  | { type: 'won' }
  | { type: 'lost' };

export interface World {
  tick: number;
  phase: Phase;
  rng: Rng;
  /** Metres the crew has come up the lane. */
  walked: number;
  crew: { x: number; count: number };
  /** Throws owed, as a fraction of one, and whose turn it is. */
  throwing: { due: number; next: number };
  shots: Shot[];
  guards: Guard[];
  /** In order along the lane. */
  gates: Gate[];
  boss: Boss;
  /** Guards knocked out by shots. */
  knockedOut: number;
  /** Part of a member the boss has grabbed so far. */
  grabbed: number;
  events: RunEvent[];
}

/** What the player asks for in a step: where the middle of the crew should be. */
export interface Steering {
  x: number;
}

export function newWorld(level: Level, seed: number): World {
  const rng: Rng = { state: seed | 0 };
  // Swapping left and right makes each run differ, while the choices in it stay as they were laid out.
  const gates = level.rows.flatMap(({ at, gates: pair }) => {
    const [left, right] = next(rng) < 0.5 ? pair : [pair[1], pair[0]];
    return [left, right].flatMap((gate, i): Gate[] => (gate ? [{ ...gate, side: i ? 1 : -1, at, charge: 0 }] : []));
  });
  const guards = level.hordes.flatMap(({ at, guards: many, health, x, width }) => {
    const middle = next(rng) < 0.5 ? x : -x;
    const perRow = Math.max(1, Math.floor(width / (GUARD_RADIUS * 2.3)));
    return Array.from({ length: many }, (_, i): Guard => {
      const across = perRow === 1 ? 0 : ((i % perRow) / (perRow - 1) - 0.5) * (width - GUARD_RADIUS * 2);
      return {
        id: 0,
        x: inLane(middle + across + (next(rng) - 0.5) * 0.3, GUARD_RADIUS),
        at: at + Math.floor(i / perRow) * 0.95 + next(rng) * 0.4,
        health,
      };
    });
  });
  guards.forEach((guard, id) => (guard.id = id));
  return {
    tick: 0,
    phase: 'marching',
    rng,
    walked: 0,
    crew: { x: 0, count: level.crew },
    throwing: { due: 0, next: 0 },
    shots: [],
    guards,
    gates,
    boss: { x: 0, at: level.boss.at, health: level.boss.health, full: level.boss.health, awake: 0, target: null },
    knockedOut: 0,
    grabbed: 0,
    events: [],
  };
}

export const isOver = ({ phase }: World): boolean => phase === 'won' || phase === 'lost';

/** Moves the world on by one step. `world.events` then holds what happened in it. */
export function step(world: World, steering: Steering): void {
  world.events.length = 0;
  if (isOver(world)) return;
  world.tick += 1;
  steer(world, steering.x);
  if (world.phase === 'marching') march(world);
  throwShots(world);
  moveShots(world);
  moveGuards(world);
  if (world.phase === 'boss') moveBoss(world);
  if (world.crew.count <= 0) end(world, 'lost');
  else if (world.boss.health <= 0) end(world, 'won');
}

function end(world: World, phase: 'won' | 'lost'): void {
  world.phase = phase;
  world.crew.count = Math.max(0, world.crew.count);
  world.shots.length = 0;
  world.events.push({ type: phase });
}

function inLane(x: number, radius: number): number {
  const limit = LANE_WIDTH / 2 - radius;
  return Math.min(limit, Math.max(-limit, x));
}

function steer({ crew }: World, wanted: number): void {
  const limit = steerLimit(crew.count);
  const goal = Math.min(limit, Math.max(-limit, wanted));
  const most = STEER_SPEED * STEP;
  crew.x += Math.min(most, Math.max(-most, goal - crew.x));
}

function march(world: World): void {
  world.walked += MARCH_SPEED * STEP;
  while (world.gates.length && world.gates[0].at <= world.walked) goThrough(world, world.gates[0].at);
  if (world.walked >= world.boss.at - BOSS_STOP) world.phase = 'boss';
}

/** The middle of the crew decides which gate everyone takes. */
function goThrough(world: World, at: number): void {
  const { crew } = world;
  const row = world.gates.filter((gate) => gate.at === at);
  world.gates.splice(0, row.length);
  const gate = row.find(({ side }) => side === (crew.x < 0 ? -1 : 1));
  if (!gate) return;
  const before = crew.count;
  crew.count = through(gate, before);
  world.events.push({ type: 'gate', gate, before, after: crew.count });
}

function throwShots(world: World): void {
  const { crew, throwing } = world;
  const throwers = Math.min(crew.count, MOST_THROWERS);
  throwing.due += throwers * THROWS_PER_SECOND * STEP;
  while (throwing.due >= 1) {
    throwing.due -= 1;
    // Going round the crew in turn spreads the shots over its whole width.
    const thrower = throwing.next++ % shown(crew.count);
    const at = world.walked + forwards(thrower, crew.count);
    world.shots.push({ x: crew.x + sideways(thrower, crew.count), at, until: world.walked + RANGE, power: crew.count / throwers });
  }
}

function moveShots(world: World): void {
  const { shots } = world;
  // Most guards are still far up the lane, out of reach of any shot.
  const near = world.guards.filter(({ at }) => at < world.walked + RANGE + 1);
  let kept = 0;
  for (const shot of shots) {
    const from = shot.at;
    shot.at += SHOT_SPEED * STEP;
    if (!strike(world, near, shot, from) && shot.at < shot.until) shots[kept++] = shot;
  }
  shots.length = kept;
}

/** Whether the shot hit something on its way from `from` to where it is now. The nearest thing takes it. */
function strike(world: World, near: Guard[], shot: Shot, from: number): boolean {
  const { gates, guards, boss } = world;
  let nearest = Infinity;
  let guard: Guard | null = null;
  let gate: Gate | null = null;
  for (const other of near) {
    if (Math.abs(other.x - shot.x) > GUARD_RADIUS + SHOT_RADIUS || other.at + GUARD_RADIUS < from) continue;
    const front = other.at - GUARD_RADIUS;
    if (front <= shot.at && front < nearest) {
      nearest = front;
      guard = other;
    }
  }
  for (const other of gates) {
    if (other.at < from || other.at > shot.at || Math.sign(shot.x || 1) !== other.side || other.at >= nearest) continue;
    nearest = other.at;
    guard = null;
    gate = other;
  }
  if (gate) {
    raise(world, gate);
  } else if (guard) {
    guard.health -= shot.power;
    if (guard.health > 0) {
      world.events.push({ type: 'hit', x: shot.x, at: nearest });
    } else {
      world.knockedOut += 1;
      world.events.push({ type: 'guardOut', x: guard.x, at: guard.at });
      guards.splice(guards.indexOf(guard), 1);
      near.splice(near.indexOf(guard), 1);
    }
  } else if (world.phase === 'boss' && shot.at >= boss.at - BOSS_RADIUS && Math.abs(shot.x - boss.x) <= BOSS_RADIUS + SHOT_RADIUS) {
    boss.health = Math.max(0, boss.health - shot.power);
    world.events.push({ type: 'hit', x: shot.x, at: boss.at - BOSS_RADIUS });
  } else {
    return false;
  }
  return true;
}

function raise(world: World, gate: Gate): void {
  gate.charge += 1;
  world.events.push({ type: 'hit', x: (gate.side * LANE_WIDTH) / 4, at: gate.at });
  if (gate.charge < gate.cost) return;
  gate.charge = 0;
  gate.value += 1;
  world.events.push({ type: 'gateRaised', gate });
}

function moveGuards(world: World): void {
  const { crew, guards, walked } = world;
  let kept = 0;
  for (const guard of guards) {
    const ahead = guard.at - walked;
    if (ahead < GUARD_WAKES) guard.at -= GUARD_SPEED * STEP;
    const { halfWidth, halfLength } = footprint(crew.count);
    if (ahead < GUARD_CHASES && ahead > -halfLength) {
      const most = GUARD_SIDE_SPEED * STEP;
      guard.x = inLane(guard.x + Math.min(most, Math.max(-most, crew.x - guard.x)), GUARD_RADIUS);
    }
    const across = (guard.x - crew.x) / (halfWidth + GUARD_RADIUS);
    const along = (guard.at - walked) / (halfLength + GUARD_RADIUS);
    if (crew.count > 0 && across * across + along * along < 1) {
      // One for one: the guard drags one member off the premises.
      crew.count -= 1;
      world.events.push({ type: 'bump', x: guard.x, at: guard.at });
    } else if (ahead > -12) {
      guards[kept++] = guard;
    }
  }
  guards.length = kept;
}

function moveBoss(world: World): void {
  const { boss, crew } = world;
  boss.awake += 1;
  const time = boss.awake * STEP;
  boss.x = BOSS_SWAY * Math.sin(time * 0.9);
  const { halfLength } = footprint(crew.count);
  if (boss.at - world.walked > halfLength + BOSS_RADIUS) {
    boss.at -= BOSS_SPEED * STEP;
  } else {
    world.grabbed += BOSS_GRABS * STEP;
    while (world.grabbed >= 1 && crew.count > 0) {
      world.grabbed -= 1;
      crew.count -= 1;
      world.events.push({ type: 'bump', x: crew.x, at: world.walked + halfLength });
    }
  }

  const inTurn = time % SLAM_EVERY;
  if (inTurn < SLAM_EVERY - SLAM_WARNING) {
    if (boss.target !== null) slam(world, boss.target);
    boss.target = null;
  } else {
    boss.target ??= crew.x;
  }
}

function slam(world: World, x: number): void {
  const { crew } = world;
  // Standing half out of the strip is enough to be missed.
  const caught = Math.abs(crew.x - x) < SLAM_HALF_WIDTH;
  const lost = caught ? Math.min(crew.count, Math.max(SLAM_LEAST, Math.round(crew.count * SLAM_SHARE))) : 0;
  crew.count -= lost;
  world.events.push({ type: 'slam', x, lost });
}
