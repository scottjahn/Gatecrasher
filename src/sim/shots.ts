/** Throwing, and what the shots hit on their way. */
import { depth, losePart } from './crew.ts';
import { forwards, shown, sideways } from './formation.ts';
import { Grid, type Box } from './grid.ts';
import { hurt, knowsCrew } from './guards.ts';
import {
  BOSS_RADIUS,
  GUARDS,
  LIGHT_RATE,
  LANE_WIDTH,
  MOST_AWAKE,
  SHOT_RADIUS,
  STEP,
  TRAY_LETS_THROUGH,
  type Weapon,
  WEAPONS,
  WIDEST_GUARD,
} from './rules.ts';
import { light, swap, tell, type Blast, type Gate, type Guard, type Shot, type World } from './state.ts';
import { hitThing, isSolid } from './things.ts';

export function throwShots(world: World): void {
  const { crew, throwing, shots, walked, perks } = world;
  if (crew.dazzled > 0) {
    crew.dazzled -= STEP;
    return;
  }
  // They hold on to their hats.
  if (crew.air > 0) return;
  const weapon = WEAPONS[crew.weapon];
  const throwers = Math.min(crew.count, throwing.most);
  throwing.due += throwers * weapon.throws * crew.rate * (crew.lit ? LIGHT_RATE : 1) * perks.rate * STEP;
  while (throwing.due >= 1) {
    throwing.due -= 1;
    // Going round the crew in turn spreads the shots over its whole width.
    const thrower = throwing.next++ % shown(crew.count);
    for (let i = 0; i < weapon.shots && world.flying < shots.length; i++) {
      const shot = shots[world.flying++];
      shot.weapon = crew.weapon;
      shot.x = crew.x + sideways(thrower, crew.count);
      shot.at = walked + forwards(thrower, crew.count);
      shot.until = walked + weapon.range;
      shot.strength = (crew.count / throwers) * perks.power;
      shot.aside = weapon.shots > 1 ? (i / (weapon.shots - 1) - 0.5) * 2 * weapon.spread * STEP : 0;
    }
  }
}

/** Holds nothing from one step to the next, so all worlds can share it. */
const grid = new Grid(MOST_AWAKE);

export function moveShots(world: World): void {
  const { shots, guards, wind } = world;
  grid.clear(world.walked);
  for (let i = 0; i < world.awake; i++) grid.add(i, guards[i]);
  let kept = 0;
  for (let i = 0; i < world.flying; i++) {
    const shot = shots[i];
    const weapon = WEAPONS[shot.weapon];
    shot.at += weapon.speed * STEP;
    shot.x += shot.aside + wind.now * weapon.blown * STEP;
    if (Math.abs(shot.x) > LANE_WIDTH / 2) continue;
    if (!strike(world, shot, weapon) && shot.at < shot.until) swap(shots, kept++, i);
  }
  world.flying = kept;
}

/** The search in `strike`, kept here so that it needs no new function for every shot. */
const search = {
  world: null as World | null,
  x: 0.5,
  from: 0.5,
  to: 0.5,
  power: 0.5,
  pierces: false,
  nearest: Infinity,
  guard: null as Guard | null,
};
const box: Box = { left: 0.5, right: 0.5, from: 0.5, to: 0.5 };

/** Remembers the guard if it is the nearest so far that stops the shot. */
function consider(index: number): void {
  const guard = search.world!.guards[index];
  // Only a silver tray stops a beam of light.
  if (guard.health <= 0 || (search.pierces && guard.kind !== 'doorman') || knowsCrew(guard, search.world!)) return;
  const { radius } = GUARDS[guard.kind];
  if (Math.abs(guard.x - search.x) > radius + SHOT_RADIUS || guard.at + radius < search.from) return;
  const front = guard.at - radius;
  if (front <= search.to && front < search.nearest) {
    search.nearest = front;
    search.guard = guard;
  }
}

/** Hits a guard that a piercing shot has gone past in this step, which happens once for each guard. */
function pierce(index: number): void {
  const world = search.world!;
  const guard = world.guards[index];
  if (guard.health <= 0 || guard.kind === 'doorman' || guard.was <= search.from || guard.at > search.to || knowsCrew(guard, world)) return;
  if (Math.abs(guard.x - search.x) > GUARDS[guard.kind].radius + SHOT_RADIUS) return;
  hurt(world, guard, search.power);
  if (guard.health > 0) tell(world, 'hit', search.x, guard.at);
}

/** Gates stop shots only while shooting them does something. */
export const takesShots = ({ lock, hidden, cost }: Gate): boolean => lock > 0 || hidden > 0 || cost > 0;

