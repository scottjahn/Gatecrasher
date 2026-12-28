import { describe, expect, it } from 'vitest';
import { dayOf, seedOf } from '../src/progress/day.ts';
import { dailyLevel, endlessLevel } from '../src/sim/chanceParties.ts';
import { problemsIn } from '../tools/levels.ts';

const days = Array.from({ length: 500 }, (_, i) => dayOf(new Date(2026, 11, 27 + i)));
const parties = days.map((day) => dailyLevel(seedOf(day)));

describe('today’s party', () => {
  it('is the same whenever it is laid out', () => {
    expect(dailyLevel(seedOf(days[3]))).toEqual(parties[3]);
    expect(parties[3]).not.toEqual(parties[4]);
  });

  it('is a level like any other, on every day', () => {
    // As it would be in a file, without what is not there.
    expect(parties.flatMap((party) => problemsIn(JSON.parse(JSON.stringify(party))))).toEqual([]);
  });

  it('has all kinds of everything in the course of a few weeks', () => {
    const month = JSON.stringify(parties.slice(0, 30));
    for (const name of ['popper', 'cake', 'laser', 'runner', 'doorman', 'pinata', 'photographer', 'speaker', 'sprinkler', 'tower', 'lock', 'hidden', 'slides', 'dad', 'security', 'gives', 'rate']) expect(month).toContain(`"${name}"`);
    expect(new Set(parties.slice(0, 30).map(({ name }) => name)).size).toBeGreaterThan(20);
  });
});

describe('the party that never ends', () => {
  const party = endlessLevel(5);

  it('is another one every time', () => {
    expect(endlessLevel(5)).toEqual(party);
    expect(endlessLevel(6)).not.toEqual(party);
  });

  it('never has more guards in sight than a phone can draw', () => {
    for (const { at } of party.hordes) expect(party.hordes.filter((horde) => horde.at >= at && horde.at < at + 95).reduce((sum, { guards }) => sum + guards, 0)).toBeLessThanOrEqual(400);
  });

  it('gets harder for as long as anyone lasts', () => {
    const hits = (from: number) => party.hordes.filter(({ at }) => at > from && at < from + 300).reduce((sum, { guards, health }) => sum + guards * health, 0);
    for (let from = 300; from < 3000; from += 300) expect(hits(from)).toBeGreaterThan(hits(from - 300));
  });
});
