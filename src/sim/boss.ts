/** The fight at the end. Every move is shown first, so that it can always be dodged. */
import { bounce, lose, wearDown } from './crew.ts';
import { halfLength } from './formation.ts';
import { next } from './rng.ts';
import {
  ANGRY_REST,
  BLOW_LEAST,
  BOSS_ANGRY,
  BOSS_RADIUS,
  BOSSES,
  type BossMove,
  HOP,
  LANE_WIDTH,
  MIDDLE_HALF_WIDTH,
  MOST_AWAKE,
  MOVES,
  OVER_THE_LINE,
  QUAKE_NEAREST,
  QUICK_HALF_WIDTH,
  SIDES_LEAVE,
  STEP,
  STRIKE_HALF_WIDTH,
  TONGS_HALF_WIDTH,
  TONGS_REACH,
  WAVE_FARTHEST,
  WAVE_GAP,
  WAVE_NEAREST,
} from './rules.ts';
import { tell, type Boss, type Strip, type World } from './state.ts';

/** The move he is resting before, or in the middle of. */
export function moveOf({ kind, angry, move }: Boss): BossMove {
  const moves = angry ? BOSSES[kind].angry : BOSSES[kind].calm;
  return moves[move % moves.length];
}

export function moveBoss(world: World): void {
  const { boss, crew } = world;
  const { sway, turns, speed, grabs } = BOSSES[boss.kind];
  boss.awake += 1;
  boss.x = sway * Math.sin(boss.awake * STEP * turns);
  const long = halfLength(crew.count);
  if (boss.at - world.walked > long + BOSS_RADIUS) boss.at -= speed * STEP;
  else wearDown(world, grabs, 'bump', crew.x, world.walked + long);

  const { rest, warning } = MOVES[moveOf(boss)];
  boss.clock += STEP;
  if (!boss.warning) {
    if (boss.clock < (boss.angry ? rest * ANGRY_REST : rest)) return;
    boss.warning = true;
    show(world);
  } else {
    if (boss.clock < warning) return;
    boss.warning = false;
    land(world);
    boss.move += 1;
    if (!boss.angry && boss.health < boss.full * BOSS_ANGRY) {
      boss.angry = true;
      boss.move = 0;
    }
  }
  boss.clock = 0;
}

function mark(strip: Strip, x: number, half: number): void {
  strip.x = x;
  strip.half = half;
}

/** Marks everything on either side of a gap. */
function markAround(boss: Boss, gap: number, half: number): void {
  const left = gap - half + LANE_WIDTH / 2;
  const right = LANE_WIDTH / 2 - gap - half;
  mark(boss.strips[0], -LANE_WIDTH / 2 + left / 2, left / 2);
  mark(boss.strips[1], LANE_WIDTH / 2 - right / 2, right / 2);
  boss.gap = gap;
}

/** Marks the ground he is about to hit. */
function show(world: World): void {
  const { boss, crew } = world;
  const [first, second] = boss.strips;
  const move = moveOf(boss);
  if (move === 'strike') {
    mark(first, crew.x, STRIKE_HALF_WIDTH);
  } else if (move === 'tongs') {
    mark(first, crew.x - TONGS_REACH, TONGS_HALF_WIDTH);
    mark(second, crew.x + TONGS_REACH, TONGS_HALF_WIDTH);
  } else if (move === 'half') {
    mark(first, ((crew.x < 0 ? -1 : 1) * LANE_WIDTH) / 4, LANE_WIDTH / 4 + OVER_THE_LINE);
  } else if (move === 'other') {
    mark(first, -first.x, LANE_WIDTH / 4 + OVER_THE_LINE);
  } else if (move === 'quick') {
    mark(first, crew.x, QUICK_HALF_WIDTH);
  } else if (move === 'beat' || move === 'offbeat') {
    // Every other quarter of the lane, always with the one the crew stands in.
    const quarter = LANE_WIDTH / 4;
    const left = Math.min(3, Math.floor((crew.x + LANE_WIDTH / 2) / quarter)) % 2;
    mark(first, (left - 1.5) * quarter, quarter / 2 + OVER_THE_LINE);
    mark(second, (left + 0.5) * quarter, quarter / 2 + OVER_THE_LINE);
  } else if (move === 'wave' || move === 'quake') {
    // The gap is always on the other side, so that nobody can just stay where they are.
    const nearest = move === 'quake' ? QUAKE_NEAREST : WAVE_NEAREST;
    markAround(boss, (crew.x < 0 ? 1 : -1) * (nearest + next(world.rng) * (WAVE_FARTHEST - nearest)), WAVE_GAP);
  } else if (move === 'sides') {
    markAround(boss, 0, SIDES_LEAVE);
  } else if (move === 'middle') {
    mark(first, 0, MIDDLE_HALF_WIDTH);
  } else {
    tell(world, 'whistle', boss.x, boss.at);
  }
}

/** Whether the middle of the crew is in a strip. Standing half out of it is enough to be missed. */
export const isIn = ({ x, half }: Strip, crew: number): boolean => Math.abs(crew - x) < half;

function land(world: World): void {
  const { boss, crew } = world;
  const move = moveOf(boss);
  if (move === 'call') {
    call(world);
    return;
  }
  const before = crew.count;
  const [first, second] = boss.strips;
  if (isIn(first, crew.x) || isIn(second, crew.x)) lose(world, Math.max(BLOW_LEAST, Math.round(before * MOVES[move].share * world.perks.blows)));
  // In the gap of a quake stands a trampoline.
  else if (move === 'quake') bounce(world, HOP);
  for (const strip of boss.strips) {
    if (strip.half > 0) tell(world, 'blow', strip.x, world.walked, null, before, crew.count);
    strip.half = 0;
  }
}

/** Runners come past him, over the whole width of the lane. */
function call(world: World): void {
  const { boss, guards } = world;
  const { guards: many, health } = boss.calls;
  for (let i = 0; i < many && world.awake < world.asleep && world.awake < MOST_AWAKE; i++) {
    const guard = guards[world.awake++];
    guard.kind = 'runner';
    guard.x = ((i + 0.5) / many - 0.5) * (LANE_WIDTH - 1);
    guard.at = boss.at + 2 + (i % 3) * 1.2;
    guard.was = guard.at;
    guard.health = health;
  }
}
