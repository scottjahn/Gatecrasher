/** In the settings: a copy of the save in a file, and back again. */
import { handOver, pickText } from '../platform/copies.ts';
import { fromText, starsIn, toText, type Save } from '../progress/save.ts';
import { COPIES } from '../words.ts';
import { make, makeButton } from './make.ts';

const sum = (save: Save) => COPIES.sum(starsIn(save), save.coins);

export class Copies {
  readonly part: HTMLElement;
  private readonly words: HTMLElement;
  private readonly use: HTMLButtonElement;
  private found: Save | null = null;

  constructor(parent: HTMLElement, now: () => Save, take: (save: Save) => void) {
    this.part = make('div', 'copies', parent);
    makeButton(this.part, 'small', COPIES.keep, () => {
      const name = `gatecrasher-${sum(now()).replace(/\W+/g, '-')}.json`;
      handOver(toText(now()), name);
      this.say(COPIES.kept(name));
    });
    makeButton(this.part, 'small', COPIES.load, async () => {
      const text = await pickText();
      if (text === null) return;
      const read = fromText(text);
      if ('problem' in read) this.say(COPIES[read.problem]);
      else this.say(COPIES.found(sum(read.save), sum(now())), read.save);
    });
    this.words = make('p', '', this.part);
    this.words.setAttribute('role', 'status');
    this.use = makeButton(this.part, 'small', COPIES.use, () => {
      if (this.found) take(this.found);
      this.say(COPIES.loaded);
    });
    this.say('');
  }

  /** One more button beside them, which can answer in the same line. */
  add(label: string, press: () => void): HTMLButtonElement {
    const button = makeButton(this.part, 'small', label, press);
    this.words.before(button);
    return button;
  }

  /** `found` is a save that can be used now. */
  say(words: string, found: Save | null = null): void {
    this.words.textContent = words;
    this.words.hidden = !words;
    this.found = found;
    this.use.hidden = !found;
  }
}
