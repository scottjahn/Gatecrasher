/**
 * Writes down what goes wrong, so that it can be mended. It stays on the device: the player can copy a report in the
 * settings and send it to somebody, and nothing is ever sent by the game itself.
 */
import { load, save } from './saved.ts';

export interface Trouble {
  /** When it happened last, and in which build. */
  at: string;
  build: string;
  what: string;
  /** Where in the code, if that is known. */
  where: string;
  times: number;
}

const NAME = 'troubles';
/** The name of the run that is under way, so that a game that was cut short can tell when it is opened again. */
const UNDERWAY = 'underway';
const MOST = 12;
const MOST_LETTERS = 600;

/** Adds to the list, with the newest at the end. The same trouble again only counts up. */
export function noted(list: Trouble[], next: Omit<Trouble, 'times'>): Trouble[] {
  const same = list.find(({ what, where, build }) => what === next.what && where === next.where && build === next.build);
  return [...list.filter((other) => other !== same), { ...next, times: (same?.times ?? 0) + 1 }].slice(-MOST);
}

export const lines = (list: Trouble[]): string[] =>
  list.flatMap(({ at, build, what, where, times }) => [`${at} (${build})${times > 1 ? ` ${times} times` : ''}`, `  ${what}`, ...(where ? where.split('\n').map((line) => `  ${line}`) : [])]);

/** What was kept, or nothing if somebody has changed it. */
export function fromKept(text: string | null): Trouble[] {
  try {
    const list: unknown = JSON.parse(text ?? '[]');
    if (!Array.isArray(list)) return [];
    return list.filter((one): one is Trouble => ['at', 'build', 'what', 'where'].every((key) => typeof one?.[key] === 'string') && typeof one.times === 'number').slice(-MOST);
  } catch {
    return [];
  }
}

const cut = (text: string) => (text.length > MOST_LETTERS ? `${text.slice(0, MOST_LETTERS)}…` : text);

export class Troubles {
  private list = fromKept(load(NAME));

  /** From here on it hears of everything that goes wrong. */
  listen(): void {
    window.addEventListener('error', ({ message, error }) => this.note(error ?? message));
    window.addEventListener('unhandledrejection', ({ reason }) => this.note(reason));
    // three.js says it here when a device cannot draw something.
    const say = console.error;
    console.error = (...things: unknown[]) => {
      say(...things);
      this.note(things.find((thing) => thing instanceof Error) ?? things.join(' '));
    };
    const cutShort = load(UNDERWAY);
    if (cutShort) this.note(`The game was cut short during a run: ${cutShort}`);
    save(UNDERWAY, '');
  }

  note(problem: unknown): void {
    const error = problem instanceof Error ? problem : null;
    const what = cut(String(problem));
    // Some browsers begin the list of places with the message.
    const where = cut((error?.stack ?? '').replace(String(error), '').trim());
    this.list = noted(this.list, { at: new Date().toISOString(), build: __BUILD__, what, where });
    const { times } = this.list[this.list.length - 1];
    // Trouble in every frame would otherwise be written down sixty times a second.
    if (times < 10 || times % 100 === 0) save(NAME, JSON.stringify(this.list));
  }

  /** Say this when a run begins or goes on, and with nothing when it stops for any reason. */
  underway(run: string): void {
    save(UNDERWAY, run);
  }

  /** `facts` is what the game knows about itself. */
  report(facts: string[] = []): string {
    return [
      `Gatecrasher problem report, build ${__BUILD__}`,
      new Date().toISOString(),
      navigator.userAgent,
      ...facts,
      '',
      ...(this.list.length ? lines(this.list) : ['Nothing has gone wrong that the game knows of.']),
    ].join('\n');
  }
}

/** One for the whole game, there before anything else. */
export const troubles = new Troubles();
