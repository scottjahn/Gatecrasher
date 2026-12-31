import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { dayOf, seedOf } from '../src/progress/day.ts';
import { dailyLevel, endlessLevel } from '../src/sim/chanceParties.ts';
import { daysLeft, thisWeeksParty } from '../src/parties.ts';
import { TWISTS, twistLevel } from '../src/sim/weeklyParties.ts';
import { problemsIn } from '../tools/levels.ts';

const days = Array.from({ length: 500 }, (_, i) => dayOf(new Date(2026, 11, 27 + i)));
const parties = days.map((day) => dailyLevel(seedOf(day)));

/** Players with an older version would get another party than everyone else, so these only change on purpose. */
it('the parties of the versions that are out stay as they are', () => {
  const print = (levels: unknown[]) => createHash('sha256').update(JSON.stringify(levels)).digest('hex').slice(0, 16);
  expect(print(['2026-12-27', '2026-12-28', '2027-01-01', '2027-06-15'].map((day) => dailyLevel(seedOf(day))))).toBe('113b1843b0813363');
  expect(print([1, 2, 3].map(endlessLevel))).toBe('f9cb0a405afb4305');
});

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

describe('this week’s party', () => {
  const all = TWISTS.flatMap((twist) => twist.layouts.map((seed) => twistLevel(twist, seed)));

  it('is the same from Monday to Sunday, and then another', () => {
    const at = (day: number, hour = 12) => thisWeeksParty(new Date(2026, 11, day, hour));
    expect(at(28, 0)).toEqual(at(34, 23));
    expect(at(28).occasion.id).toBe('2026-12-28');
    expect(at(27, 23).occasion.id).toBe('2026-12-21');
    expect(at(35, 0).heading).not.toBe(at(34).heading);
    expect([28, 30, 34].map((day) => daysLeft(new Date(2026, 11, day)))).toEqual([7, 5, 1]);
  });

  it('has another twist every week, all the year round', () => {
    // Also over the days on which the clocks change.
    const year = Array.from({ length: 53 }, (_, i) => thisWeeksParty(new Date(2026, 11, 28 + i * 7)));
    expect(new Set(year.map(({ occasion }) => occasion.id)).size).toBe(53);
    for (let i = 0; i + TWISTS.length <= year.length; i++) expect(new Set(year.slice(i, i + TWISTS.length).map(({ heading }) => heading)).size).toBe(TWISTS.length);
    // Nobody gets the same one twice in a year.
    expect(new Set(year.map(({ level }) => JSON.stringify(level))).size).toBe(53);
  });

  it('is a level like any other, with a tip that says what is different', () => {
    expect(all.flatMap((level) => problemsIn(JSON.parse(JSON.stringify(level))))).toEqual([]);
    for (const { tip, name } of all) {
      expect(tip!.length, tip).toBeLessThanOrEqual(46);
      // It shares the width of a phone with two others.
      expect(name.length, name).toBeLessThanOrEqual(16);
    }
  });

  it('stays as it is in the versions that are out', () => {
    expect(createHash('sha256').update(JSON.stringify(all)).digest('hex').slice(0, 16)).toMatchInlineSnapshot(`"0e01e73cdeb03d5a"`);
  });
});
