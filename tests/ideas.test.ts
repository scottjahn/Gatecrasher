/** What the later worlds bring: spotlights, wind, and guests who would rather come along. */
import { describe, expect, it } from 'vitest';
import { GUEST_KNOWS, LIGHT_HALF_WIDTH, LIGHT_RATE, type WeaponName } from '../src/sim/rules.ts';
import { newWorld, type RunEvent } from '../src/sim/world.ts';
import { after, guardsOf, horde, lane, quiet, run } from './lane.ts';

const count = (events: RunEvent[], type: RunEvent['type']) => events.filter((event) => event.type === type).length;

describe('a spotlight', () => {
  const light = { at: 0, long: 60, x: 2, reach: 0, seconds: 4 };
  const thrown = (off: number) => {
    const world = newWorld(lane({ lights: [light] }), 1);
    run(world, world.lights[0].x + off, after(1));
    const before = world.throwing.next;
    run(world, world.lights[0].x + off, after(6));
    return world.throwing.next - before;
  };

  it('makes a crew in it throw faster, and does nothing for one beside it', () => {
    expect(thrown(0) / thrown(-LIGHT_HALF_WIDTH - 0.2)).toBeCloseTo(LIGHT_RATE, 1);
  });

  it('wanders from side to side, says once when the crew steps in, and goes out at its end', () => {
    const world = newWorld(lane({ lights: [{ ...light, x: 0, reach: 3 }] }), 1);
    const seen: number[] = [];
    run(world, (w) => {
      seen.push(w.lights[0].x);
      return w.lights[0].x;
    }, (w) => w.walked > 59);
    expect(Math.min(...seen)).toBeLessThan(-2.9);
    expect(Math.max(...seen)).toBeGreaterThan(2.9);
    expect(world.crew.lit).toBe(true);
    const events = run(world, (w) => w.lights[0].x, (w) => w.walked > 62);
    expect(count(events, 'lit')).toBe(0);
    expect(world.crew.lit).toBe(false);
  });
});

describe('the wind', () => {
  /** How far a shot has been blown off after half a second, at the wind's strongest. */
  const drift = (weapon: WeaponName) => {
    const world = newWorld(lane({ weapon, crew: 1, wind: { reach: 4, seconds: 1e6 } }), 1);
    world.wind.phase = 0.25;
    run(world, 0, (w) => w.flying > 0);
    const [shot] = world.shots;
    const { x, aside } = shot;
    run(world, 0, after(0.5));
    return shot.x - x - aside * 30;
  };

  it('carries confetti to the side, cakes half as far, and light not at all', () => {
    expect(drift('confetti')).toBeCloseTo(2, 1);
    expect(drift('cake')).toBeCloseTo(1, 1);
    expect(drift('laser')).toBe(0);
  });

  it('turns around, and is not there on a level that has none', () => {
    const world = newWorld(lane({ wind: { reach: 4, seconds: 8 } }), 1);
    const seen: number[] = [];
    run(world, (w) => (seen.push(w.wind.now), 0), after(8));
    expect(Math.min(...seen)).toBeCloseTo(-4, 1);
    expect(Math.max(...seen)).toBeCloseTo(4, 1);
    const calm = newWorld(lane(), 1);
    run(calm, 0, after(3));
    expect(calm.wind.now).toBe(0);
  });
});

describe('guests', () => {
  const party = () => newWorld(lane({ crew: 6, hordes: [horde({ at: 40, kind: 'guest', guards: 5, health: 2, x: 2.4, width: 2 })] }), 1);

  it('join a crew that has not thrown anything at them, from wherever they are on the lane', () => {
    const world = quiet(party());
    const events = run(world, -Math.sign(guardsOf(world)[0].x) * 2, (w) => w.walked > 45);
    expect(count(events, 'joined')).toBe(5);
    expect(world.crew.count).toBe(11);
    expect(world.knockedOut).toBe(0);
  });

  it('leave when they are hit too often, which is nothing to be proud of', () => {
    const world = party();
    const events = run(world, guardsOf(world)[0].x, (w) => w.walked > 45);
    expect(count(events, 'offended')).toBeGreaterThan(0);
    expect(count(events, 'guardOut')).toBe(0);
    expect(world.knockedOut).toBe(0);
    expect(world.crew.count).toBeLessThan(11);
  });

  it.each(['confetti', 'cake', 'laser'] as const)('mind nothing any more once they have seen who is coming, not even %s', (weapon) => {
    const world = newWorld(lane({ crew: 6, weapon, hordes: [horde({ at: GUEST_KNOWS - 1, kind: 'guest', guards: 3, health: 1, width: 2 })] }), 1);
    const events = run(world, 0, (w) => w.walked > 12);
    expect(count(events, 'offended')).toBe(0);
    expect(world.crew.count).toBe(9);
  });
});
