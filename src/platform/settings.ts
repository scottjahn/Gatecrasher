/** What the player has switched on and off, kept in the browser. */
import { load, save } from './saved.ts';

const AT_FIRST = { music: true, sounds: true, vibration: true, numbers: false };
export type Choice = keyof typeof AT_FIRST;

export class Settings {
  private readonly changed: (choice: Choice, on: boolean) => void;

  /** `changed` is called for every choice at the start, and again whenever one is made. */
  constructor(changed: (choice: Choice, on: boolean) => void) {
    this.changed = changed;
  }

  /** Tells everyone what the choices are. */
  apply(): void {
    for (const choice of Object.keys(AT_FIRST) as Choice[]) this.changed(choice, this.is(choice));
  }

  is(choice: Choice): boolean {
    const saved = load(choice);
    return saved === null ? AT_FIRST[choice] : saved === 'on';
  }

  turn(choice: Choice, on: boolean): void {
    save(choice, on ? 'on' : 'off');
    this.changed(choice, on);
  }
}
