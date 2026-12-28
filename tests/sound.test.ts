import { describe, expect, it } from 'vitest';
import { BEATS_PER_MINUTE, LAYERS, LOOP, LOOP_SAMPLES } from '../src/audio/music.ts';
import { ladder, onTheWay, type Player, RunSound } from '../src/audio/runSound.ts';
import { SOUNDS, type SoundName } from '../src/audio/sounds.ts';
import type { Mix } from '../src/audio/speaker.ts';
import { hertz, RATE, silence, tone } from '../src/audio/synth.ts';
import { newWorld } from '../src/sim/world.ts';
import { greedy } from '../tools/bots.ts';
import { readLevels } from '../tools/levels.ts';
import { horde, lane, run } from './lane.ts';

const loudness = (samples: Float32Array) => Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length);
const peak = (samples: Float32Array) => samples.reduce((most, s) => Math.max(most, Math.abs(s)), 0);

/** How much of one pitch there is in a sound. */
function amount(samples: Float32Array, pitch: number): number {
  let [a, b] = [0, 0];
  samples.forEach((s, i) => {
    a += s * Math.cos((2 * Math.PI * pitch * i) / RATE);
    b += s * Math.sin((2 * Math.PI * pitch * i) / RATE);
  });
  return Math.hypot(a, b) / samples.length;
}

describe.each(Object.entries(SOUNDS))('the sound %s', (_, cook) => {
  const samples = cook();

  it('can be heard, does not distort, and ends in silence', () => {
    expect(samples.every(Number.isFinite)).toBe(true);
    expect(peak(samples)).toBeLessThanOrEqual(0.9);
    expect(loudness(samples)).toBeGreaterThan(0.04);
    expect(Math.abs(samples.at(-1)!)).toBeLessThan(0.01);
    expect(samples.length / RATE).toBeLessThan(2.5);
  });

  it('is the same every time', () => {
    expect(cook().every((s, i) => s === samples[i])).toBe(true);
  });
});

it('sounds that come many times a second are shorter and quieter than those that matter', () => {
  const often: SoundName[] = ['confetti', 'popper', 'cake', 'laser', 'hit', 'raise'];
  const rare: SoundName[] = ['good', 'bad', 'weapon', 'blow', 'won', 'lost'];
  expect(Math.max(...often.map((name) => SOUNDS[name]().length))).toBeLessThan(0.21 * RATE);
  expect(Math.max(...often.map((name) => peak(SOUNDS[name]())))).toBeLessThan(Math.min(...rare.map((name) => peak(SOUNDS[name]()))));
});

describe('the synthesiser', () => {
  it('is in tune', () => {
    expect(hertz(69)).toBe(440);
    expect(hertz(81)).toBeCloseTo(880);
    for (const wave of ['sine', 'triangle', 'saw', 'square'] as const) {
      const out = silence(0.5);
      tone(out, 0, { wave, pitch: 440, seconds: 0.5, volume: 1 });
      expect(amount(out, 440)).toBeGreaterThan(20 * amount(out, 470));
    }
  });

  it('goes on at the beginning when it runs past the end, so that music can repeat', () => {
    const out = silence(0.2);
    tone(out, 0.15, { wave: 'sine', pitch: 440, seconds: 0.1, volume: 1 });
    expect(loudness(out.subarray(0, 0.04 * RATE))).toBeGreaterThan(0.3);
    expect(peak(out.subarray(0.06 * RATE, 0.14 * RATE))).toBe(0);
  });
});

