/** The words and numbers over a run: crew size, how far it is, the boss's health, and how it ended. */
import { BOSS_NAMES, WEAPON_NAMES, WEAPON_WORDS } from '../names.ts';
import { load, save } from '../platform/saved.ts';
import { gateLabel, type Prize } from '../sim/gates.ts';
import type { Level } from '../sim/level.ts';
import { BOSS_STOP } from '../sim/rules.ts';
import type { World } from '../sim/world.ts';
import { make, makeButton } from './make.ts';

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

const FIRST_TIP = 'Shoot a gate to make it better.';
const HAND =
  '<svg viewBox="0 0 40 48" aria-hidden="true"><path d="M15 5a4 4 0 0 1 8 0v15l10.5 2.3a5 5 0 0 1 4 5.5l-1.5 11a7 7 0 0 1-7 6H19a8 8 0 0 1-6.5-3.4L4.6 30.200a3.6 3.6 0 0 1 5.4-4.7l5 4.5z" fill="#fff6e0" stroke="#2a1a4a" stroke-width="2.6" stroke-linejoin="round"/></svg>';
/** Milliseconds between two jumps of the number over the crew. */
const JUMP_GAP = 130;

export class Hud {
  private readonly parent: HTMLElement;
  private readonly progress: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly name: HTMLElement;
  private readonly weapon: HTMLElement;
  private readonly crew: HTMLElement;
  private readonly crewNumber: HTMLElement;
  private readonly flash: HTMLElement;
  private readonly intro: HTMLElement;
  private readonly introTitle: HTMLElement;
  private readonly introTip: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly hintText: HTMLElement;
  private readonly result: HTMLElement;
  private readonly title: HTMLElement;
  private readonly line: HTMLElement;
  private readonly facts: HTMLElement;
  private readonly tip: HTMLElement;
  private readonly onward: HTMLButtonElement;
  private readonly again: HTMLButtonElement;
  private level: Level | null = null;
  private shownCrew = -1;
  private shownWeapon = '';
  private shownName = '';
  private biggest = 0;
  private jumped = 0;
  /** Whether this player has been told that gates can be shot up. */
  private taught = load('taught') === 'yes';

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
    this.crewNumber = make('span', '', this.crew);
    this.intro = make('section', 'intro', parent);
    this.introTitle = make('h2', '', this.intro);
    this.introTip = make('p', '', this.intro);
    this.hint = make('div', 'hint', parent);
    make('div', 'hand', this.hint).innerHTML = HAND;
    this.hintText = make('p', '', this.hint);
    make('p', 'keys', this.hint).innerHTML = 'or <kbd>←</kbd> <kbd>→</kbd>';
    this.result = make('section', 'panel result', parent);
    this.result.setAttribute('role', 'dialog');
    this.result.setAttribute('aria-label', 'How it went');
    this.title = make('h1', '', this.result);
    this.line = make('p', 'line', this.result);
    this.facts = make('dl', 'facts', this.result);
    this.tip = make('p', 'tip', this.result);
    this.onward = makeButton(this.result, 'big', 'Next party', onward);
    this.again = makeButton(this.result, 'big', 'Go again', again);
    this.result.hidden = true;
  }

  /** Text to show while the run waits for the player, or `null` when it is under way. */
  wait(hint: string | null): void {
    this.hint.hidden = !hint;
    this.hintText.textContent = hint;
    // The hand shows how, so it is there only when dragging helps.
    this.hint.classList.toggle('drag', !!hint?.startsWith('Drag'));
    if (hint === null) this.intro.hidden = true;
  }

  /** Gets ready for a run. `number` is the level's place in the list, counted from 1. */
  start(level: Level, number: number): void {
    this.level = level;
    this.result.hidden = true;
    this.crew.hidden = false;
    this.intro.hidden = false;
    this.introTitle.textContent = `${number}. ${level.name}`;
    this.introTip.textContent = level.tip ?? '';
    this.shownCrew = -1;
    this.biggest = 0;
  }

  /** `last` is whether there is no next level to go on to. */
  finish(world: World, last: boolean): void {
    const won = world.phase === 'won';
    this.crew.hidden = true;
    this.result.classList.toggle('won', won);
    this.title.textContent = won ? 'You’re in!' : 'Thrown out!';
    this.line.textContent = won && last ? `${verdict(world)} That was the last party, for now.` : verdict(world);
    this.facts.replaceChildren();
    this.fact(won ? 'Got in' : 'Biggest crew', won ? world.crew.count : this.biggest);
    this.fact('Security beaten', world.knockedOut);
    this.tip.hidden = won;
    this.tip.textContent = this.level?.tip ?? FIRST_TIP;
    this.onward.hidden = !won || last;
    this.again.classList.toggle('quiet', !this.onward.hidden);
    this.result.hidden = false;
    // Enter or the space bar then starts the next run.
    (this.onward.hidden ? this.again : this.onward).focus({ preventScroll: true });
  }

  /** A number that counts up to where it is. */
  private fact(label: string, value: number): void {
    const box = make('div', '', this.facts);
    make('dt', '', box).textContent = label;
    const number = make('dd', '', box);
    const began = performance.now();
    const count = () => {
      const part = Math.min(1, (performance.now() - began) / 700);
      number.textContent = String(Math.round(value * (1 - (1 - part) ** 3)));
      if (part < 1 && number.isConnected) requestAnimationFrame(count);
    };
    count();
  }

  /** Takes in what happened in the last step. */
  take({ events, happened }: World): void {
    for (let i = 0; i < happened; i++) {
      const { type, prize, before, after } = events[i];
      if (type === 'gate' || type === 'crate') {
        const what = news(prize!, before, after);
        if (what) this.say(what.text, what.good);
      } else if (type === 'gateRaised' && !this.taught) {
        this.taught = true;
        save('taught', 'yes');
        this.say('Shoot it higher!', true, 1900);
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
      this.jump(crew.count);
      this.shownCrew = crew.count;
      this.biggest = Math.max(this.biggest, crew.count);
      this.crewNumber.textContent = String(crew.count);
    }
    this.crew.style.transform = `translate(${place.x.toFixed(1)}px, ${place.y.toFixed(1)}px) translate(-50%, -100%)`;
    this.crew.classList.toggle('dazzled', crew.dazzled > 0);
    const fighting = boss.awake > 0 || phase === 'boss';
    const name = fighting ? BOSS_NAMES[boss.kind] : 'To the door';
    if (name !== this.shownName) {
      if (fighting) this.say(`${name}!`, false, 1700);
      this.shownName = name;
      this.name.textContent = name;
      this.progress.classList.toggle('boss', fighting);
    }
    this.fill.style.transform = `scaleX(${fighting ? boss.health / boss.full : Math.min(1, walked / (boss.at - BOSS_STOP))})`;
    const rate = Math.round(crew.rate * 100);
    const weapon = `${WEAPON_WORDS[crew.weapon]}${rate === 100 ? '' : ` ${gateLabel({ kind: 'rate', value: rate - 100 })}`}`;
    if (weapon !== this.shownWeapon) {
      this.shownWeapon = weapon;
      this.weapon.textContent = weapon;
    }
  }

  /** The number over the crew jumps up for more, and shrinks back red for fewer. */
  private jump(count: number): void {
    const now = performance.now();
    if (this.shownCrew < 0 || now - this.jumped < JUMP_GAP) return;
    this.jumped = now;
    const more = count > this.shownCrew;
    const much = Math.min(1, Math.abs(count - this.shownCrew) / 12);
    this.crewNumber.animate(
      [{ transform: `scale(${more ? 1.2 + much * 0.7 : 0.86 - much * 0.2})`, color: more ? '#7dffde' : '#ff8f9f' }, { transform: 'scale(0.96)', offset: 0.7 }, { transform: 'scale(1)' }],
      { duration: 300, easing: 'ease-out' },
    );
  }

  /** A few words that rise from the crew. */
  private say(text: string, good: boolean, milliseconds = text.length > 6 ? 1300 : 900): void {
    const mark = make('div', good ? 'change' : 'change bad', this.parent);
    mark.textContent = text;
    // Longer ones would not fit beside the edge of the screen.
    if (text.length > 6) mark.classList.add('long');
    const start = text.length > 6 ? this.crew.style.transform.replace(/translate\([^,]+,/, 'translate(50vw,') : this.crew.style.transform;
    const moves = [
      { transform: `${start} translateY(-20px) scale(0.6)`, opacity: 0 },
      { transform: `${start} translateY(-46px) scale(1.25)`, opacity: 1, offset: 0.2 },
      { transform: `${start} translateY(-90px) scale(1)`, opacity: 1, offset: 0.75 },
      { transform: `${start} translateY(-110px) scale(1)`, opacity: 0 },
    ];
    mark.animate(moves, { duration: milliseconds, easing: 'ease-out' }).finished.finally(() => mark.remove());
  }
}
