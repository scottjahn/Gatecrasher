/** What happens to the crew itself. */
import { halfLength, halfWidth, steerLimit } from './formation.ts';
import { through, type Prize } from './gates.ts';
import { FASTEST_RATE, LANDING_POWER, LANDING_REACH, SLOWEST_RATE, STEER_SPEED, STEP } from './rules.ts';
import { light, tell, type RunEvent, type World } from './state.ts';

export function steer({ crew }: World, wanted: number): void {
  const limit = steerLimit(crew.count);
  const goal = Math.min(limit, Math.max(-limit, wanted));
  const most = STEER_SPEED * STEP;
  crew.x += Math.min(most, Math.max(-most, goal - crew.x));
}

/** A trampoline throws the crew into the air for so many seconds. */
export function bounce(world: World, seconds: number): void {
  world.crew.air = world.crew.flight = seconds;
  tell(world, 'bounced', world.crew.x, world.walked);
}

/** Brings a crew that is in the air down again, on top of whoever stands there. */
export function fly(world: World): void {
  const { crew, walked, perks } = world;
  if (crew.air <= 0) return;
  crew.air = Math.max(0, crew.air - STEP);
  if (crew.air > 0) return;
  const power = crew.count * LANDING_POWER * perks.power;
  light(world, crew.x, walked, halfLength(crew.count) + LANDING_REACH, power, power, 0);
  tell(world, 'landed', crew.x, walked);
}

/** Gives the crew what is on a gate or in a crate. */
export function receive(world: World, prize: Prize, type: 'gate' | 'crate', x: number, at: number): void {
  const { crew } = world;
  const before = crew.count;
  if (prize.weapon) crew.weapon = prize.weapon;
  else if (prize.kind === 'rate') crew.rate = Math.min(FASTEST_RATE, Math.max(SLOWEST_RATE, crew.rate + prize.value / 100));
  else crew.count = through(prize, before);
  tell(world, type, x, at, prize, before, crew.count);
}

export function lose({ crew }: World, many: number): void {
  crew.count = Math.max(0, crew.count - many);
}

/** Takes members, of whom parts can be left over for the next time. */
export function losePart(world: World, many: number): void {
  world.owed += many;
  const whole = Math.floor(world.owed);
  world.owed -= whole;
  lose(world, whole);
}

/** Takes members one after the other: `many` each second, for this step. */
export function wearDown(world: World, many: number, type: RunEvent['type'], x: number, at: number): void {
  const before = world.crew.count;
  losePart(world, many * STEP);
  if (world.crew.count < before) tell(world, type, x, at, null, before, world.crew.count);
}

/** How deep something round is in the crowd: 0 at its edge, 1 in the middle, and below 0 when it does not touch. */
export function depth({ crew, walked }: World, place: { x: number; at: number }, radius: number): number {
  const across = (place.x - crew.x) / (halfWidth(crew.count) + radius);
  const along = (place.at - walked) / (halfLength(crew.count) + radius);
  return crew.count > 0 ? 1 - Math.sqrt(across * across + along * along) : -1;
}
