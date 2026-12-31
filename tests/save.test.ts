import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Progress } from '../src/platform/progress.ts';
import { fromText, newSave, starsIn, toText, VERSION, type Save } from '../src/progress/save.ts';
import { levelIds } from '../tools/levels.ts';

const full: Save = {
  version: 3,
  coins: 1234,
  upgrades: { crew: 3, power: 10, rate: 0, coins: 1 },
  leader: 'banana',
  levels: { 'the-driveway': { stars: 3, best: 156 }, 'skate-night': { stars: 2, best: 201 } },
  endless: 812,
  daily: { day: '2026-12-27', stars: 2, best: 77, days: 9 },
  weekly: { week: '2026-12-21', stars: 1, best: 60, weeks: 4 },
};

/**
 * One save of every version that has ever been out, exactly as it was written. Never change these: add one for each new
 * version, with what it has to become.
 */
const OLD_SAVES: { version: number; text: string; becomes: Partial<Save> }[] = [
  {
    version: 1,
    text: '{"game":"Gatecrasher","version":1,"level":2}',
    becomes: { coins: 120, levels: { 'the-driveway': { stars: 1, best: 1 }, 'skate-night': { stars: 1, best: 1 } }, leader: 'hat', endless: 0 },
  },
  {
    version: 2,
    text: '{"game":"Gatecrasher","version":2,"coins":1234,"upgrades":{"crew":3,"power":10,"rate":0,"coins":1},"leader":"banana","levels":{"the-driveway":{"stars":3,"best":156},"skate-night":{"stars":2,"best":201}},"endless":812,"daily":{"day":"2026-12-27","stars":2,"best":77,"days":9}}',
    becomes: { ...full, weekly: newSave().weekly },
  },
  {
    version: 3,
    text: '{"game":"Gatecrasher","version":3,"coins":1234,"upgrades":{"crew":3,"power":10,"rate":0,"coins":1},"leader":"banana","levels":{"the-driveway":{"stars":3,"best":156},"skate-night":{"stars":2,"best":201}},"endless":812,"daily":{"day":"2026-12-27","stars":2,"best":77,"days":9},"weekly":{"week":"2026-12-21","stars":1,"best":60,"weeks":4}}',
    becomes: full,
  },
];

const read = (text: string): Save => {
  const result = fromText(text);
  if ('problem' in result) throw new Error(result.problem);
  return result.save;
};

describe('a save', () => {
  it('is the same after writing and reading', () => {
    expect(read(toText(full))).toEqual(full);
    expect(read(toText(newSave()))).toEqual(newSave());
  });

  it.each(OLD_SAVES)('of version $version can still be read', ({ text, becomes }) => {
    expect(read(text)).toMatchObject(becomes);
    expect(read(text).version).toBe(VERSION);
  });

  it('has an example here of every version', () => {
    expect(OLD_SAVES.map(({ version }) => version)).toEqual(Array.from({ length: VERSION }, (_, i) => i + 1));
  });

  it('uses the names of levels that exist', () => {
    const ten = read('{"game":"Gatecrasher","version":1,"level":99}');
    expect(Object.keys(ten.levels)).toEqual(levelIds().slice(0, 10));
  });

  it.each([['nothing', ''], ['no JSON', '{"game":'], ['a list', '[]'], ['another game', '{"game":"Warstory","version":2}'], ['no version', '{"game":"Gatecrasher"}'], ['a number', '7'], ['null', 'null']])(
    'is turned down when it is %s',
    (_, text) => {
      expect(fromText(text)).toEqual({ problem: 'broken' });
    },
  );

  it('from a newer version is turned down, but not called broken', () => {
    expect(fromText('{"game":"Gatecrasher","version":99}')).toEqual({ problem: 'newer' });
  });

  it('that somebody has been at still makes sense', () => {
    const odd = {
      game: 'Gatecrasher',
      version: 2,
      coins: -5,
      upgrades: { crew: 99, power: 'many', rate: 2.7, luck: 3 },
      leader: 'robot',
      levels: { 'the-driveway': { stars: 7, best: null }, '<img src=x>': { stars: 3, best: 1 }, pop: 'yes', 'skate-night': { stars: 0, best: 4 } },
      endless: 1e99,
      daily: { day: 'yesterday', stars: 3 },
      weekly: { week: 7, stars: 3 },
    };
    const save = read(JSON.stringify(odd));
    expect(save).toMatchObject({ coins: 0, upgrades: { crew: 10, power: 0, rate: 2, coins: 0 }, levels: { 'the-driveway': { stars: 3, best: 0 } }, endless: 1e9 });
    expect(Object.keys(save.levels)).toEqual(['the-driveway']);
    // Nobody leads who has not been won over.
    expect(save.leader).toBe('hat');
    expect(save.daily).toEqual(newSave().daily);
    expect(save.weekly).toEqual(newSave().weekly);
    expect(starsIn(save)).toBe(3);
  });
});

describe('the save in the browser', () => {
  let kept: Map<string, string>;
  beforeEach(() => {
    kept = new Map();
    vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value) });
  });
  afterEach(() => vi.unstubAllGlobals());
  const open = () => new Progress(() => {});

  it('starts empty, and is there the next time', () => {
    const first = open();
    expect(first.save).toEqual(newSave());
    first.save.coins = 50;
    first.keep();
    expect(open().save.coins).toBe(50);
    expect([...kept.keys()]).toEqual(['gatecrasher.save']);
  });

  it('goes on from what 0.4.0 kept, and leaves that alone', () => {
    kept.set('gatecrasher.level', '4');
    expect(starsIn(open().save)).toBe(4);
    open().keep();
    expect(kept.get('gatecrasher.level')).toBe('4');
  });

  it('keeps a broken one aside before starting again', () => {
    kept.set('gatecrasher.save', '{"game":"Gatecr');
    const progress = open();
    expect(progress.save).toEqual(newSave());
    progress.keep();
    expect(kept.get('gatecrasher.save.broken')).toBe('{"game":"Gatecr');
  });

  it('never writes over one from a newer version, unless the player loads a copy', () => {
    const newer = '{"game":"Gatecrasher","version":99,"coins":7}';
    kept.set('gatecrasher.save', newer);
    const progress = open();
    progress.keep();
    expect(kept.get('gatecrasher.save')).toBe(newer);
    progress.replace(full);
    expect(open().save).toEqual(full);
  });
});
