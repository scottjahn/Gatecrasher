/**
 * The state of a run and the only way it moves on. Nothing here may touch the screen, a clock or `Math.random`.
 *
 * Everything a run needs is made before it starts. A step only moves things about in those lists, so the browser never
 * has to stop the game to clear up memory.
 */
import { forwards, halfLength, halfWidth, shown, sideways, steerLimit } from './formation.ts';
import { through, type GateSum } from './gates.ts';
import { Grid, type Box } from './grid.ts';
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
  MOST_AWAKE,
  MOST_SHOTS,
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
/** Things that can happen in one step. More than that and the last ones go unseen. */
const MOST_EVENTS = 512;
/** Guards this far behind the crew are forgotten. */
const LEFT_BEHIND = -12;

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
  /** At 0 the guard is out, and leaves the list in the same step. */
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

/**
 * Something that happened in the last step, for the screen and later the sound. The rules never read it. These are
 * reused as well, so copy out what has to last.
 */
export interface RunEvent {
  type: 'hit' | 'guardOut' | 'bump' | 'gateRaised' | 'gate' | 'slam' | 'won' | 'lost';
  x: number;
  at: number;
  /** The gate that was raised or gone through. */
  gate: Gate | null;
  /** The crew before and after a gate or a slam. */
  before: number;
  after: number;
}

export interface World {
  tick: number;
  phase: Phase;
  rng: Rng;
  /** Metres the crew has come up the lane. */
  walked: number;
  crew: { x: number; count: number };
  /** Throws owed, as a fraction of one, whose turn it is, and how many throw one by one. */
  throwing: { due: number; next: number; most: number };
  /** Only the first `flying` are in the air. */
  shots: Shot[];
  flying: number;
  /**
   * The first `awake` are on their way to the crew. From `asleep` on they have not noticed it yet, in order along the
   * lane. Those in between are out of the run.
   */
  guards: Guard[];
  awake: number;
  asleep: number;
  /** In order along the lane. Those before `nextGate` are behind the crew. */
  gates: Gate[];
  nextGate: number;
  boss: Boss;
  /** Guards knocked out by shots. */
  knockedOut: number;
  /** Part of a member the boss has grabbed so far. */
  grabbed: number;
  /** Only the first `happened` are from the last step. */
  events: RunEvent[];
  happened: number;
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
  guards.sort((a, b) => a.at - b.at);
  guards.forEach((guard, id) => (guard.id = id));
  return {
    tick: 0,
    phase: 'marching',
    rng,
    walked: 0,
    crew: { x: 0, count: level.crew },
    throwing: { due: 0, next: 0, most: level.throwers ?? MOST_THROWERS },
    shots: Array.from({ length: MOST_SHOTS }, () => ({ x: 0, at: 0, until: 0, power: 0 })),
    flying: 0,
    guards,
    awake: 0,
    asleep: 0,
    gates,
    nextGate: 0,
    boss: { x: 0, at: level.boss.at, health: level.boss.health, full: level.boss.health, awake: 0, target: null },
    knockedOut: 0,
    grabbed: 0,
    events: Array.from({ length: MOST_EVENTS }, (): RunEvent => ({ type: 'hit', x: 0, at: 0, gate: null, before: 0, after: 0 })),
    happened: 0,
  };
}

export const isOver = ({ phase }: World): boolean => phase === 'won' || phase === 'lost';

/** Moves the world on by one step. */
export function step(world: World, steering: Steering): void {
  world.happened = 0;
  if (isOver(world)) return;
  world.tick += 1;
  steer(world, steering.x);
  if (world.phase === 'marching') march(world);
  wakeGuards(world);
  throwShots(world);
  moveShots(world);
  moveGuards(world);
  if (world.phase === 'boss') moveBoss(world);
  if (world.crew.count <= 0) end(world, 'lost');
  else if (world.boss.health <= 0) end(world, 'won');
}

