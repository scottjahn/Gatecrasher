import { describe, expect, it } from 'vitest';
import type { LevelFile } from '../src/sim/level.ts';
import { playAll, type Job } from '../tools/botRuns.ts';
import type { PlayerName } from '../tools/bots.ts';
import { parseLevel, problemsIn, readLevels } from '../tools/levels.ts';

const levels = readLevels();

it('there are ten of them, each with a name of its own', () => {
  expect(levels).toHaveLength(10);
  expect(new Set(levels.map(({ name }) => name)).size).toBe(10);
});

it('use everything there is between them', () => {
  const used = new Set(
    levels.flatMap(({ rows, hordes, hazards, crates, boss }) => [
      ...rows.flatMap(({ gates, slides }) => [slides ? 'slides' : '', ...gates.flatMap((gate) => (gate ? [gate.kind, gate.weapon ?? '', gate.lock ? 'lock' : '', gate.hidden ? 'hidden' : ''] : []))]),
      ...[...hordes, ...hazards, boss].map(({ kind }) => kind),
      ...crates.map(() => 'crate'),
    ]),
  );
  const all = 'add times rate weapon slides lock hidden popper cake laser bouncer runner doorman pinata photographer speaker tower sprinkler crate dad security';
  expect(all.split(' ').filter((name) => !used.has(name))).toEqual([]);
});

describe('the check', () => {
  const good: LevelFile = {
    name: 'Good',
    crew: 5,
    rows: [{ at: 40, gates: [{ kind: 'add', value: 5, cost: 10 }, null] }],
    hordes: [{ at: 60, kind: 'bouncer', guards: 4, health: 1, x: 0, width: 2 }],
    boss: { kind: 'dad', at: 120, health: 10 },
  };

  it('has nothing to say about a good level', () => {
    expect(problemsIn(good)).toEqual([]);
  });

  it.each<[string, (level: any) => void, RegExp]>([
    ['a word it does not know', (level) => (level.hordes[0].kind = 'bouncre'), /hordes\/0\/kind .*bouncer/],
    ['a missing number', (level) => delete level.rows[0].gates[0].value, /gates\/0 .*'value'/],
    ['a weapon gate without a weapon', (level) => (level.rows[0].gates[0] = { kind: 'weapon' }), /gates\/0 .*'weapon'/],
    ['a misspelt name', (level) => (level.rows[0].gates[0].locked = 5), /gates\/0 .*locked/],
    ['a horde beside the lane', (level) => (level.hordes[0].x = 3.8), /hordes\[0\] sticks out/],
    ['a gate behind the boss', (level) => (level.rows[0].at = 110), /rows\[0\] at 110 is past/],
    ['things out of order', (level) => level.hordes.push({ ...level.hordes[0], at: 50 }), /hordes\[1\] at 50 comes before/],
    ['more guards than a phone can draw', (level) => level.hordes.push({ ...level.hordes[0], guards: 200 }, { ...level.hordes[0], guards: 200 }), /404 guards/],
    ['a way that is too long', (level) => (level.boss.at = 900), /146 seconds/],
  ])('finds %s', (_, spoil, says) => {
    const level = structuredClone(good);
    spoil(level);
    expect(problemsIn(level).join('\n')).toMatch(says);
  });

  it('names the file, also when it is not JSON at all', () => {
    expect(() => parseLevel('{ "name": ', '04-oops.json')).toThrow(/^04-oops\.json: /);
    expect(() => parseLevel('{}', '04-oops.json')).toThrow(/^04-oops\.json:\n- /);
  });
});

/** The exit criterion of M3. `npm run bots` plays more runs than this, and shows the numbers. */
describe('played by bots', () => {
  const RUNS: Partial<Record<PlayerName, number>> = { best: 1, greedy: 10, casual: 40, random: 40, idle: 20 };
  const jobs = levels.flatMap((level, i) =>
    Object.entries(RUNS).flatMap(([player, runs]) => Array.from({ length: runs }, (_, seed): Job & { i: number } => ({ level, player: player as PlayerName, seed: seed + 500, i }))),
  );

  it('the best player wins every level, and wandering about loses most from level 4 on', { timeout: 180_000 }, async () => {
    const results = await playAll(jobs);
    const wins = (player: PlayerName) => levels.map((_, i) => {
      const mine = results.filter((_, j) => jobs[j].i === i && jobs[j].player === player);
      return mine.filter(({ won }) => won).length / mine.length;
    });
    expect(wins('best')).toEqual(levels.map(() => 1));
    expect(Math.max(...wins('random').slice(3))).toBeLessThan(0.3);
    expect(Math.max(...wins('idle'))).toBeLessThanOrEqual(0.2);
    expect(Math.min(...wins('greedy'))).toBeGreaterThanOrEqual(0.7);
    // Hands that are not perfect are enough, and the first levels are kind.
    expect(Math.min(...wins('casual'))).toBeGreaterThan(0.35);
    expect(Math.min(...wins('casual').slice(0, 3))).toBeGreaterThan(0.85);
  });
});
