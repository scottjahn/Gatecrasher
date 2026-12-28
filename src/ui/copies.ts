/** In the settings: a copy of the save in a file, and back again. */
import { handOver, pickText } from '../platform/copies.ts';
import { fromText, starsIn, toText, type Save } from '../progress/save.ts';
import { make, makeButton } from './make.ts';

const PROBLEMS = { broken: 'That is not a Gatecrasher save, or it is damaged.', newer: 'That copy is from a newer version. Update the game first.' };
const sum = (save: Save) => `${starsIn(save)} stars and ${save.coins} coins`;

export class Copies {
  readonly part: HTMLElement;
  private readonly words: HTMLElement;
  private readonly use: HTMLButtonElement;
  private found: Save | null = null;

  constructor(parent: HTMLElement, now: () => Save, take: (save: Save) => void) {
    this.part = make('div', 'copies', parent);
    makeButton(this.part, 'small', 'Keep a copy', () => {
      const name = `gatecrasher-${sum(now()).replace(/\W+/g, '-')}.json`;
      handOver(toText(now()), name);
      this.say(`Saved as ${name}`);
    });
    makeButton(this.part, 'small', 'Load a copy', async () => {
      const text = await pickText();
      if (text === null) return;
      const read = fromText(text);
      if ('problem' in read) this.say(PROBLEMS[read.problem]);
      else this.say(`That copy has ${sum(read.save)}. It takes the place of the ${sum(now())} here.`, read.save);
    });
    this.words = make('p', '', this.part);
    this.words.setAttribute('role', 'status');
    this.use = makeButton(this.part, 'small', 'Use the copy', () => {
      if (this.found) take(this.found);
      this.say('Loaded.');
    });
    this.say('');
  }

  /** `found` is a save that can be used now. */
  say(words: string, found: Save | null = null): void {
    this.words.textContent = words;
    this.words.hidden = !words;
    this.found = found;
    this.use.hidden = !found;
  }
}
