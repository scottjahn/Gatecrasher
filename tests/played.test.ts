/** What the levels and the economy promise, played by bots. All in one file, so that they do not get in each other's way. */
import { describe, expect, it } from 'vitest';
import { dayOf, seedOf } from '../src/progress/day.ts';
import { dailyLevel, endlessLevel } from '../src/sim/chanceParties.ts';
import { playAll, type Job } from '../tools/botRuns.ts';
import type { PlayerName } from '../tools/bots.ts';
import { liveAll, type CareerJob } from '../tools/careers.ts';
import { readLevels } from '../tools/levels.ts';

/** Milliseconds. The machines at GitHub have far fewer processors than most. */
const PATIENCE = 400_000;
const levels = readLevels();
const mean = (list: number[]) => list.reduce((sum, n) => sum + n, 0) / list.length;

/** The exit criterion of M3. `npm run bots` plays more runs than this, and shows the numbers. */
describe('the levels', () => {
  const RUNS: Partial<Record<PlayerName, number>> = { best: 1, greedy: 10, casual: 40, random: 40, idle: 20 };
  const jobs = levels.flatMap((level, i) =>
    Object.entries(RUNS).flatMap(([player, runs]) => Array.from({ length: runs }, (_, seed): Job & { i: number } => ({ level, player: player as PlayerName, seed: seed + 500, i }))),
  );

  it('can all be won with three stars, and wandering about loses most from level 4 on', { timeout: PATIENCE }, async () => {
    const results = await playAll(jobs);
    const of = (player: PlayerName) => levels.map((_, i) => results.filter((_, j) => jobs[j].i === i && jobs[j].player === player));
    const wins = (player: PlayerName) => of(player).map((mine) => mine.filter(({ won }) => won).length / mine.length);
    expect(wins('best')).toEqual(levels.map(() => 1));
    of('best').forEach(([{ crew }], i) => expect(crew).toBeGreaterThanOrEqual(levels[i].stars![1]));
    expect(Math.max(...wins('random').slice(3))).toBeLessThan(0.3);
    expect(Math.max(...wins('idle'))).toBeLessThanOrEqual(0.2);
    expect(Math.min(...wins('greedy'))).toBeGreaterThanOrEqual(0.7);
    // Hands that are not perfect are enough, and the first levels are kind.
    expect(Math.min(...wins('casual'))).toBeGreaterThan(0.35);
    expect(Math.min(...wins('casual').slice(0, 3))).toBeGreaterThan(0.85);
  });
});

/** The exit criterion of M5. `npm run economy` shows the numbers. */
describe('the economy', () => {
  it('takes a beginner from an empty save to the end of the first world, without a level played again for coins', { timeout: PATIENCE }, async () => {
    const jobs = Array.from({ length: 16 }, (_, seed): CareerJob => ({ player: 'beginner', seed: seed + 300 }));
    const careers = await liveAll(jobs);
    // Every level is won after a few tries at most, with nothing but what the way there has brought.
    expect(Math.max(...careers.flatMap(({ tries }) => tries))).toBeLessThanOrEqual(12);
    expect(mean(careers.map(({ runs }) => runs))).toBeLessThan(24);
    // Something new to buy after the first win or two, and plenty left for later.
    expect(Math.max(...careers.map(({ bought }) => bought[0]))).toBeLessThanOrEqual(5);
    expect(mean(careers.map(({ upgrades }) => upgrades))).toBeGreaterThan(8);
    expect(Math.max(...careers.map(({ upgrades }) => upgrades))).toBeLessThan(28);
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
