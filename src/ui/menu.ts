/** The button in the corner, and the panel behind it: go on, start again, and the settings. */
import { handOver } from '../platform/copies.ts';
import type { Install } from '../platform/install.ts';
import type { Settings, Slider, Switch } from '../platform/settings.ts';
import { Vibration } from '../platform/vibration.ts';
import type { Save } from '../progress/save.ts';
import { INSTALL, MENU, REPORT } from '../words.ts';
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
  install: Install;
  /** What to send to whoever can mend the game. */
  report: () => string;
}

const ISSUES = 'https://github.com/scottjahn/Gatecrasher/issues';

export class Menu {
  private readonly button: HTMLButtonElement;
  private readonly panel: HTMLElement;
  private readonly title: HTMLElement;
  private readonly onward: HTMLButtonElement;
  private readonly ways: HTMLElement;
  private readonly again: HTMLButtonElement;
  private readonly map: HTMLButtonElement;
  private readonly copies: Copies;
  private readonly install: HTMLButtonElement;
  private readonly credits: HTMLElement;
  private readonly doors: Doors;
  private atHome = false;

  constructor(parent: HTMLElement, settings: Settings, doors: Doors) {
    this.doors = doors;
    this.button = makeButton(parent, 'menu-button', '', () => this.toggle());
    this.button.innerHTML = ICONS.pause;
    this.button.setAttribute('aria-label', MENU.button);
    this.panel = make('section', 'panel menu', parent);
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-label', MENU.name);
    this.panel.hidden = true;
    this.title = make('h1', '', this.panel);
    const switches = make('div', 'switches', this.panel);
    for (const name of ['music', 'sounds', 'drag'] as const) this.addSlider(switches, name, settings);
    for (const name of ['vibration', 'calm'] as const) if (name !== 'vibration' || Vibration.here) this.addSwitch(switches, 'switch', MENU[name], name, settings);
    this.onward = makeButton(this.panel, 'big', MENU.goOn, () => this.close());
    this.ways = make('div', 'others', this.panel);
    this.again = makeButton(this.ways, 'small', MENU.again, () => {
      this.panel.hidden = true;
      doors.restart();
    });
    this.map = makeButton(this.ways, 'small', MENU.leave, () => {
      this.panel.hidden = true;
      doors.map();
    });
    this.copies = new Copies(this.panel, doors.save, doors.take);
    this.install = this.copies.add(INSTALL.button, () => {
      if (doors.install.way === 'steps') this.copies.say(INSTALL.steps);
      else doors.install.ask();
      this.install.hidden = !doors.install.way;
    });
    this.copies.add(REPORT.copy, () => void this.copyReport());
    this.credits = make('p', 'credits', this.panel);
    make('span', '', this.credits).textContent = MENU.madeBy;
    this.addLink(MENU.licences, 'licences.txt');
    this.addLink(MENU.issues, ISSUES);
    this.addSwitch(this.panel, 'build', MENU.version(__BUILD__), 'numbers', settings).title = MENU.versionTitle;

    window.addEventListener('keydown', (event) => {
      if (event.repeat || (event.code !== 'Escape' && event.code !== 'KeyP')) return;
      if (this.button.checkVisibility()) this.toggle();
    });
  }

  private addLink(label: string, to: string): void {
    const link = make('a', '', this.credits);
    link.textContent = label;
    link.href = to;
    link.target = '_blank';
    link.rel = 'noopener';
  }

  private async copyReport(): Promise<void> {
    const report = this.doors.report();
    try {
      await navigator.clipboard.writeText(report);
      this.copies.say(REPORT.copied);
    } catch {
      // Where copying is not allowed, a file does as well.
      const name = 'gatecrasher-report.txt';
      handOver(report, name, 'text/plain');
      this.copies.say(REPORT.kept(name));
    }
  }

  private addSwitch(parent: HTMLElement, className: string, label: string, choice: Switch, settings: Settings): HTMLButtonElement {
    const button = makeButton(parent, className, label, () => {
      const on = !settings.is(choice);
      settings.turn(choice, on);
      button.setAttribute('aria-pressed', String(on));
    });
    button.setAttribute('aria-pressed', String(settings.is(choice)));
    // The style sheet shows one of them, and has no words of its own.
    button.dataset.on = MENU.on;
    button.dataset.off = MENU.off;
    return button;
  }

  private addSlider(parent: HTMLElement, name: Slider, settings: Settings): void {
    const row = make('label', 'slider', parent);
    make('span', '', row).textContent = MENU[name];
    const input = make('input', '', row);
    input.type = 'range';
    input.max = '1';
    input.step = '0.1';
    input.value = String(settings.part(name));
    const show = () => {
      input.style.setProperty('--part', input.value);
      input.setAttribute('aria-valuetext', MENU.percent(Number(input.value)));
    };
    input.addEventListener('input', () => {
      settings.slide(name, Number(input.value));
      show();
    });
    show();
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
    if (this.open) this.close();
    else this.show();
  }

  show(): void {
    const running = this.doors.opened();
    this.title.textContent = running ? MENU.paused : MENU.settings;
    this.onward.textContent = running ? MENU.goOn : MENU.done;
    this.again.hidden = !running;
    this.map.hidden = this.atHome;
    this.ways.hidden = this.again.hidden && this.map.hidden;
    this.copies.part.hidden = this.credits.hidden = running;
    this.install.hidden = !this.doors.install.way;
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
