/** Players made of code. `npm run bots` lets them play every level, and the level page draws what they do. */
import { halfLength, halfWidth, steerLimit } from '../src/sim/formation.ts';
import { through } from '../src/sim/gates.ts';
import { isAiming } from '../src/sim/guards.ts';
import type { Level } from '../src/sim/level.ts';
import type { Perks } from '../src/sim/perks.ts';
import { next, type Rng } from '../src/sim/rng.ts';
import { FLIGHT, LANE_WIDTH, LIGHT_HALF_WIDTH, MARCH_SPEED, PHOTO_HALF_WIDTH, STEPS_PER_SECOND, TRAMPOLINE_RADIUS, WEAPONS } from '../src/sim/rules.ts';
import { isHarmful } from '../src/sim/things.ts';
import { isOver, newWorld, step, type Gate, type Thing, type World } from '../src/sim/world.ts';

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

/** What the crew would be worth on the other side, going by what a player can see. */
function worth(gate: Gate | undefined, { crew, walked }: World): number {
  if (!gate || gate.hidden > 0) return crew.count;
  if (gate.lock > 0) {
    // Only counts on it if there is time to shoot it open.
    const { throws, shots, charge, range } = WEAPONS[crew.weapon];
    const seconds = Math.min(range, gate.at - walked) / MARCH_SPEED;
    const possible = Math.min(crew.count, 40) * throws * shots * charge * crew.rate * seconds * 0.6;
    if (possible < gate.lock - gate.charge) return crew.count;
  }
  if (gate.kind === 'weapon') return gate.weapon === crew.weapon ? crew.count : crew.count * 1.5;
  if (gate.kind === 'rate') return crew.count * (1 + gate.value / 100);
  return through(gate, crew.count);
}

/** Steps aside from the nearest thing it would run into. */
function around({ things, nextThing, walked, crew }: World, x: number): number {
  const limit = steerLimit(crew.count);
  const front = halfLength(crew.count);
  for (let i = nextThing; i < things.length && things[i].at - walked < 13; i++) {
    const thing = things[i];
    if (things[i].at - walked < -front - thing.radius || (!isHarmful(thing) && thing.kind !== 'crate') || thing.gone) continue;
    const room = halfWidth(crew.count) + thing.radius;
    if (Math.abs(x - thing.x) >= room) continue;
    const [left, right] = [thing.x - room - 0.1, thing.x + room + 0.1];
    if (left < -limit) return Math.min(limit, right);
    if (right > limit) return Math.max(-limit, left);
    return x < thing.x ? left : right;
  }
  return x;
}

/** A player looks at the next trampoline from so far away, and makes for it from here. */
const SEES_TRAMPOLINE = 16;
const RUNS_UP = 8;

function trampolineAhead({ things, nextThing, walked }: World): Thing | null {
  for (let i = nextThing; i < things.length && things[i].at - walked < SEES_TRAMPOLINE; i++) if (things[i].kind === 'trampoline' && !things[i].gone) return things[i];
  return null;
}

/** Whether what a trampoline throws the crew over is worth missing. Above 0 it is, and below 0 it is better to go around. */
function worthJumping(world: World, { at }: Thing): number {
  const { gates, nextGate, guards, awake, crew, things, nextThing } = world;
  const down = at + FLIGHT * MARCH_SPEED;
  const row = gates.slice(nextGate, nextGate + 4).filter((gate) => gate.at > at && gate.at <= down);
  if (row.length) {
    const free = row.length === 1 ? crew.count : 0;
    const best = Math.max(free, ...row.map((gate) => worth(gate, world)));
    if (best !== crew.count) return crew.count - best;
  }
  let met = 0;
  for (let i = 0; i < awake; i++) if (guards[i].at > at && guards[i].at < down + 3) met += guards[i].kind === 'guest' ? -2 : 1;
  for (let i = nextThing; i < things.length && things[i].at < down; i++) if (things[i].at > at && !things[i].gone && things[i].kind !== 'crate' && things[i].kind !== 'trampoline') met += 6;
  return met > 3 || met < 0 ? met : 0;
}

/** Steps aside from a trampoline, on the side where the gate is that it wants. */
function beside({ crew }: World, x: number, thing: Thing, goal: Gate | null): number {
  const room = TRAMPOLINE_RADIUS + 0.45;
  if (Math.abs(x - thing.x) >= room) return x;
  const limit = steerLimit(crew.count);
  const places = [thing.x - room, thing.x + room].filter((place) => Math.abs(place) <= limit).sort((a, b) => Math.abs(a - x) - Math.abs(b - x));
  return places.find((place) => goal && Math.abs(place - goal.x) < goal.half) ?? places[0] ?? x;
}

