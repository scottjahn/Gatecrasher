/** What the levels and the economy promise, played by bots. All in one file, so that they do not get in each other's way. */
import { describe, expect, it } from 'vitest';
import { dayOf, seedOf } from '../src/progress/day.ts';
import { dailyLevel, endlessLevel } from '../src/sim/chanceParties.ts';
import { TWISTS, twistLevel } from '../src/sim/weeklyParties.ts';
import { playAll, type Job } from '../tools/botRuns.ts';
import type { PlayerName } from '../tools/bots.ts';
import type { Level } from '../src/sim/level.ts';
import { liveAll, type CareerJob } from '../tools/careers.ts';
import { readLevels } from '../tools/levels.ts';
import { usualPerks } from '../tools/usual.ts';

/** Milliseconds. The machines at GitHub have far fewer processors than most. */
const PATIENCE = 900_000;
const levels = readLevels();
const mean = (list: number[]) => list.reduce((sum, n) => sum + n, 0) / list.length;

/** The exit criterion of M3. `npm run bots` plays more runs than this, and shows the numbers. */
describe('the levels', () => {
  const RUNS: Partial<Record<PlayerName, number>> = { best: 1, greedy: 5, casual: 24, random: 24, idle: 10 };
  const jobs = levels.flatMap((level, i) =>
    Object.entries(RUNS).flatMap(([player, runs]) => Array.from({ length: runs }, (_, seed): Job & { i: number } => ({ level, player: player as PlayerName, seed: seed + 500, i, perks: usualPerks(i + 1) }))),
  );

  it('can all be won with three stars, and wandering about loses most from level 4 on', { timeout: PATIENCE }, async () => {
    const results = await playAll(jobs);
    const of = (player: PlayerName) => levels.map((_, i) => results.filter((_, j) => jobs[j].i === i && jobs[j].player === player));
    const wins = (player: PlayerName) => of(player).map((mine) => mine.filter(({ won }) => won).length / mine.length);
    expect(wins('best')).toEqual(levels.map(() => 1));
    of('best').forEach(([{ crew }], i) => expect(crew).toBeGreaterThanOrEqual(levels[i].stars![1]));
    expect(Math.max(...wins('random').slice(3))).toBeLessThan(0.45);
    expect(mean(wins('random').slice(3))).toBeLessThan(0.12);
    expect(Math.max(...wins('idle'))).toBeLessThanOrEqual(0.3);
    expect(mean(wins('idle'))).toBeLessThan(0.06);
    expect(Math.min(...wins('greedy'))).toBeGreaterThanOrEqual(0.6);
    // Hands that are not perfect are enough, and the first levels are kind.
    expect(Math.min(...wins('casual'))).toBeGreaterThan(0.3);
    expect(mean(wins('casual'))).toBeGreaterThan(0.7);
    expect(Math.min(...wins('casual').slice(0, 3))).toBeGreaterThan(0.85);
  });
});

/** The exit criterion of M5. `npm run economy` shows the numbers. */
describe('the economy', () => {
  it('takes a beginner from an empty save to the end of the first world, without a level played again for coins', { timeout: PATIENCE }, async () => {
    const jobs = Array.from({ length: 16 }, (_, seed): CareerJob => ({ player: 'beginner', seed: seed + 300, upTo: 10 }));
    const careers = await liveAll(jobs);
    // Every level is won after a few tries at most, with nothing but what the way there has brought.
    expect(Math.max(...careers.flatMap(({ tries }) => tries))).toBeLessThanOrEqual(12);
    expect(mean(careers.map(({ runs }) => runs))).toBeLessThan(24);
    // Something new to buy after the first win or two, and plenty left for later.
    expect(Math.max(...careers.map(({ bought }) => bought[0]))).toBeLessThanOrEqual(5);
    expect(mean(careers.map(({ upgrades }) => upgrades))).toBeGreaterThan(8);
    expect(Math.max(...careers.map(({ upgrades }) => upgrades))).toBeLessThan(28);
  });

  it('takes a beginner through all five worlds, without a wall anywhere', { timeout: PATIENCE }, async () => {
    const careers = await liveAll(Array.from({ length: 10 }, (_, seed): CareerJob => ({ player: 'beginner', seed: seed + 700 })));
    // The exit criterion of M6, with the moon added to it. Nobody gives up a level, and on average none takes long.
    expect(Math.max(...careers.flatMap(({ tries }) => tries))).toBeLessThan(40);
    levels.forEach(({ name }, i) => expect(mean(careers.map(({ tries }) => tries[i])), name).toBeLessThan(8));
    expect(mean(careers.map(({ runs }) => runs))).toBeLessThan(140);
    // There is still something to buy by the third world.
    expect(mean(careers.map(({ bought }) => bought.length))).toBeGreaterThan(25);
  });
});