function tell(world: World, type: RunEvent['type'], x: number, at: number, gate: Gate | null = null, before = 0, after = 0): void {
  const { events } = world;
  const event = events[Math.min(world.happened, events.length - 1)];
  world.happened = Math.min(world.happened + 1, events.length);
  event.type = type;
  event.x = x;
  event.at = at;
  event.gate = gate;
  event.before = before;
  event.after = after;
}

function end(world: World, phase: 'won' | 'lost'): void {
  world.phase = phase;
  world.crew.count = Math.max(0, world.crew.count);
  world.flying = 0;
  tell(world, phase, world.crew.x, world.walked);
}

/** Trades places in a list, so that nothing is ever thrown away. */
function swap<T>(list: T[], a: number, b: number): void {
  const kept = list[a];
  list[a] = list[b];
  list[b] = kept;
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
  while (world.nextGate < world.gates.length && world.gates[world.nextGate].at <= world.walked) goThrough(world);
  if (world.walked >= world.boss.at - BOSS_STOP) world.phase = 'boss';
}

/** The middle of the crew decides which gate of the next row everyone takes. */
function goThrough(world: World): void {
  const { crew, gates } = world;
  const { at } = gates[world.nextGate];
  const side = crew.x < 0 ? -1 : 1;
  for (; world.nextGate < gates.length && gates[world.nextGate].at === at; world.nextGate++) {
    const gate = gates[world.nextGate];
    if (gate.side !== side) continue;
    const before = crew.count;
    crew.count = through(gate, before);
    tell(world, 'gate', crew.x, at, gate, before, crew.count);
  }
}

function throwShots(world: World): void {
  const { crew, throwing, shots, walked } = world;
  const throwers = Math.min(crew.count, throwing.most);
  throwing.due += throwers * THROWS_PER_SECOND * STEP;
  while (throwing.due >= 1) {
    throwing.due -= 1;
    // Going round the crew in turn spreads the shots over its whole width.
    const thrower = throwing.next++ % shown(crew.count);
    if (world.flying === shots.length) continue;
    const shot = shots[world.flying++];
    shot.x = crew.x + sideways(thrower, crew.count);
    shot.at = walked + forwards(thrower, crew.count);
    shot.until = walked + RANGE;
    shot.power = crew.count / throwers;
  }
}

/** Holds nothing from one step to the next, so all worlds can share it. */
const grid = new Grid(MOST_AWAKE);

function moveShots(world: World): void {
  const { shots, guards } = world;
  grid.clear(world.walked);
  for (let i = 0; i < world.awake; i++) grid.add(i, guards[i]);
  let kept = 0;
  for (let i = 0; i < world.flying; i++) {
    const shot = shots[i];
    shot.at += SHOT_SPEED * STEP;
    if (!strike(world, shot) && shot.at < shot.until) swap(shots, kept++, i);
  }
  world.flying = kept;
}

/** The search in `strike`, kept here so that it needs no new function for every shot. */
const search = { guards: [] as Guard[], x: 0.5, from: 0.5, to: 0.5, nearest: Infinity, found: null as Guard | null };
const box: Box = { left: 0.5, right: 0.5, from: 0.5, to: 0.5 };

function consider(index: number): void {
  const guard = search.guards[index];
  if (guard.health <= 0 || Math.abs(guard.x - search.x) > GUARD_RADIUS + SHOT_RADIUS || guard.at + GUARD_RADIUS < search.from) return;
  const front = guard.at - GUARD_RADIUS;
  if (front <= search.to && front < search.nearest) {
    search.nearest = front;
    search.found = guard;
  }
}

