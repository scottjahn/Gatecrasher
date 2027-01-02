/** Hazards, crates and trampolines: what they do to the crew, and what shots do to them. */
import { bounce, depth, losePart, receive, wearDown } from './crew.ts';
import { hurt, LEFT_BEHIND } from './guards.ts';
import { CRATE_TRIPS, FLIGHT, HAZARD_LEAST, HAZARD_SHARE, SPRINKLER_ON, STEP, TOWER_FALLS, TOWER_HALF_WIDTH, TRAMPOLINE_RADIUS } from './rules.ts';
import { tell, turnOf, type Thing, type World } from './state.ts';

/** Those further ahead than this are left alone. */
const AHEAD = 60;

/** Whether shots end at it. */
export const isSolid = ({ kind, gone }: Thing): boolean => !gone && kind !== 'sprinkler' && kind !== 'trampoline';

/** Whether it costs members to be in it just now. */
export const isHarmful = ({ kind, gone, turn }: Thing): boolean => !gone && kind !== 'crate' && kind !== 'trampoline' && (kind !== 'sprinkler' || turn < SPRINKLER_ON);

export function moveThings(world: World): void {
  const { things, walked, crew, perks } = world;
  while (world.nextThing < things.length && things[world.nextThing].at - walked < LEFT_BEHIND) world.nextThing += 1;
  for (let i = world.nextThing; i < things.length && things[i].at - walked < AHEAD; i++) {
    const thing = things[i];
    if (thing.gone) continue;
    if (thing.seconds > 0) {
      thing.turn = turnOf(thing, world.tick * STEP);
      thing.x = thing.middle + thing.reach * Math.sin(thing.turn * Math.PI * 2);
    }
    if (thing.kind === 'trampoline') {
      if (thing.at > walked) continue;
      // Used up, also when the crew goes past beside it, or over it.
      thing.gone = true;
      if (crew.air <= 0 && Math.abs(crew.x - thing.x) < TRAMPOLINE_RADIUS) bounce(world, FLIGHT);
      continue;
    }
    const inside = crew.air > 0 ? 0 : depth(world, thing, thing.radius);
    if (inside <= 0) continue;
    if (thing.kind === 'crate') {
      thing.gone = true;
      const before = crew.count;
      losePart(world, CRATE_TRIPS * perks.hazards);
      tell(world, 'tripped', thing.x, thing.at, null, before, crew.count);
    } else if (isHarmful(thing)) {
      // Brushing past costs less than going through the middle.
      wearDown(world, Math.max(HAZARD_LEAST, crew.count * HAZARD_SHARE) * Math.min(1, inside * 1.5) * perks.hazards, 'tripped', thing.x, thing.at);
    }
  }
}

export function hitThing(world: World, thing: Thing, power: number): void {
  if (thing.gone || (thing.kind !== 'crate' && thing.kind !== 'tower')) return;
  thing.health -= power * world.perks.heavy;
  if (thing.health > 0) return;
  thing.gone = true;
  if (thing.prize) receive(world, thing.prize, 'crate', thing.x, thing.at);
  else topple(world, thing);
}

/** A tower of glasses falls away from the crew, over everyone behind it. */
function topple(world: World, { x, at }: Thing): void {
  tell(world, 'topple', x, at);
  for (let i = 0; i < world.awake; i++) {
    const guard = world.guards[i];
    if (Math.abs(guard.x - x) < TOWER_HALF_WIDTH && guard.at > at && guard.at < at + TOWER_FALLS) hurt(world, guard, guard.health);
  }
}
