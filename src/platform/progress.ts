/** Keeps the player's save in the browser. */
import { fromText, newSave, toText, type Read, type Save } from '../progress/save.ts';
import { load, save as write, whenChanged } from './saved.ts';

const NAME = 'save';
/** Up to 0.4.0 only this was kept: the level the player had come to. */
const OLD_NAME = 'level';

export class Progress {
  save: Save = newSave();
  /** Whether the save was written by a newer version of the game, and has to be left alone. */
  private newer = false;

  /** `changed` is called when the game has been played in another window. */
  constructor(changed: () => void) {
    this.open();
    whenChanged(NAME, () => {
      this.open();
      changed();
    });
  }

  private open(): void {
    const text = load(NAME);
    const read: Read = text === null ? fromText(JSON.stringify({ game: 'Gatecrasher', version: 1, level: Number(load(OLD_NAME)) })) : fromText(text);
    this.newer = 'problem' in read && read.problem === 'newer';
    // Never thrown away: somebody may be able to mend it.
    if ('problem' in read && read.problem === 'broken') write('save.broken', text ?? '');
    this.save = 'save' in read ? read.save : newSave();
  }

  /** Writes down what has changed. */
  keep(): void {
    if (!this.newer) write(NAME, toText(this.save));
  }

  replace(save: Save): void {
    this.save = save;
    this.newer = false;
    this.keep();
  }
}
