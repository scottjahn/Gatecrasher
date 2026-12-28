/** The list of what has gone wrong, which the player can copy, and the moments at which the game offers itself. */
import { describe, expect, it } from 'vitest';
import { onApple } from '../src/platform/install.ts';
import { fromKept, lines, noted, type Trouble } from '../src/platform/troubles.ts';
import { settle } from '../src/progress/rewards.ts';
import { newSave } from '../src/progress/save.ts';
import { OFFERS_AFTER, timeToOffer } from '../src/progress/way.ts';

const trouble = (what: string, at = '2026-12-28T12:00:00.000Z') => ({ at, build: '0.7.0', what, where: 'at step (world.js:1:2)' });

describe('the list of troubles', () => {
  it('counts the same trouble instead of writing it down again', () => {
    let list: Trouble[] = [];
    for (let i = 0; i < 500; i++) list = noted(list, trouble('Error: every frame'));
    list = noted(list, trouble('Error: once'));
    list = noted(list, trouble('Error: every frame', '2026-12-28T13:00:00.000Z'));
    expect(list.map(({ what, times }) => [what, times])).toEqual([['Error: once', 1], ['Error: every frame', 501]]);
    expect(lines(list).join('\n')).toContain('2026-12-28T13:00:00.000Z (0.7.0) 501 times\n  Error: every frame\n  at step (world.js:1:2)');
  });

  it('keeps the newest when there are many', () => {
    let list: Trouble[] = [];
    for (let i = 0; i < 40; i++) list = noted(list, trouble(`Error: ${i}`));
    expect(list).toHaveLength(12);
    expect(list.at(-1)!.what).toBe('Error: 39');
  });

  it('reads what it has kept, and is not upset by anything else', () => {
    const list = noted([], trouble('Error: once'));
    expect(fromKept(JSON.stringify(list))).toEqual(list);
    for (const text of [null, '', 'oops', '{}', '[1, null, {"what": 3}]']) expect(fromKept(text)).toEqual([]);
  });
});

describe('the offer to install', () => {
  const ids = Array.from({ length: 40 }, (_, i) => `level-${i}`);

  it('comes three times in all: just after the third, tenth and twentieth level won for the first time', () => {
    const save = newSave();
    const offered: number[] = [];
    ids.forEach((id, i) => {
      const run = (won: boolean) => timeToOffer(save, ids, settle(save, { kind: 'level', id, number: i + 1 }, { won, crew: 50, walked: 100, way: 1, beaten: 1 }, [40, 60]));
      expect(run(false)).toBe(false);
      if (run(true)) offered.push(i + 1);
      // Winning it again, even with more stars, is not news.
      expect(run(true)).toBe(false);
    });
    expect(offered).toEqual(OFFERS_AFTER);
  });

  it('tells iPhones and iPads how, but not pages inside other apps, which cannot do it', () => {
    const iPhone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15';
    expect(onApple(`${iPhone} Version/26.1 Mobile/15E148 Safari/604.1`, 5)).toBe(true);
    expect(onApple(`${iPhone} Mobile/15E148`, 5)).toBe(false);
    expect(onApple(mac, 5)).toBe(true);
    expect(onApple(mac, 0)).toBe(false);
    expect(onApple('Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36', 5)).toBe(false);
  });
});
