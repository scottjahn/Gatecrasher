/** The other side: who comes down the lane, and what each kind does. */
import { losePart } from './crew.ts';
import { halfLength, halfWidth } from './formation.ts';
import {
  DAZZLED,
  GUARD_CHASES,
  GUARD_WAKES,
  GUARDS,
  GUEST_KNOWS,
  MOST_AWAKE,
  MOST_CREW,
  PHOTO_EVERY,
  PHOTO_HALF_WIDTH,
  PHOTO_SIGHT,
  PHOTO_WARNING,
  PINATA_BLAST,
  PINATA_POWER,
  PINATA_TAKES,
  RUNNER_SWERVE,
  RUNNER_TURNS,
  STEP,
} from './rules.ts';
import { inLane, light, swap, tell, type Guard, type World } from './state.ts';

/** Things this far behind the crew are forgotten. */
export const LEFT_BEHIND = -12;
/** Nearer than this a photographer puts the camera away. */
const TOO_NEAR = 3;

export function wakeGuards(world: World): void {
  const { guards, walked } = world;
  while (world.asleep < guards.length && world.awake < MOST_AWAKE && guards[world.asleep].at - walked < GUARD_WAKES) {
    swap(guards, world.awake++, world.asleep++);
  }
}

/** Whether this is a guest who has seen who is coming. */
export const knowsCrew = ({ kind, at }: Guard, { walked }: World): boolean => kind === 'guest' && at - walked < GUEST_KNOWS;

/** Takes health from a guard. At 0 it leaves the list when the guards next move. */
export function hurt(world: World, guard: Guard, power: number): void {
  if (guard.health <= 0) return;
  guard.health -= power;
  if (guard.health > 0) return;
  if (guard.kind === 'guest') {
    tell(world, 'offended', guard.x, guard.at).guard = guard.kind;
    return;
  }
  world.knockedOut += 1;
  tell(world, 'guardOut', guard.x, guard.at).guard = guard.kind;
  if (guard.kind === 'pinata') light(world, guard.x, guard.at, PINATA_BLAST, PINATA_POWER, PINATA_POWER, PINATA_TAKES);
}

/** Whether a photographer is pointing the camera, and is about to press the button. */
export const isAiming = ({ kind, clock }: Guard): boolean => kind === 'photographer' && clock >= PHOTO_EVERY - PHOTO_WARNING;

function photograph(world: World, guard: Guard): void {
  const { crew, walked } = world;
  const ahead = guard.at - walked;
  if (ahead > PHOTO_SIGHT) return;
  if (ahead < TOO_NEAR) {
    guard.clock = 0;
    return;
  }
  const aimed = isAiming(guard);
  guard.clock += STEP;
  if (!aimed && isAiming(guard)) guard.aim = crew.x;
  if (guard.clock < PHOTO_EVERY) return;
  guard.clock = 0;
  // A crew in the air is not in the picture.
  const caught = crew.air <= 0 && Math.abs(crew.x - guard.aim) < PHOTO_HALF_WIDTH;
  if (caught) crew.dazzled = DAZZLED;
  tell(world, 'flash', guard.aim, guard.at, null, 0, caught ? 1 : 0);
}

export function moveGuards(world: World): void {
  const { crew, guards, walked } = world;
  const wide = halfWidth(crew.count);
  const long = halfLength(crew.count);
  let kept = 0;
  for (let i = 0; i < world.awake; i++) {
    const guard = guards[i];
    if (guard.health <= 0) continue;
    const { kind } = guard;
    const { speed, aside, radius, takes } = GUARDS[kind];
    const ahead = guard.at - walked;
    guard.was = guard.at;
    guard.at -= speed * STEP;
    let x = guard.x;
    if (kind === 'runner') x += Math.cos((world.tick * STEP * RUNNER_TURNS + guard.id * 0.13) * Math.PI * 2) * RUNNER_SWERVE * STEP;
    else if (kind === 'photographer') photograph(world, guard);
    if (ahead < (kind === 'guest' ? GUEST_KNOWS : GUARD_CHASES) && ahead > -long) {
      const most = aside * STEP;
      x += Math.min(most, Math.max(-most, crew.x - x));
    }
    guard.x = inLane(x, radius);
    const across = (guard.x - crew.x) / (wide + radius);
    const along = (guard.at - walked) / (long + radius);
    if (crew.count > 0 && crew.air <= 0 && across * across + along * along < 1) {
      // The guard drags someone off the premises, and goes along. A piñata just bursts.
      if (kind === 'pinata') {
        hurt(world, guard, guard.health);
      } else if (kind === 'guest') {
        const before = crew.count;
        crew.count = Math.min(MOST_CREW, before + guard.strong);
        tell(world, 'joined', guard.x, guard.at, null, before, crew.count).guard = kind;
      } else {
        losePart(world, takes * guard.strong * world.perks.guards);
        tell(world, 'bump', guard.x, guard.at).guard = kind;
      }
    } else if (ahead > LEFT_BEHIND) {
      swap(guards, kept++, i);
    }
  }
  world.awake = kept;
}
