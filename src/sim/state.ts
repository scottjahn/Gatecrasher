/**
 * What a run is at any moment. Everything it needs is made before it starts. A step only moves things about in these
 * lists, so the browser never has to stop the game to clear up memory.
 */
import type { Prize } from './gates.ts';
import type { Perks } from './perks.ts';
import type { Rng } from './rng.ts';
import { type BossKind, type GuardKind, LANE_WIDTH, type WeaponName } from './rules.ts';

/** In every place `x` is metres from the middle of the lane and `at` metres from the start. */
export interface Shot {
  weapon: WeaponName;
  x: number;
  at: number;
  /** Where it falls to the ground. */
  until: number;
  /** Members it counts for, because only so many throw one by one. */
  strength: number;
  /** Metres it moves sideways in a step. */
  aside: number;
}

export interface Guard {
  id: number;
  kind: GuardKind;
  x: number;
  at: number;
  /** Where it was one step ago. */
  was: number;
  /** At 0 the guard is out, and leaves the list in the same step. */
  health: number;
  /** Times as many of the crew as usual that it takes along. */
  strong: number;
  /** For a photographer: seconds since the last picture, and where the next one is pointed. */
  clock: number;
  aim: number;
}

/** Something that goes from side to side, or on and off, in step with the time since the start. */
export interface Turning {
  middle: number;
  /** How far it goes to either side of the middle. */
  reach: number;
  /** For there and back. 0 means it stays where it is. */
  seconds: number;
  /** Where in its turn it was at the start, from 0 to 1. */
  phase: number;
}

export interface Gate extends Prize, Turning {
  x: number;
  /** Half its width. */
  half: number;
  at: number;
  /** Shots for each rise, to open it, and to see what it is. 0 when there is nothing (more) of the kind to do. */
  cost: number;
  lock: number;
  hidden: number;
  /** Shots taken towards the next of those. */
  charge: number;
  /** How much the value goes up each time. */
  rise: number;
}

export type ThingKind = 'speaker' | 'tower' | 'sprinkler' | 'crate' | 'trampoline';

/** Hazards, crates and trampolines. */
export interface Thing extends Turning {
  kind: ThingKind;
  x: number;
  at: number;
  radius: number;
  health: number;
  full: number;
  /** Where in its turn it is, from 0 to 1. */
  turn: number;
  /** Broken or used up. */
  gone: boolean;
  /** What is in a crate. */
  prize: Prize | null;
}

/** A spotlight. It goes along with the crew from `at` until `until`. */
export interface Light extends Turning {
  x: number;
  at: number;
  until: number;
}

/** A strip of ground a boss is about to hit. */
export interface Strip {
  x: number;
  /** Half its width. 0 when there is none. */
  half: number;
}

export interface Boss {
  kind: BossKind;
  x: number;
  at: number;
  health: number;
  full: number;
  /** Steps since the crew stopped in front of him. */
  awake: number;
  /** Which of his moves he is at, and for how many seconds. */
  move: number;
  clock: number;
  angry: boolean;
  /** Whether the move has been shown, and will land. */
  warning: boolean;
  strips: [Strip, Strip];
  /** The middle of the last gap he left. */
  gap: number;
  /** Runners that come when he whistles. */
  calls: { guards: number; health: number };
}

/** Something that goes off at the end of this step, and hits every guard near it. */
export interface Blast {
  x: number;
  at: number;
  radius: number;
  /** What it is worth against a guard, and against something big. */
  power: number;
  heavy: number;
  /** Members it costs a crew that is too near. */
  takes: number;
}

export type Phase = 'marching' | 'boss' | 'won' | 'lost';

/**
 * Something that happened in the last step, for the screen and later the sound. The rules never read it. These are
 * reused as well, so copy out what has to last.
 */
export interface RunEvent {
  type:
    | 'hit'
    | 'guardOut'
    | 'joined'
    | 'offended'
    | 'lit'
    | 'bump'
    | 'gateRaised'
    | 'gateOpened'
    | 'gate'
    | 'gateShut'
    | 'crate'
    | 'blast'
    | 'topple'
    | 'tripped'
    | 'bounced'
    | 'landed'
    | 'flash'
    | 'whistle'
    | 'blow'
    | 'won'
    | 'lost';
  x: number;
  at: number;
  /** The gate this is about, or what was in the crate. */
  prize: Prize | null;
  /** The guard that is out. */
  guard: GuardKind;
  /** The crew before and after it. */
  before: number;
  after: number;
}

export interface World {
  tick: number;
  phase: Phase;
  rng: Rng;
  perks: Perks;
  /** Metres the crew has come up the lane. */
  walked: number;
  /**
   * `rate` is how fast it throws, with 1 as usual, and `dazzled` how many seconds it cannot. `lit` is whether it is in a spotlight.
   * `air` is how many seconds it still flies, out of `flight`.
   */
  crew: { x: number; count: number; weapon: WeaponName; rate: number; dazzled: number; lit: boolean; air: number; flight: number };
  /** Throws owed, as a fraction of one, whose turn it is, and how many throw one by one. */
  throwing: { due: number; next: number; most: number };
  /** Only the first `flying` are in the air. */
  shots: Shot[];
  flying: number;
  /**
   * The first `awake` are on their way to the crew. From `asleep` on they have not noticed it yet, in order along the
   * lane. Those in between are out of the run, or have not been called.
   */
  guards: Guard[];
  awake: number;
  asleep: number;
  /** In order along the lane. Those before `nextGate` are behind the crew. */
  gates: Gate[];
  nextGate: number;
  /** In order along the lane. Those before `nextThing` are well behind the crew. */
  things: Thing[];
  nextThing: number;
  /** In order along the lane. Those before `nextLight` are out. */
  lights: Light[];
  nextLight: number;
  /** `now` is how fast it blows to the right, in metres a second. */
  wind: Turning & { now: number };
  boss: Boss;
  /** Only the first `lit` are about to go off. */
  blasts: Blast[];
  lit: number;
  /** Guards knocked out. */
  knockedOut: number;
  /** Part of a member lost so far to hazards and the boss's hands. */
  owed: number;
  /** Only the first `happened` are from the last step. */
  events: RunEvent[];
  happened: number;
}

export function tell(world: World, type: RunEvent['type'], x: number, at: number, prize: Prize | null = null, before = 0, after = 0): RunEvent {
  const { events } = world;
  const event = events[Math.min(world.happened, events.length - 1)];
  world.happened = Math.min(world.happened + 1, events.length);
  event.type = type;
  event.x = x;
  event.at = at;
  event.prize = prize;
  event.before = before;
  event.after = after;
  return event;
}

/** Trades places in a list, so that nothing is ever thrown away. */
export function swap<T>(list: T[], a: number, b: number): void {
  const kept = list[a];
  list[a] = list[b];
  list[b] = kept;
}

export function inLane(x: number, radius: number): number {
  const limit = LANE_WIDTH / 2 - radius;
  return Math.min(limit, Math.max(-limit, x));
}

/** Where something is in its turn, from 0 to 1. */
export function turnOf(turning: Turning, seconds: number): number {
  return (seconds / turning.seconds + turning.phase) % 1;
}

/** Lights a blast, which goes off after all shots of this step have moved. */
export function light(world: World, x: number, at: number, radius: number, power: number, heavy: number, takes: number): void {
  if (world.lit === world.blasts.length) return;
  const blast = world.blasts[world.lit++];
  blast.x = x;
  blast.at = at;
  blast.radius = radius;
  blast.power = power;
  blast.heavy = heavy;
  blast.takes = takes;
}
