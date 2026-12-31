import { describe, expect, it } from 'vitest';
import { leaderLine, upgradeLine } from '../src/words.ts';
import { dayOf, seedOf } from '../src/progress/day.ts';
import { LEADER_NAMES, LEADERS } from '../src/progress/leaders.ts';
import { settle, starsFor, type Outcome } from '../src/progress/rewards.ts';
import { newSave } from '../src/progress/save.ts';
import { coinBonus, costOf, perksOf, UPGRADE_NAMES, UPGRADES } from '../src/progress/upgrades.ts';
import { extrasOpen, isOpen, nextLevel } from '../src/progress/way.ts';
import { COSTUMES } from '../src/art/figure.ts';
import { NO_PERKS } from '../src/sim/perks.ts';
import { dailyLevel } from '../src/sim/chanceParties.ts';
import { levelIds, readLevels } from '../tools/levels.ts';

const none = { crew: 0, power: 0, rate: 0, coins: 0 };
const run = (parts: Partial<Outcome> = {}): Outcome => ({ won: true, crew: 100, walked: 300, way: 1, beaten: 100, ...parts });
const level = (id = 'pop', number = 3) => ({ kind: 'level', id, number }) as const;
const goals: [number, number] = [90, 130];

describe('stars', () => {
  it.each([[89, 1], [90, 2], [129, 2], [130, 3], [999, 3]])('%i that get in are worth %i', (crew, stars) => {
    expect(starsFor({ won: true, crew }, goals)).toBe(stars);
  });

  it('are only for getting in', () => {
    expect(starsFor({ won: false, crew: 500 }, goals)).toBe(0);
  });

  it('are kept at their best, and pay only once', () => {
    const save = newSave();
    const first = settle(save, level(), run(), goals);
    expect(first).toMatchObject({ stars: 2, newStars: 2, record: false });
    const same = settle(save, level(), run(), goals);
    expect(same).toMatchObject({ stars: 2, newStars: 0, record: false });
    expect(same.coins).toBeLessThan(first.coins);
    expect(settle(save, level(), run({ crew: 20 }), goals)).toMatchObject({ stars: 1, newStars: 0, record: false });
    expect(save.levels.pop).toEqual({ stars: 2, best: 100 });
    expect(settle(save, level(), run({ crew: 200 }), goals)).toMatchObject({ stars: 3, newStars: 1, record: true });
    expect(save.levels.pop).toEqual({ stars: 3, best: 200 });
  });

  it('win over leaders, each at a number that the levels there are can give', () => {
    const save = newSave();
    settle(save, level('a', 1), run({ crew: 200 }), goals);
    expect(settle(save, level('b', 2), run({ crew: 200 }), goals).joined).toBe('banana');
    expect(settle(save, level('b', 2), run({ crew: 200 }), goals).joined).toBeNull();
    const needed = LEADER_NAMES.map((name) => LEADERS[name].stars);
    expect(needed[0]).toBe(0);
    expect(needed).toEqual([...new Set(needed)].sort((a, b) => a - b));
    expect(needed.at(-1)).toBeLessThanOrEqual(levelIds().length * 3);
  });
});

describe('coins', () => {
  it('come from every run, and more of them from a better one', () => {
    const paid = (outcome: Outcome) => settle(newSave(), level(), outcome, goals).coins;
    const early = paid(run({ won: false, way: 0.1, beaten: 0 }));
    const late = paid(run({ won: false, way: 0.9, beaten: 80 }));
    expect(early).toBeGreaterThan(0);
    expect(late).toBeGreaterThan(early);
    expect(paid(run())).toBeGreaterThan(late * 1.5);
    expect(settle(newSave(), level(), run({ won: false }), goals).stars).toBe(0);
  });

  it('are more with deeper pockets', () => {
    const save = newSave();
    save.upgrades.coins = 10;
    expect(coinBonus(save.upgrades)).toBe(2);
    expect(settle(save, level(), run(), goals).coins).toBeCloseTo(2 * settle(newSave(), level(), run(), goals).coins, -1);
  });

  it('are extra for the first win of a day, and only that one', () => {
    const save = newSave();
    const today = { kind: 'daily', id: '2026-12-27' } as const;
    settle(save, today, run({ won: false }), goals);
    expect(save.daily.days).toBe(0);
    const first = settle(save, today, run(), goals);
    const second = settle(save, today, run({ crew: 150 }), goals);
    expect(first.coins - second.coins).toBe(100);
    expect(second.record).toBe(true);
    expect(save.daily).toEqual({ day: '2026-12-27', stars: 3, best: 150, days: 1 });
    // The next day starts afresh.
    expect(settle(save, { kind: 'daily', id: '2026-12-28' }, run({ crew: 50 }), goals)).toMatchObject({ stars: 1, record: false });
    expect(save.daily).toEqual({ day: '2026-12-28', stars: 1, best: 50, days: 2 });
    // They are not on the map, so they do not win anyone over either.
    expect(save.levels).toEqual({});
  });

  it('are extra for the first win of a week as well, next to those of the day', () => {
    const save = newSave();
    const week = { kind: 'weekly', id: '2026-12-28' } as const;
    const first = settle(save, week, run(), goals);
    const second = settle(save, week, run({ crew: 150 }), goals);
    expect(first.coins - second.coins).toBe(250);
    expect(second.record).toBe(true);
    expect(save.weekly).toEqual({ week: '2026-12-28', stars: 3, best: 150, weeks: 1 });
    expect(save.daily).toEqual(newSave().daily);
    settle(save, { kind: 'weekly', id: '2027-01-04' }, run({ crew: 50 }), goals);
    expect(save.weekly).toEqual({ week: '2027-01-04', stars: 1, best: 50, weeks: 2 });
    expect(save.levels).toEqual({});
  });

  it('are paid for metres in the party without end', () => {
    const save = newSave();
    expect(settle(save, { kind: 'endless' }, run({ won: false, walked: 400.7 }))).toMatchObject({ stars: 0, record: false });
    expect(save.endless).toBe(400);
    expect(settle(save, { kind: 'endless' }, run({ won: false, walked: 300 })).record).toBe(false);
    expect(settle(save, { kind: 'endless' }, run({ won: false, walked: 500 })).record).toBe(true);
    expect(save.endless).toBe(500);
  });
});

