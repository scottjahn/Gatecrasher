import { describe, expect, it } from 'vitest';
import { type LevelFile, WORLDS } from '../src/sim/level.ts';
import { parseLevel, problemsIn, readLevels } from '../tools/levels.ts';

const levels = readLevels();

it('there are ten in each world, all with a name of their own', () => {
  expect(levels.map(({ world }) => world)).toEqual(WORLDS.flatMap((world) => Array(10).fill(world)));
  expect(new Set(levels.map(({ name }) => name)).size).toBe(levels.length);
});

it('end with the boss of their world, who is new there', () => {
  const last = levels.filter((_, i) => i % 10 === 9).map(({ boss }) => boss.kind);
  expect(last).toEqual(['security', 'dj', 'captain', 'host', 'astronaut']);
  for (const [i, kind] of (['dj', 'captain', 'host', 'astronaut'] as const).entries()) expect(levels.findIndex(({ boss }) => boss.kind === kind)).toBeGreaterThanOrEqual((i + 1) * 10);
});

it('bring one new thing in each world, right at its start', () => {
  const first = (has: (level: (typeof levels)[number]) => boolean) => levels.findIndex(has) + 1;
  expect(first(({ lights }) => lights.length > 0)).toBe(11);
  expect(first(({ wind }) => !!wind)).toBe(21);
  expect(first(({ hordes }) => hordes.some(({ kind }) => kind === 'guest'))).toBe(31);
  expect(first(({ trampolines = [] }) => trampolines.length > 0)).toBe(41);
});

it('use everything there is between them', () => {
  const used = new Set(
    levels.flatMap(({ rows, hordes, hazards, crates, boss }) => [
      ...rows.flatMap(({ gates, slides }) => [slides ? 'slides' : '', ...gates.flatMap((gate) => (gate ? [gate.kind, gate.weapon ?? '', gate.lock ? 'lock' : '', gate.hidden ? 'hidden' : ''] : []))]),
      ...[...hordes, ...hazards, boss].map(({ kind }) => kind),
      ...crates.map(() => 'crate'),
    ]),
  );
  const all = 'add times rate weapon slides lock hidden popper cake laser bouncer runner doorman pinata photographer speaker tower sprinkler crate dad security dj captain host guest astronaut';
  expect(all.split(' ').filter((name) => !used.has(name))).toEqual([]);
});

describe('the check', () => {
  const good: LevelFile = {
    name: 'Good',
    world: 'backyard',
    stars: [10, 20],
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
    ['a light beside the lane', (level) => (level.lights = [{ at: 50, long: 20, x: 3, reach: 2, seconds: 8 }]), /lights\[0\] wanders off/],
    ['a trampoline beside the lane', (level) => (level.trampolines = [{ at: 50, x: 2, reach: 1, seconds: 4 }]), /trampolines\[0\] sticks out/],
    ['a trampoline right in front of the boss', (level) => (level.trampolines = [{ at: 90, x: 0 }]), /trampolines\[0\] throws the crew at the boss/],
    ['stars the wrong way round', (level) => (level.stars = [20, 10]), /three stars/],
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