describe('parties laid out by chance', () => {
  it('can be won on every day, and ordinary players win most of them', { timeout: PATIENCE }, async () => {
    const seeds = Array.from({ length: 60 }, (_, i) => seedOf(dayOf(new Date(2026, 11, 27 + i))));
    const jobs = seeds.flatMap((seed) => [0, 1, 2].map((hand): Job => ({ level: dailyLevel(seed), player: 'casual', seed, hand })));
    const results = await playAll(jobs);
    const share = results.filter(({ won }) => won).length / jobs.length;
    expect(share).toBeGreaterThan(0.55);
    expect(share).toBeLessThan(0.92);
    const hard = seeds.filter((seed) => !results.some(({ won }, j) => jobs[j].seed === seed && won));
    const best = await playAll(hard.map((seed) => ({ level: dailyLevel(seed), player: 'best', seed })));
    expect(best.every(({ won }) => won)).toBe(true);
  });

  it('are fair in every week, whatever the twist', { timeout: PATIENCE }, async () => {
    const weeks = TWISTS.flatMap((twist) => twist.layouts.map((seed) => ({ level: twistLevel(twist, seed), seed })));
    const HANDS: Partial<Record<PlayerName, number>> = { casual: 32, greedy: 3, random: 3, idle: 2 };
    // Other people every week. The same few would all be a little worse than most, or better.
    const jobs = weeks.flatMap(({ level, seed }, week) => Object.entries(HANDS).flatMap(([player, many]) => Array.from({ length: many }, (_, hand): Job => ({ level, player: player as PlayerName, seed, hand: week * 32 + hand }))));
    const results = await playAll(jobs);
    const wins = (player: PlayerName, level?: Level) => mean(results.flatMap(({ won }, i) => (jobs[i].player === player && (!level || jobs[i].level === level) ? [Number(won)] : [])));
    expect(wins('casual')).toBeGreaterThan(0.5);
    expect(wins('casual')).toBeLessThan(0.85);
    // Seven days are long, so there is no week that ordinary players cannot win.
    for (const { level, seed } of weeks) expect(wins('casual', level), `${level.name} ${seed}`).toBeGreaterThan(0.25);
    expect(wins('random')).toBeLessThan(0.15);
    expect(wins('idle')).toBeLessThan(0.05);
    // Three stars can be had in every one of them.
    const hard = weeks.filter(({ level }) => !results.some(({ crew }, i) => jobs[i].level === level && crew >= level.stars![1]));
    const best = await playAll(hard.map(({ level, seed }) => ({ level, player: 'best', seed })));
    best.forEach(({ crew }, i) => expect(crew, `${hard[i].level.name} ${hard[i].seed}`).toBeGreaterThanOrEqual(hard[i].level.stars![1]));
  });

  it('end for everyone when they never end by themselves', { timeout: PATIENCE }, async () => {
    const jobs = (['beginner', 'casual', 'greedy'] as const).flatMap((player) => Array.from({ length: 16 }, (_, seed): Job => ({ level: endlessLevel(seed), player, seed })));
    const results = await playAll(jobs);
    const seconds = (player: PlayerName) => mean(results.filter((_, i) => jobs[i].player === player).map((result) => result.seconds));
    expect(results.some(({ won }) => won)).toBe(false);
    expect(seconds('beginner')).toBeGreaterThan(45);
    expect(seconds('casual')).toBeGreaterThan(seconds('beginner'));
    expect(seconds('greedy')).toBeLessThan(330);
  });
});
