/** The words and numbers over a run: crew size, how far it is, the boss's health, and how it ended. */
import { BOSS_STOP } from '../sim/rules.ts';
import type { World } from '../sim/world.ts';

const BOSS_NAME = 'Angry Dad';

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  parent.append(element);
  return element;
}

/** How the run ended, in a line. Losing says how near it was, because that is what makes people try again. */
export function verdict({ phase, crew, walked, boss }: World): string {
  if (phase === 'won') return crew.count === 1 ? `One of you got past ${BOSS_NAME}.` : `${crew.count} of you got past ${BOSS_NAME}.`;
  if (boss.awake > 0) return `${BOSS_NAME} had ${Math.max(1, Math.round((100 * boss.health) / boss.full))}% left in him.`;
  return `You got ${Math.floor((100 * walked) / (boss.at - BOSS_STOP))}% of the way to the door.`;
}

export class Hud {
  private readonly progress: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly name: HTMLElement;
  private readonly crew: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly result: HTMLElement;
  private readonly title: HTMLElement;
  private readonly line: HTMLElement;
  private readonly again: HTMLButtonElement;
  private readonly parent: HTMLElement;
  private shownCrew = -1;

  constructor(parent: HTMLElement, again: () => void) {
    this.parent = parent;
    this.progress = make('div', 'progress', parent);
    this.name = make('span', 'progress-name', this.progress);
    this.fill = make('div', 'progress-fill', make('div', 'progress-track', this.progress));
    this.crew = make('div', 'crew', parent);
    this.hint = make('p', 'hint', parent);
    this.result = make('section', 'result', parent);
    this.result.setAttribute('role', 'dialog');
    this.result.setAttribute('aria-label', 'How it went');
    this.title = make('h1', '', this.result);
    this.line = make('p', '', this.result);
    this.again = make('button', '', this.result);
    this.again.type = 'button';
    this.again.textContent = 'Go again';
    this.again.addEventListener('click', again);
    this.result.hidden = true;
  }

  /** Text to show while the run waits for the player, or `null` when it is under way. */
  wait(hint: string | null): void {
    this.hint.hidden = hint === null;
    this.hint.textContent = hint;
  }

  start(): void {
    this.result.hidden = true;
    this.crew.hidden = false;
  }

  finish(world: World): void {
    this.crew.hidden = world.phase === 'lost';
    this.title.textContent = world.phase === 'won' ? 'You’re in!' : 'Thrown out!';
    this.line.textContent = verdict(world);
    this.result.hidden = false;
    // Enter or the space bar then starts the next run.
    this.again.focus({ preventScroll: true });
  }

  /** Takes in what happened in the last step. */
  take({ events, happened }: World): void {
    for (let i = 0; i < happened; i++) {
      const { type, before, after } = events[i];
      if (type === 'gate' || (type === 'slam' && after < before)) this.change(after - before);
    }
  }

  /** `place` is where the crew's number goes, in pixels. */
  draw(world: World, place: { x: number; y: number }): void {
    const { crew, boss, phase, walked } = world;
    if (crew.count !== this.shownCrew) {
      this.shownCrew = crew.count;
      this.crew.textContent = String(crew.count);
    }
    this.crew.style.transform = `translate(${place.x.toFixed(1)}px, ${place.y.toFixed(1)}px) translate(-50%, -100%)`;
    const fighting = boss.awake > 0 || phase === 'boss';
    this.progress.classList.toggle('boss', fighting);
    this.name.textContent = fighting ? BOSS_NAME : 'To the door';
    this.fill.style.transform = `scaleX(${fighting ? boss.health / boss.full : Math.min(1, walked / (boss.at - BOSS_STOP))})`;
  }

  /** A number that rises from the crew when it grows or shrinks all at once. */
  private change(by: number): void {
    const mark = make('div', by < 0 ? 'change bad' : 'change', this.parent);
    mark.textContent = by < 0 ? `−${-by}` : `+${by}`;
    const start = this.crew.style.transform;
    const moves = [
      { transform: `${start} translateY(-20px) scale(0.6)`, opacity: 0 },
      { transform: `${start} translateY(-46px) scale(1.25)`, opacity: 1, offset: 0.2 },
      { transform: `${start} translateY(-110px) scale(1)`, opacity: 0 },
    ];
    mark.animate(moves, { duration: 900, easing: 'ease-out' }).finished.finally(() => mark.remove());
  }
}