describe('upgrades', () => {
  it.each(UPGRADE_NAMES)('%s cost more each time, until there are no more', (name) => {
    const costs = Array.from({ length: UPGRADES[name].most }, (_, have) => costOf(name, { ...none, [name]: have })!);
    costs.slice(1).forEach((cost, i) => expect(cost).toBeGreaterThan(costs[i]));
    expect(costOf(name, { ...none, [name]: UPGRADES[name].most })).toBeNull();
  });

  it('come on top of what the leader brings', () => {
    expect(perksOf(none, {})).toEqual(NO_PERKS);
    expect(perksOf({ ...none, crew: 3, power: 2 }, { crew: 2, guards: 0.75 })).toEqual({ ...NO_PERKS, crew: 5, power: 1.1, guards: 0.75 });
  });

  it('and leaders say what they do', () => {
    expect(upgradeLine('power', 3)).toBe('Throws 15% harder');
    expect(upgradeLine('crew', 1)).toBe('1 more at the start');
    expect(LEADER_NAMES.map(leaderLine)).toEqual([
      'Brings 2 more friends',
      'Guards grab 25% fewer',
      'Hazards take 50% fewer',
      'A boss’s blows take 25% fewer',
      'Hits bosses, crates and towers 12% harder',
      'Shots count 10% more on gates',
    ]);
    expect(LEADER_NAMES.toSorted()).toEqual(Object.keys(COSTUMES).toSorted());
  });
});

describe('the way', () => {
  const ids = ['a', 'b', 'c', 'd'];
  it('opens one level after the other', () => {
    const save = newSave();
    expect(ids.map((_, i) => isOpen(save, ids, i))).toEqual([true, false, false, false]);
    expect(nextLevel(save, ids)).toBe(0);
    save.levels = { a: { stars: 1, best: 1 }, b: { stars: 1, best: 1 } };
    expect(ids.map((_, i) => isOpen(save, ids, i))).toEqual([true, true, true, false]);
    expect(nextLevel(save, ids)).toBe(2);
    expect(extrasOpen(save, ids)).toBe(false);
    save.levels.c = { stars: 1, best: 1 };
    expect(extrasOpen(save, ids)).toBe(true);
    save.levels.d = { stars: 1, best: 1 };
    expect(nextLevel(save, ids)).toBe(3);
  });

  it('stays open when a level is put in between that nobody has won yet', () => {
    const save = newSave();
    save.levels = { a: { stars: 1, best: 1 }, b: { stars: 1, best: 1 } };
    expect(['a', 'new', 'b', 'c'].map((_, i) => isOpen(save, ['a', 'new', 'b', 'c'], i))).toEqual([true, true, true, true]);
  });

  it('gives every level goals for two and three stars', () => {
    for (const { stars } of readLevels()) expect(stars![1]).toBeGreaterThan(stars![0]);
  });
});

describe('days', () => {
  it('are those of the calendar on the wall', () => {
    expect(dayOf(new Date(2026, 11, 27, 0, 1))).toBe('2026-12-27');
    expect(dayOf(new Date(2027, 0, 3, 23, 59))).toBe('2027-01-03');
  });

  it('never change once they have been out: this is what everyone gets', () => {
    expect(seedOf('2026-12-27')).toMatchInlineSnapshot(`1971236326`);
    expect(dailyLevel(seedOf('2026-12-27')).name).toMatchInlineSnapshot(`"The posh quiz night"`);
  });
});