/** Whether the shot hit something on its way in this step. The nearest thing takes it. */
function strike(world: World, shot: Shot): boolean {
  const from = shot.at - SHOT_SPEED * STEP;
  const { gates, boss } = world;
  search.guards = world.guards;
  search.x = shot.x;
  search.from = from;
  search.to = shot.at;
  search.nearest = Infinity;
  search.found = null;
  box.left = shot.x - GUARD_RADIUS - SHOT_RADIUS;
  box.right = shot.x + GUARD_RADIUS + SHOT_RADIUS;
  box.from = from - GUARD_RADIUS;
  box.to = shot.at + GUARD_RADIUS;
  grid.near(box, consider);

  for (let i = world.nextGate; i < gates.length && gates[i].at <= shot.at; i++) {
    const gate = gates[i];
    if (gate.at < from || Math.sign(shot.x || 1) !== gate.side || gate.at >= search.nearest) continue;
    raise(world, gate);
    return true;
  }
  const guard = search.found as Guard | null;
  if (guard) {
    guard.health -= shot.power;
    if (guard.health > 0) {
      tell(world, 'hit', shot.x, search.nearest);
    } else {
      world.knockedOut += 1;
      tell(world, 'guardOut', guard.x, guard.at);
    }
    return true;
  }
  if (world.phase === 'boss' && shot.at >= boss.at - BOSS_RADIUS && Math.abs(shot.x - boss.x) <= BOSS_RADIUS + SHOT_RADIUS) {
    boss.health = Math.max(0, boss.health - shot.power);
    tell(world, 'hit', shot.x, boss.at - BOSS_RADIUS);
    return true;
  }
  return false;
}

function raise(world: World, gate: Gate): void {
  gate.charge += 1;
  tell(world, 'hit', (gate.side * LANE_WIDTH) / 4, gate.at);
  if (gate.charge < gate.cost) return;
  gate.charge = 0;
  gate.value += 1;
  tell(world, 'gateRaised', (gate.side * LANE_WIDTH) / 4, gate.at, gate);
}

function wakeGuards(world: World): void {
  const { guards, walked } = world;
  while (world.asleep < guards.length && world.awake < MOST_AWAKE && guards[world.asleep].at - walked < GUARD_WAKES) {
    swap(guards, world.awake++, world.asleep++);
  }
}

function moveGuards(world: World): void {
  const { crew, guards, walked } = world;
  let kept = 0;
  for (let i = 0; i < world.awake; i++) {
    const guard = guards[i];
    if (guard.health <= 0) continue;
    const ahead = guard.at - walked;
    guard.at -= GUARD_SPEED * STEP;
    const long = halfLength(crew.count);
    if (ahead < GUARD_CHASES && ahead > -long) {
      const most = GUARD_SIDE_SPEED * STEP;
      guard.x = inLane(guard.x + Math.min(most, Math.max(-most, crew.x - guard.x)), GUARD_RADIUS);
    }
    const across = (guard.x - crew.x) / (halfWidth(crew.count) + GUARD_RADIUS);
    const along = (guard.at - walked) / (long + GUARD_RADIUS);
    if (crew.count > 0 && across * across + along * along < 1) {
      // One for one: the guard drags one member off the premises.
      crew.count -= 1;
      tell(world, 'bump', guard.x, guard.at);
    } else if (ahead > LEFT_BEHIND) {
      swap(guards, kept++, i);
    }
  }
  world.awake = kept;
}

function moveBoss(world: World): void {
  const { boss, crew } = world;
  boss.awake += 1;
  const time = boss.awake * STEP;
  boss.x = BOSS_SWAY * Math.sin(time * 0.9);
  const long = halfLength(crew.count);
  if (boss.at - world.walked > long + BOSS_RADIUS) {
    boss.at -= BOSS_SPEED * STEP;
  } else {
    world.grabbed += BOSS_GRABS * STEP;
    while (world.grabbed >= 1 && crew.count > 0) {
      world.grabbed -= 1;
      crew.count -= 1;
      tell(world, 'bump', crew.x, world.walked + long);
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
  const before = crew.count;
  if (caught) crew.count -= Math.min(before, Math.max(SLAM_LEAST, Math.round(before * SLAM_SHARE)));
  tell(world, 'slam', x, world.walked, null, before, crew.count);
}