describe('the music', () => {
  const layers = Object.entries(LAYERS).map(([name, cook]) => ({ name, samples: cook() }));

  it.each(layers)('$name is exactly eight bars long and joins up with itself', ({ samples }) => {
    expect(LOOP).toBe((8 * 4 * 60) / BEATS_PER_MINUTE);
    expect(samples).toHaveLength(LOOP_SAMPLES);
    expect(peak(samples)).toBeLessThanOrEqual(0.9);
    expect(loudness(samples)).toBeGreaterThan(0.05);
    expect(Math.abs(samples[0] - samples.at(-1)!)).toBeLessThan(0.1);
  });

  it('gets fuller and clearer all the way to the door', () => {
    const way = Array.from({ length: 21 }, (_, i) => onTheWay(i / 20));
    way.slice(1).forEach((mix, i) => {
      for (const part of ['drums', 'bass', 'chords', 'lead', 'clear'] as const) expect(mix[part]).toBeGreaterThanOrEqual(way[i][part]);
    });
    expect(way[0]).toMatchObject({ chords: 0, lead: 0 });
    expect(way[20].clear).toBeGreaterThan(5 * way[0].clear);
  });
});

describe('a run', () => {
  function listen() {
    const played: { name: SoundName; pitch: number }[] = [];
    const mixes: Mix[] = [];
    const player: Player = { play: (name, _volume, pitch = 1) => played.push({ name, pitch }), mix: (mix) => mixes.push(mix) };
    return { played, mixes, sound: new RunSound(player), names: () => new Set(played.map(({ name }) => name)) };
  }

  it.each(['confetti', 'popper', 'cake', 'laser'] as const)('is heard throwing %s', (weapon) => {
    const { sound, names } = listen();
    const world = newWorld(lane({ weapon }), 1);
    run(world, 0, (w) => {
      sound.take(w);
      return w.tick > 60;
    });
    expect([...names()]).toEqual([weapon]);
  });

  it('makes every other sound somewhere in the levels', () => {
    const { sound, names } = listen();
    for (const [i, level] of readLevels().entries()) {
      for (const seed of [i]) {
        sound.reset();
        const world = newWorld(level, seed);
        const player = greedy();
        run(world, (w) => {
          sound.take(w);
          // Is careless now and then, or the sounds of losing would never be heard.
          return w.tick % 900 > 700 ? Math.sin(w.tick / 40) * 4 : player(w);
        }, () => false);
        sound.take(world);
      }
    }
    // Buttons make the first of these, and the others have tests of their own.
    const all = Object.keys(SOUNDS).filter((name) => !['tap', 'shut', 'confetti', 'popper', 'cake', 'laser'].includes(name));
    expect(all.filter((name) => !names().has(name as SoundName))).toEqual([]);
  });

  it('says so when a gate is still locked', () => {
    const { sound, names } = listen();
    const gate = { kind: 'add', value: 5, lock: 5000 } as const;
    const world = newWorld(lane({ rows: [{ at: 6, gates: [gate, gate] }] }), 1);
    run(world, 1, (w) => {
      sound.take(w);
      return w.nextGate > 0;
    });
    expect(names()).toContain('shut');
  });

  it('climbs in key while a gate is shot up, and starts again after ten', () => {
    expect(ladder(0)).toBe(1);
    expect(ladder(5)).toBeCloseTo(2);
    for (let value = 1; value < 10; value++) expect(ladder(value)).toBeGreaterThan(ladder(value - 1));
    expect(ladder(-10)).toBe(ladder(20));
  });

  it('changes the music only when there is a reason to', () => {
    const { sound, mixes } = listen();
    const world = newWorld(lane({ hordes: [horde()], boss: { kind: 'dad', at: 90, health: 50 } }), 1);
    sound.draw(world, false);
    run(world, (w) => {
      sound.draw(w, true);
      return w.boss.x;
    }, () => false);
    sound.draw(world, false);
    sound.draw(world, false);
    expect(world.phase).toBe('won');
    // Outside, the way there, the boss, and in.
    expect(mixes[0].clear).toBeLessThan(500);
    expect(mixes.at(-2)).toMatchObject({ boss: 0.9, lead: 0 });
    expect(mixes.at(-1)).toMatchObject({ boss: 0, lead: 1 });
    expect(mixes.length).toBeLessThan(46);
  });
});
