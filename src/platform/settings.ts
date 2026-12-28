/** What the player has chosen in the menu, kept in the browser. */
import { load, save } from './saved.ts';

/** What can be on or off, and what it is before anyone has touched it. */
const SWITCHES = {
  vibration: () => true,
  /** Follows the device until the player decides. */
  calm: () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  /** For testing. */
  numbers: () => false,
};
/** What goes from 0 to 1. */
const SLIDERS = { music: 1, sounds: 1, drag: 0.5 };

export type Switch = keyof typeof SWITCHES;
export type Slider = keyof typeof SLIDERS;
/** What to do about each choice. */
export type Changed = { [name in Switch]: (on: boolean) => void } & { [name in Slider]: (part: number) => void };

/** The part that was saved. Music and sounds could only be on or off once, and that still counts. */
export function partFrom(saved: string | null, usual: number): number {
  if (saved === 'on') return 1;
  if (saved === 'off') return 0;
  const part = Number(saved ?? usual);
  return part >= 0 && part <= 1 ? part : usual;
}

export class Settings {
  private readonly changed: Changed;

  /** The functions in `changed` are called with every choice by `apply`, and again whenever one is made. */
  constructor(changed: Changed) {
    this.changed = changed;
  }

  apply(): void {
    for (const name of Object.keys(SWITCHES) as Switch[]) this.changed[name](this.is(name));
    for (const name of Object.keys(SLIDERS) as Slider[]) this.changed[name](this.part(name));
  }

  is(name: Switch): boolean {
    const saved = load(name);
    return saved === null ? SWITCHES[name]() : saved === 'on';
  }

  turn(name: Switch, on: boolean): void {
    save(name, on ? 'on' : 'off');
    this.changed[name](on);
  }

  part(name: Slider): number {
    return partFrom(load(name), SLIDERS[name]);
  }

  slide(name: Slider, part: number): void {
    save(name, String(part));
    this.changed[name](part);
  }
}