/** Whether the shot ended in this step. The nearest thing takes it. */
function strike(world: World, shot: Shot, { speed, pierces, power, heavy, charge, blast }: Weapon): boolean {
  const { gates, things, boss } = world;
  const from = shot.at - speed * STEP;
  search.world = world;
  search.x = shot.x;
  search.from = from;
  search.to = shot.at;
  search.power = power * shot.strength;
  search.pierces = pierces;
  search.nearest = Infinity;
  search.guard = null;
  box.left = shot.x - WIDEST_GUARD - SHOT_RADIUS;
  box.right = shot.x + WIDEST_GUARD + SHOT_RADIUS;
  box.from = from - WIDEST_GUARD;
  box.to = shot.at + WIDEST_GUARD;
  grid.near(box, consider);

  let gate: Gate | null = null;
  for (let i = world.nextGate; i < gates.length && gates[i].at <= shot.at; i++) {
    const other = gates[i];
    if (other.at < from || other.at >= search.nearest || Math.abs(shot.x - other.x) > other.half || !takesShots(other)) continue;
    search.nearest = other.at;
    gate = other;
  }
  let thing = null;
  for (let i = world.nextThing; i < things.length && things[i].at - things[i].radius <= shot.at; i++) {
    const other = things[i];
    const front = other.at - other.radius;
    if (!isSolid(other) || other.at + other.radius < from || front >= search.nearest) continue;
    if (Math.abs(shot.x - other.x) > other.radius + SHOT_RADIUS) continue;
    search.nearest = front;
    thing = other;
  }
  const front = boss.at - BOSS_RADIUS;
  const boxed = world.phase === 'boss' && shot.at >= front && front < search.nearest && Math.abs(shot.x - boss.x) <= BOSS_RADIUS + SHOT_RADIUS;
  if (boxed) search.nearest = front;

  if (pierces) {
    search.to = Math.min(shot.at, search.nearest);
    grid.near(box, pierce);
  }
  if (search.nearest === Infinity) return false;

  const { nearest } = search;
  if (blast > 0) {
    // The blast does the rest, except to gates.
    light(world, shot.x, nearest, blast, search.power, heavy * shot.strength, 0);
    if (gate && gate.at === nearest) chargeGate(world, gate, charge);
  } else if (boxed) {
    hitBoss(world, heavy * shot.strength, shot.x);
  } else if (thing && thing.at - thing.radius === nearest) {
    tell(world, 'hit', shot.x, nearest);
    hitThing(world, thing, heavy * shot.strength);
  } else if (gate && gate.at === nearest) {
    chargeGate(world, gate, charge);
  } else {
    // Filled in by `consider`, which TypeScript cannot see.
    const guard = search.guard as Guard | null;
    if (!guard) return true;
    hurt(world, guard, guard.kind === 'doorman' ? search.power * TRAY_LETS_THROUGH : search.power);
    if (guard.health > 0) tell(world, 'hit', shot.x, nearest);
  }
  return true;
}

function hitBoss(world: World, power: number, x: number): void {
  const { boss } = world;
  boss.health = Math.max(0, boss.health - power * world.perks.heavy);
  tell(world, 'hit', x, boss.at - BOSS_RADIUS);
}

/** Shots first open a gate, then show what it is, and after that raise it. */
function chargeGate(world: World, gate: Gate, charge: number): void {
  gate.charge += charge * world.perks.charge;
  tell(world, 'hit', gate.x, gate.at);
  const needed = gate.lock || gate.hidden || gate.cost;
  if (gate.charge < needed) return;
  gate.charge -= needed;
  if (gate.lock || gate.hidden) {
    if (gate.lock) gate.lock = 0;
    else gate.hidden = 0;
    tell(world, 'gateOpened', gate.x, gate.at, gate);
  } else {
    gate.value += gate.rise;
    tell(world, 'gateRaised', gate.x, gate.at, gate);
  }
}

let burning: Blast;

function burn(index: number): void {
  const guard = search.world!.guards[index];
  if (knowsCrew(guard, search.world!)) return;
  const reach = burning.radius + GUARDS[guard.kind].radius;
  const across = guard.x - burning.x;
  const along = guard.at - burning.at;
  if (across * across + along * along < reach * reach) hurt(search.world!, guard, burning.power);
}

/** Sets off everything that was lit, one after the other. A piñata that goes along lights the next. */
export function setOff(world: World): void {
  const { blasts, things, boss, crew } = world;
  search.world = world;
  for (let i = 0; i < world.lit; i++) {
    burning = blasts[i];
    const { x, at, radius, heavy, takes } = burning;
    tell(world, 'blast', x, at, null, radius, takes);
    box.left = x - radius - WIDEST_GUARD;
    box.right = x + radius + WIDEST_GUARD;
    box.from = at - radius - WIDEST_GUARD;
    box.to = at + radius + WIDEST_GUARD;
    grid.near(box, burn);
    for (let t = world.nextThing; t < things.length && things[t].at < box.to + 1; t++) {
      if (Math.hypot(things[t].x - x, things[t].at - at) < radius + things[t].radius) hitThing(world, things[t], heavy);
    }
    // Only shots light these near a boss, and those that reach him have come far enough.
    if (world.phase === 'boss' && Math.hypot(boss.x - x, boss.at - at) < radius + BOSS_RADIUS) hitBoss(world, heavy, x);
    if (takes > 0 && crew.air <= 0 && depth(world, burning, radius * 0.7) > 0) {
      const before = crew.count;
      losePart(world, takes * world.perks.hazards);
      tell(world, 'tripped', x, at, null, before, crew.count);
    }
  }
  world.lit = 0;
}
