import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Steer } from '../src/input/steering.ts';
import { partFrom } from '../src/platform/settings.ts';

/** Catches what `Steer` listens to, so that a test can be the finger. */
function hands() {
  const listeners = new Map<string, (event: object) => void>();
  const surface = { addEventListener: (type: string, listener: (event: object) => void) => listeners.set(type, listener), setPointerCapture: () => {} };
  const steer = new Steer(surface as unknown as HTMLElement, () => 100, () => {});
  const drag = (from: number, to: number) => {
    listeners.get('pointerdown')!({ pointerId: 1, button: 0, clientX: from });
    listeners.get('pointermove')!({ pointerId: 1, clientX: to });
    listeners.get('pointerup')!({ pointerId: 1 });
  };
  return { steer, drag };
}

describe('a drag', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { addEventListener: () => {} });
  });

  it('moves the crew a little further than the finger', () => {
    const { steer, drag } = hands();
    drag(200, 300);
    expect(steer.next(0, 3)).toBeCloseTo(1.3);
  });

  it('goes further or less far, as the player likes, and just as before in the middle', () => {
    const reach = (part: number) => {
      const { steer, drag } = hands();
      steer.sensitivity = part;
      drag(200, 300);
      return steer.next(0, 9);
    };
    expect(reach(0.5)).toBeCloseTo(1.3);
    expect(reach(0)).toBeCloseTo(1.3 / 1.8);
    expect(reach(1)).toBeCloseTo(1.3 * 1.8);
  });
});

describe('a slider', () => {
  it('remembers what was only on or off in older versions', () => {
    expect(partFrom('off', 1)).toBe(0);
    expect(partFrom('on', 0.5)).toBe(1);
  });

  it.each([[null, 0.5], ['0.3', 0.3], ['0', 0], ['7', 0.5], ['loud', 0.5]] as const)('reads %s as %s', (saved, part) => {
    expect(partFrom(saved, 0.5)).toBe(part);
  });
});
