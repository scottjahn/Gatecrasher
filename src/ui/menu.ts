/** The button in the corner, and the panel behind it: go on, start again, and what to switch on and off. */
import type { Choice, Settings } from '../platform/settings.ts';
import { Vibration } from '../platform/vibration.ts';
import { make, makeButton } from './make.ts';

const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="4.4" stroke-linecap="round"/></svg>';

export class Menu {
  private readonly button: HTMLButtonElement;
  private readonly panel: HTMLElement;
  private readonly title: HTMLElement;
  private readonly onward: HTMLButtonElement;
  private readonly again: HTMLButtonElement;
  private readonly opened: () => boolean;
  private readonly closed: () => void;

  /**
   * `opened` stops the run, and says whether there is one to go on with. `closed` is called when the player is done, and
   * `restart` starts the level again.
   */
  constructor(parent: HTMLElement, settings: Settings, opened: () => boolean, closed: () => void, restart: () => void) {
    this.opened = opened;
    this.closed = closed;
    this.button = makeButton(parent, 'menu-button', '', () => this.toggle());
    this.button.innerHTML = PAUSE;
    this.button.setAttribute('aria-label', 'Pause and settings');
    this.panel = make('section', 'panel menu', parent);
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-label', 'Menu');
    this.panel.hidden = true;
    this.title = make('h1', '', this.panel);
    const switches = make('div', 'switches', this.panel);
    const choices: [Choice, string][] = [['music', 'Music'], ['sounds', 'Sounds']];
    if (Vibration.here) choices.push(['vibration', 'Vibration']);
    for (const [choice, label] of choices) this.addSwitch(switches, 'switch', label, choice, settings);
    this.onward = makeButton(this.panel, 'big', 'Go on', () => this.close());
    this.again = makeButton(this.panel, 'big quiet', 'Start again', () => {
      this.panel.hidden = true;
      restart();
    });
    this.addSwitch(this.panel, 'build', `Version ${__BUILD__}`, 'numbers', settings).title = 'Shows numbers for testing';

    window.addEventListener('keydown', (event) => {
      if (event.repeat || (event.code !== 'Escape' && event.code !== 'KeyP')) return;
      if (this.button.checkVisibility()) this.toggle();
    });
  }

  private addSwitch(parent: HTMLElement, className: string, label: string, choice: Choice, settings: Settings): HTMLButtonElement {
    const button = makeButton(parent, className, label, () => {
      const on = !settings.is(choice);
      settings.turn(choice, on);
      button.setAttribute('aria-pressed', String(on));
    });
    button.setAttribute('aria-pressed', String(settings.is(choice)));
    return button;
  }

  get open(): boolean {
    return !this.panel.hidden;
  }

  private toggle(): void {
    if (this.open) {
      this.close();
      return;
    }
    const running = this.opened();
    this.title.textContent = running ? 'Paused' : 'Settings';
    this.onward.textContent = running ? 'Go on' : 'Done';
    this.again.hidden = !running;
    this.panel.hidden = false;
    this.onward.focus({ preventScroll: true });
  }

  close(): void {
    if (!this.open) return;
    this.panel.hidden = true;
    this.closed();
  }
}
