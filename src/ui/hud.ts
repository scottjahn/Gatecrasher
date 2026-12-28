/** The words and numbers over a run: crew size, how far it is, the boss's health, and how it ended. */
import { BOSS_NAMES, WEAPON_NAMES, WEAPON_WORDS } from '../names.ts';
import { gateLabel, type Prize } from '../sim/gates.ts';
import type { Level } from '../sim/level.ts';
import { BOSS_STOP } from '../sim/rules.ts';
import type { World } from '../sim/world.ts';

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  parent.append(element);
  return element;
}

/** How the run ended, in a line. Losing says how near it was, because that is what makes people try again. */
export function verdict({ phase, crew, walked, boss }: World): string {
  const name = BOSS_NAMES[boss.kind];
  if (phase === 'won') return crew.count === 1 ? `One of you got past ${name}.` : `${crew.count} of you got past ${name}.`;
  if (boss.awake > 0) return `${name} had ${Math.max(1, Math.round((100 * boss.health) / boss.full))}% left.`;
  return `You got ${Math.floor((100 * walked) / (boss.at - BOSS_STOP))}% of the way to the door.`;
}

/** What a gate or a crate did, in a few words, or `null` if it did nothing. */
export function news(prize: Prize, before: number, after: number): { text: string; good: boolean } | null {
  if (prize.weapon) return { text: `${WEAPON_NAMES[prize.weapon]}!`, good: true };
  if (prize.kind === 'rate') return { text: `${gateLabel(prize)} ${prize.value < 0 ? 'slower' : 'faster'}`, good: prize.value >= 0 };
  if (after === before) return null;
  return { text: after < before ? `−${before - after}` : `+${after - before}`, good: after >= before };
}

export class Hud {
  private readonly parent: HTMLElement;
  private readonly progress: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly name: HTMLElement;
  private readonly weapon: HTMLElement;
  private readonly crew: HTMLElement;
  private readonly flash: HTMLElement;
  private readonly intro: HTMLElement;
  private readonly introTitle: HTMLElement;
  private readonly introTip: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly result: HTMLElement;
  private readonly title: HTMLElement;
  private readonly line: HTMLElement;
  private readonly onward: HTMLButtonElement;
  private readonly again: HTMLButtonElement;
  private shownCrew = -1;
  private shownWeapon = '';

  /** `again` starts the same level, `onward` the next. */
  constructor(parent: HTMLElement, again: () => void, onward: () => void) {
    this.parent = parent;
    this.flash = make('div', 'flash', parent);
    this.progress = make('div', 'progress', parent);
    const line = make('div', 'progress-line', this.progress);
    this.name = make('span', '', line);
    this.weapon = make('span', '', line);
    this.fill = make('div', 'progress-fill', make('div', 'progress-track', this.progress));
    this.crew = make('div', 'crew', parent);
    this.intro = make('section', 'intro', parent);
    this.introTitle = make('h2', '', this.intro);
    this.introTip = make('p', '', this.intro);
    this.hint = make('p', 'hint', parent);
    this.result = make('section', 'result', parent);
    this.result.setAttribute('role', 'dialog');
    this.result.setAttribute('aria-label', 'How it went');
    this.title = make('h1', '', this.result);
    this.line = make('p', '', this.result);
    this.onward = this.button('Next party', onward);
    this.again = this.button('Go again', again);
    this.result.hidden = true;
  }

  private button(label: string, press: () => void): HTMLButtonElement {
    const button = make('button', '', this.result);
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', press);
    return button;
  }

  /** Text to show while the run waits for the player, or `null` when it is under way. */
  wait(hint: string | null): void {
    this.hint.hidden = hint === null;
    this.hint.textContent = hint;
    if (hint === null) this.intro.hidden = true;
  }

  /** Gets ready for a run. `number` is the level's place in the list, counted from 1. */
  start(level: Level, number: number): void {
    this.result.hidden = true;
    this.crew.hidden = false;
    this.intro.hidden = false;
    this.introTitle.textContent = `${number}. ${level.name}`;
    this.introTip.textContent = level.tip ?? '';
  }

  /** `last` is whether there is no next level to go on to. */
  finish(world: World, last: boolean): void {
    const won = world.phase === 'won';
    this.crew.hidden = !won;
    this.title.textContent = won ? 'You’re in!' : 'Thrown out!';
    this.line.textContent = verdict(world);
    this.onward.hidden = !won || last;
    this.result.hidden = false;
    // Enter or the space bar then starts the next run.
    (this.onward.hidden ? this.again : this.onward).focus({ preventScroll: true });
  }

  /** Takes in what happened in the last step. */
  take({ events, happened }: World): void {
    for (let i = 0; i < happened; i++) {
      const { type, prize, before, after } = events[i];
      if (type === 'gate' || type === 'crate') {
        const what = news(prize!, before, after);
        if (what) this.say(what.text, what.good);
      } else if (type === 'blow' && after < before) {
        this.say(`−${before - after}`, false);
        // The other strip of the same blow would say it again.
        break;
      } else if (type === 'gateShut') {
        this.say('Still locked!', false);
      } else if (type === 'whistle') {
        this.say('Tweeeet!', false);
      } else if (type === 'flash') {
        this.flash.animate([{ opacity: 0.4 }, { opacity: 0 }], { duration: 600, easing: 'ease-out' });
        if (after > 0) this.say('Dazzled!', false);
      }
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
    this.crew.classList.toggle('dazzled', crew.dazzled > 0);
    const fighting = boss.awake > 0 || phase === 'boss';
    this.progress.classList.toggle('boss', fighting);
    this.name.textContent = fighting ? BOSS_NAMES[boss.kind] : 'To the door';
    this.fill.style.transform = `scaleX(${fighting ? boss.health / boss.full : Math.min(1, walked / (boss.at - BOSS_STOP))})`;
    const rate = Math.round(crew.rate * 100);
    const weapon = `${WEAPON_WORDS[crew.weapon]}${rate === 100 ? '' : ` ${gateLabel({ kind: 'rate', value: rate - 100 })}`}`;
    if (weapon !== this.shownWeapon) {
      this.shownWeapon = weapon;
      this.weapon.textContent = weapon;
    }
  }

  /** A few words that rise from the crew. */
  private say(text: string, good: boolean): void {
    const mark = make('div', good ? 'change' : 'change bad', this.parent);
    mark.textContent = text;
    // Longer ones would not fit beside the edge of the screen.
    if (text.length > 6) mark.classList.add('long');
    const start = text.length > 6 ? this.crew.style.transform.replace(/translate\([^,]+,/, 'translate(50vw,') : this.crew.style.transform;
    const moves = [
      { transform: `${start} translateY(-20px) scale(0.6)`, opacity: 0 },
      { transform: `${start} translateY(-46px) scale(1.25)`, opacity: 1, offset: 0.2 },
      { transform: `${start} translateY(-110px) scale(1)`, opacity: 0 },
    ];
    mark.animate(moves, { duration: text.length > 6 ? 1300 : 900, easing: 'ease-out' }).finished.finally(() => mark.remove());
  }
}