/** The nearest place to `x` that is outside of everything marked on the ground. */
function outOfMarks({ boss, guards, awake, crew }: World, x: number): number {
  const marks = boss.strips.filter(({ half }) => half > 0).map((strip) => ({ x: strip.x, half: strip.half + 0.15 }));
  for (let i = 0; i < awake; i++) if (isAiming(guards[i])) marks.push({ x: guards[i].aim, half: PHOTO_HALF_WIDTH + 0.15 });
  if (!marks.length) return x;
  const limit = steerLimit(crew.count);
  const places = [x, -limit, limit, ...marks.flatMap((mark) => [mark.x - mark.half, mark.x + mark.half])];
  const good = places.filter((place) => Math.abs(place) <= limit && marks.every((mark) => Math.abs(place - mark.x) >= mark.half - 0.001));
  return good.sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0] ?? x;
}

/** Where to stand for shots to land on something: against the wind, by as much as it carries them on the way. */
function aimAt({ crew, wind }: World, x: number, ahead: number): number {
  const { speed, blown } = WEAPONS[crew.weapon];
  return x - (wind.now * blown * Math.max(0, ahead)) / speed;
}

/** Between places that are as good, the one in a spotlight. */
function intoLight({ lights, nextLight, walked, crew }: World, x: number, near: number): number {
  for (let i = nextLight; i < lights.length && lights[i].at <= walked + 2; i++) {
    const light = lights[i];
    if (light.until < walked || Math.abs(light.x - x) > near) continue;
    const limit = steerLimit(crew.count);
    const edge = LIGHT_HALF_WIDTH * 0.6;
    return Math.min(limit, Math.max(-limit, Math.min(light.x + edge, Math.max(light.x - edge, x))));
  }
  return x;
}

/** How far a spotlight may lead the crew away from what it is shooting at. */
const STRAYS = 1.6;
/** Farther than this from guests, shots go past them. */
const PAST_GUESTS = 0.9;

/** Steps aside from guests it would hit, as long as they have not seen it, and otherwise goes on. */
function sparing({ guards, awake, walked, crew }: World, x: number): number {
  let nearest = Infinity;
  let guest = 0;
  for (let i = 0; i < awake; i++) {
    const guard = guards[i];
    const ahead = guard.at - walked;
    if (guard.kind !== 'guest' || ahead < 0 || ahead > nearest || ahead > WEAPONS[crew.weapon].range + 3) continue;
    if (Math.abs(guard.x - x) < halfWidth(crew.count) * 0.6 + PAST_GUESTS) [nearest, guest] = [ahead, guard.x];
  }
  if (nearest === Infinity) return x;
  const limit = steerLimit(crew.count);
  return Math.min(limit, Math.max(-limit, guest > 0 ? guest - 3.4 : guest + 3.4));
}

/** Takes the gate that is best right now, shoots what is in front of it on that side, and steps out of harm's way. Trampolines it takes when they are worth it. */
export const greedy = (): Bot => (world) => {
  const { gates, nextGate, guards, awake, crew, walked, boss, phase } = world;
  const { range } = WEAPONS[crew.weapon];
  const front = -halfLength(crew.count);
  if (phase === 'boss') {
    // Runners first, because they arrive first.
    let x = aimAt(world, boss.x, boss.at - walked);
    let nearest = Infinity;
    for (let i = 0; i < awake; i++) {
      const ahead = guards[i].at - walked;
      if (ahead > front && ahead < nearest) [x, nearest] = [aimAt(world, guards[i].x, ahead), ahead];
    }
    return outOfMarks(world, x);
  }
  const row = gates.slice(nextGate, nextGate + 2).filter(({ at }) => at === gates[nextGate].at);
  let goal: Gate | null = null;
  let open = 0;
  if (row.length && row[0].at - walked < 32) {
    const values = row.map((gate) => worth(gate, world));
    const best = Math.max(...values);
    if (best >= crew.count || row.length === 2) goal = row[values.indexOf(best)];
    // A row with one gate leaves the rest of the lane free.
    else open = row[0].x > 0 ? -1 : 1;
  }
  const trampoline = trampolineAhead(world);
  const jumps = trampoline && crew.air <= 0 ? worthJumping(world, trampoline) : 0;
  if (trampoline && jumps > 0 && trampoline.at - walked < RUNS_UP) return outOfMarks(world, trampoline.x);
  const clear = (x: number) => (trampoline && jumps < 0 ? beside(world, x, trampoline, goal) : x);
  // In the air it looks for somebody to land on.
  const landing = crew.air * MARCH_SPEED - 2;
  // Keeps well clear of the edge, as people do.
  const near = goal ? goal.half - 1.1 : 0;
  // In the last moments only the gate counts.
  const hurry = goal && goal.at - walked < 5;
  if (!hurry) {
    for (let i = 0; i < awake; i++) {
      const { x, at, kind } = guards[i];
      const ahead = at - walked;
      if (ahead <= Math.max(front, landing) || ahead >= range || kind === 'guest') continue;
      if (goal ? Math.abs(x - goal.x) > goal.half : open !== 0 && Math.sign(x) !== open) continue;
      return outOfMarks(world, clear(around(world, sparing(world, intoLight(world, aimAt(world, x, ahead), STRAYS)))));
    }
    for (let i = world.nextThing; i < world.things.length && world.things[i].at - walked < range; i++) {
      const { kind, gone, x, at } = world.things[i];
      if (kind === 'crate' && !gone && at - walked > 5 && (!goal || Math.abs(x - goal.x) <= goal.half)) return outOfMarks(world, x);
    }
  }
  const x = goal ? Math.min(goal.x + near, Math.max(goal.x - near, crew.x)) : open * 2;
  return outOfMarks(world, clear(hurry ? x : around(world, sparing(world, intoLight(world, x, goal ? goal.half : LANE_WIDTH)))));
};

