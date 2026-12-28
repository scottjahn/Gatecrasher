/** The button in the corner, and the panel behind it: go on, start again, and what to switch on and off. */
import type { Choice, Settings } from '../platform/settings.ts';
import { Vibration } from '../platform/vibration.ts';
import type { Save } from '../progress/save.ts';
import { Copies } from './copies.ts';
import { ICONS } from './icons.ts';
import { make, makeButton } from './make.ts';

/** What the menu needs from the game. */
export interface Doors {
  /** Stops the run, and says whether there is one to go on with. */
  opened: () => boolean;
  /** Called when the player is done. */
  closed: () => void;
  restart: () => void;
  map: () => void;
  save: () => Save;
  take: (save: Save) => void;
}

export class Menu {
  private readonly button: HTMLButtonElement;
  private readonly panel: HTMLElement;
  private readonly title: HTMLElement;
  private readonly onward: HTMLButtonElement;
  private readonly again: HTMLButtonElement;
  private readonly map: HTMLButtonElement;
  private readonly copies: Copies;
  private readonly doors: Doors;
  private atHome = false;

  constructor(parent: HTMLElement, settings: Settings, doors: Doors) {
    this.doors = doors;
    this.button = makeButton(parent, 'menu-button', '', () => this.toggle());
    this.button.innerHTML = ICONS.pause;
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
      doors.restart();
    });
    this.map = makeButton(this.panel, 'big quiet', 'Leave for the map', () => {
      this.panel.hidden = true;
      doors.map();
    });
    this.copies = new Copies(this.panel, doors.save, doors.take);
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

  /** Whether the button shows a gear, for when there is nothing to pause. */
  set idle(on: boolean) {
    this.atHome = on;
    this.button.innerHTML = on ? ICONS.gear : ICONS.pause;
  }

  get open(): boolean {
    return !this.panel.hidden;
  }

  private toggle(): void {
    if (this.open) {
      this.close();
      return;
    }
    const running = this.doors.opened();
    this.title.textContent = running ? 'Paused' : 'Settings';
    this.onward.textContent = running ? 'Go on' : 'Done';
    this.again.hidden = !running;
    this.map.hidden = this.atHome;
    this.copies.part.hidden = running;
    this.copies.say('');
    this.panel.hidden = false;
    this.onward.focus({ preventScroll: true });
  }

  close(): void {
    if (!this.open) return;
    this.panel.hidden = true;
    this.doors.closed();
  }
}
