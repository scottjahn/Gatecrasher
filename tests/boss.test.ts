import { describe, expect, it } from 'vitest';
import { isIn, moveOf } from '../src/sim/boss.ts';
import { steerLimit } from '../src/sim/formation.ts';
import { BOSS_STOP, BOSSES, type BossKind, type BossMove, HOP, LANE_WIDTH, MIDDLE_HALF_WIDTH, MOVES, OVER_THE_LINE, QUICK_HALF_WIDTH, SIDES_LEAVE, STEER_SPEED, STEPS_PER_SECOND, STRIKE_HALF_WIDTH, WAVE_FARTHEST, WAVE_GAP } from '../src/sim/rules.ts';
import { isOver, newWorld, type World } from '../src/sim/world.ts';
import { happened, lane, quiet, run } from './lane.ts';

const door = (kind: BossKind, health: number) => lane({ crew: 100, boss: { kind, at: BOSS_STOP + 1, health, calls: { guards: 9, health: 2 } } });

it('is beaten by shots that land on him', () => {
  const world = newWorld(door('dad', 500), 1);
  run(world, (w) => w.boss.x, isOver);
  expect(world.phase).toBe('won');
  expect(happened(world).at(-1)?.type).toBe('won');
  expect(world.walked).toBeCloseTo(1, 0);
});

it('ends the run by himself if he is ignored', () => {
  const world = quiet(newWorld(door('dad', 1e9), 1));
  run(world, 0, isOver);
  expect(world.phase).toBe('lost');
  expect(world.tick / STEPS_PER_SECOND).toBeLessThan(75);
});

/** Goes to the next time he shows this move, and then steers as told until it has landed. Returns what it cost. */
function meet(kind: BossKind, move: BossMove, steer: (world: World) => number): number {
  const world = quiet(newWorld(door(kind, 1e9), 1));
  // Stays out of everything else.
  const safe = (w: World) => (w.boss.warning ? steer(w) : 0.01);
  run(world, safe, (w) => w.boss.warning && moveOf(w.boss) === move);
  const before = world.crew.count;
  const at = world.boss.move;
  run(world, steer, (w) => w.boss.move > at);
  return before - world.crew.count;
}

/** The nearest place that is not marked. */
const dodge = ({ boss, crew }: World): number => {
  const limit = steerLimit(crew.count);
  const places = [crew.x, ...Array.from({ length: 41 }, (_, i) => (i / 20 - 1) * limit + 0.01)].filter((x) => Math.abs(x) <= limit + 0.02);
  return places.find((x) => boss.strips.every((strip) => strip.half === 0 || !isIn({ x: strip.x, half: strip.half + 0.05 }, x))) ?? crew.x;
};

/** Metres to safety from the worst place in each move, for a crew that follows along. */
const FARTHEST: Record<BossMove, number> = {
  strike: STRIKE_HALF_WIDTH,
  tongs: 0,
  half: LANE_WIDTH / 2 + OVER_THE_LINE,
  other: LANE_WIDTH / 2 + OVER_THE_LINE,
  call: 0,
  beat: LANE_WIDTH / 8 + OVER_THE_LINE,
  offbeat: LANE_WIDTH / 8 + OVER_THE_LINE,
  wave: LANE_WIDTH / 2 + WAVE_FARTHEST - WAVE_GAP,
  quick: QUICK_HALF_WIDTH,
  sides: LANE_WIDTH / 2 - SIDES_LEAVE,
  middle: MIDDLE_HALF_WIDTH,
  quake: LANE_WIDTH / 2 + WAVE_FARTHEST - WAVE_GAP,
};

describe.each(Object.keys(BOSSES) as BossKind[])('%s', (kind) => {
  const moves = [...new Set([...BOSSES[kind].calm])].filter((move) => move !== 'call');

  it.each(moves)('shows where he will %s, and misses a crew that gets out of the way', (move) => {
    expect(meet(kind, move, dodge)).toBe(0);
  });

  it('gives time enough to look, decide and get out of the way, even from the worst place', () => {
    for (const move of new Set([...BOSSES[kind].calm, ...BOSSES[kind].angry])) expect(MOVES[move].warning - FARTHEST[move] / STEER_SPEED, move).toBeGreaterThanOrEqual(0.7);
  });

  it('leaves no place where a crew can just stand still', () => {
    for (const x of [-2.4, -1.9, -0.95, 0, 0.95, 1.9, 2.4]) {
      const world = quiet(newWorld(door(kind, 1e6), 1));
      const events = run(world, x, (w) => w.tick > STEPS_PER_SECOND * 25);
      expect(events.some(({ type, before, after }) => type === 'blow' && after < before), `at ${x}`).toBe(true);
    }
  });

  it('gets angry when half beaten, and then has other moves', () => {
    const world = quiet(newWorld(door(kind, 1e6), 1));
    run(world, dodge, (w) => w.boss.awake > 10);
    world.boss.health = 4e5;
    run(world, dodge, (w) => w.boss.angry);
    expect(world.boss.angry).toBe(true);
    expect(world.boss.move).toBe(0);
  });
});

it('strikes, tongs and halves each catch the crew that does the wrong thing', () => {
  expect(meet('dad', 'strike', () => 0.01)).toBe(20);
  expect(meet('dad', 'tongs', ({ boss }) => boss.strips[1].x)).toBeGreaterThan(0);
  expect(meet('security', 'half', ({ boss }) => boss.strips[0].x)).toBeGreaterThan(0);
});

it('the astronaut shakes the whole lane, and only the trampoline in the gap takes the crew over it', () => {
  const world = quiet(newWorld(door('astronaut', 1e9), 1));
  const quakes = (w: World) => w.boss.warning && moveOf(w.boss) === 'quake';
  run(world, dodge, quakes);
  const events = run(world, ({ boss }) => boss.gap, (w) => w.crew.air > 0);
  expect(events.filter(({ type }) => type === 'bounced')).toHaveLength(1);
  expect(world.crew.flight).toBe(HOP);
  expect(world.crew.count).toBe(100);
  expect(run(world, 0, (w) => w.crew.air <= 0).some(({ type }) => type === 'landed')).toBe(true);
  expect(meet('astronaut', 'quake', ({ boss }) => -Math.sign(boss.gap) * 2)).toBeGreaterThan(20);
});

it('the head of security whistles for runners, who come after a moment', () => {
  const world = quiet(newWorld(door('security', 1e9), 1));
  const events = run(world, dodge, (w) => w.awake > 0);
  expect(events.some(({ type }) => type === 'whistle')).toBe(true);
  expect(world.awake).toBe(9);
  expect(world.guards.slice(0, 9).every(({ kind, health }) => kind === 'runner' && health === 2)).toBe(true);
});