/** The greedy player with human hands: it looks up only now and then, and never lands quite where it meant to. */
const withHands = (seed: number, seconds: number, miss: number): Bot => {
  const rng: Rng = { state: seed };
  const plan = greedy();
  let x = 0;
  return (world) => {
    if (world.tick % Math.round(STEPS_PER_SECOND * seconds) === 0) x = plan(world) + (next(rng) - 0.5) * 2 * miss;
    return x;
  };
};

/** Somebody who has played a few of these games, and somebody who has not. */
export const casual = (seed: number): Bot => withHands(seed, 0.5, 1);
export const beginner = (seed: number): Bot => withHands(seed, 0.8, 1.7);

/** Makes `to` the same as `from`, inside the objects it has. Events are only for the screen, and stay behind. */
function copy(to: Record<string, unknown>, from: Record<string, unknown>): void {
  for (const key in from) {
    if (key === 'events') continue;
    const value = from[key];
    if (typeof value === 'object' && value !== null) copy(to[key] as Record<string, unknown>, value as Record<string, unknown>);
    else to[key] = value;
  }
}

/** How often the best player thinks again, and how far it looks ahead. In steps. */
const THINKS = 60;
const LOOKS_AHEAD = 11 * STEPS_PER_SECOND;
const PLACES = [-3.4, -2, -0.8, 0.8, 2, 3.4];

/**
 * Tries out several ways to go on in a copy of the run, with the greedy player taking over after a moment, and picks the
 * one that ends best. It knows what is behind every question mark. If this one cannot win a level, it is too hard.
 */
export const best = (): Bot => {
  const after = greedy();
  let trial: World | null = null;
  let choice: number | null = null;
  const steering = { x: 0 };
  /** Holds on to `place`, or plays greedily, and says how well that went. */
  const outcome = (world: World, place: number | null): number => {
    copy(trial as never, world as never);
    const run = trial!;
    for (let i = 0; i < LOOKS_AHEAD && !isOver(run); i++) {
      steering.x = place === null || i >= THINKS ? after(run) : place;
      step(run, steering);
    }
    if (run.phase === 'won') return 1e6 + run.crew.count;
    if (run.phase === 'lost') return run.tick - 1e6 - run.boss.health;
    let near = 0;
    for (let i = 0; i < run.awake; i++) near += run.guards[i].at - run.walked < 20 ? run.guards[i].health : 0;
    const { throws, power } = WEAPONS[run.crew.weapon];
    const strength = run.crew.count * run.crew.rate * (run.crew.weapon === 'confetti' ? 1 : 1.3);
    return strength - Math.min(run.crew.count, near / (throws * power * 5 * run.crew.rate + 1)) - (run.boss.health / run.boss.full) * 100;
  };
  return (world) => {
    trial ??= structuredClone({ ...world, events: world.events.map((event) => ({ ...event, prize: null })) });
    if (world.tick % THINKS === 0) {
      choice = null;
      let most = outcome(world, null);
      const limit = steerLimit(world.crew.count);
      for (const place of PLACES) {
        const result = outcome(world, Math.min(limit, Math.max(-limit, place)));
        if (result > most) [choice, most] = [place, result];
      }
    }
    return choice ?? after(world);
  };
};

/** By how skilled they are. */
export const PLAYERS = { idle, random, beginner, casual, greedy, best } satisfies Record<string, (seed: number) => Bot>;
export type PlayerName = keyof typeof PLAYERS;

/** The crew at a moment of a run. */
export interface Spot {
  walked: number;
  x: number;
  crew: number;
}

export interface Result {
  won: boolean;
  seconds: number;
  /** Metres it came, and guards it knocked out. */
  walked: number;
  beaten: number;
  /** Crew at the end, and the biggest it ever was. */
  crew: number;
  most: number;
  mostShots: number;
  /** Where it was four times a second. */
  path: Spot[];
}

export function play(level: Level, seed: number, bot: Bot, perks?: Perks): Result {
  const world = newWorld(level, seed, perks);
  const path: Spot[] = [];
  let most = 0;
  let mostShots = 0;
  while (!isOver(world) && world.tick < STEPS_PER_SECOND * 720) {
    if (world.tick % (STEPS_PER_SECOND / 4) === 0) path.push({ walked: world.walked, x: world.crew.x, crew: world.crew.count });
    step(world, { x: bot(world) });
    most = Math.max(most, world.crew.count);
    mostShots = Math.max(mostShots, world.flying);
  }
  return { won: world.phase === 'won', seconds: world.tick / STEPS_PER_SECOND, walked: world.walked, beaten: world.knockedOut, crew: world.crew.count, most, mostShots, path };
}
