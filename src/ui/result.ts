/** How a run went, and where to go from here. */
import { BOSS_NAMES, LEADER_WORDS } from '../names.ts';
import type { Reward } from '../progress/rewards.ts';
import { BOSS_STOP } from '../sim/rules.ts';
import type { World } from '../sim/world.ts';
import { ICONS } from './icons.ts';
import { make, makeButton } from './make.ts';

/** How the run ended, in a line. Losing says how near it was, because that is what makes people try again. */
export function verdict({ phase, crew, walked, boss }: World, endless = false): string {
  const name = BOSS_NAMES[boss.kind];
  if (endless) return `You got ${Math.floor(walked)} metres in.`;
  if (phase === 'won') return crew.count === 1 ? `One of you got past ${name}.` : `${crew.count} of you got past ${name}.`;
  if (boss.awake > 0) return `${name} had ${Math.max(1, Math.round((100 * boss.health) / boss.full))}% left.`;
  return `You got ${Math.floor((100 * walked) / (boss.at - BOSS_STOP))}% of the way to the door.`;
}

export interface Ending {
  world: World;
  kind: 'level' | 'daily' | 'endless';
  /** `null` for a run that does not count, such as one that began half way up the lane. */
  reward: Reward | null;
  /** The biggest the crew ever was. */
  biggest: number;
  goals: [number, number] | undefined;
  tip: string | undefined;
  /** Whether there is a next level to go on to. */
  more: boolean;
  /** Whether the player could buy something now. */
  rich: boolean;
}

const FIRST_TIP = 'Shoot a gate to make it better.';

export class Result {
  private readonly panel: HTMLElement;
  private readonly title: HTMLElement;
  private readonly stars: HTMLElement;
  private readonly line: HTMLElement;
  private readonly facts: HTMLElement;
  private readonly tip: HTMLElement;
  private readonly onward: HTMLButtonElement;
  private readonly again: HTMLButtonElement;
  private readonly tell: HTMLButtonElement;
  private readonly upgrades: HTMLButtonElement;

  constructor(parent: HTMLElement, go: Record<'again' | 'onward' | 'upgrades' | 'map', () => void> & { tell: () => Promise<string> }) {
    this.panel = make('section', 'panel result', parent);
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-label', 'How it went');
    // Two halves, which are side by side on a phone that lies on its side.
    const past = make('div', '', this.panel);
    const next = make('div', '', this.panel);
    this.title = make('h1', '', past);
    this.stars = make('div', 'won-stars', past);
    this.line = make('p', 'line', past);
    this.facts = make('dl', 'facts', past);
    this.tip = make('p', 'tip', next);
    this.onward = makeButton(next, 'big', 'Next party', go.onward);
    this.again = makeButton(next, 'big', 'Go again', go.again);
    const others = make('div', 'others', next);
    this.tell = makeButton(others, 'small', 'Tell a friend', async () => (this.tell.textContent = await go.tell()));
    this.upgrades = makeButton(others, 'small', 'Upgrades', go.upgrades);
    makeButton(others, 'small', 'Map', go.map);
    this.hide();
  }

  hide(): void {
    this.panel.hidden = true;
  }

  show({ world, kind, reward, biggest, goals, tip, more, rich }: Ending): void {
    const won = world.phase === 'won';
    const stars = reward?.stars ?? 0;
    this.panel.classList.toggle('won', won);
    this.title.textContent = won ? 'You’re in!' : 'Thrown out!';
    this.stars.hidden = !stars;
    this.stars.setAttribute('role', 'img');
    this.stars.setAttribute('aria-label', `${stars} of 3 stars`);
    this.stars.innerHTML = [1, 2, 3].map((n) => (n <= stars ? ICONS.star : ICONS.noStar)).join('');
    this.line.textContent = `${verdict(world, kind === 'endless')}${reward?.record ? ' Your best yet!' : ''}`;
    this.facts.replaceChildren();
    this.fact(won ? 'Got in' : 'Biggest crew', won ? world.crew.count : biggest);
    this.fact('Knocked out', world.knockedOut);
    if (reward) this.fact('Coins', reward.coins, true);
    this.tip.textContent = this.advice(won, stars, reward, goals, tip, kind, more);
    this.tip.hidden = !this.tip.textContent;
    this.onward.hidden = !won || !more;
    this.again.classList.toggle('quiet', !this.onward.hidden);
    this.tell.hidden = kind !== 'daily' || !won;
    this.tell.textContent = 'Tell a friend';
    this.upgrades.classList.toggle('dot', rich);
    this.panel.hidden = false;
    this.panel.scrollTop = 0;
    // Enter or the space bar then starts the next run.
    (this.onward.hidden ? this.again : this.onward).focus({ preventScroll: true });
  }

  private advice(won: boolean, stars: number, reward: Reward | null, goals: Ending['goals'], tip: string | undefined, kind: Ending['kind'], more: boolean): string {
    if (reward?.joined) return `${LEADER_WORDS[reward.joined]} wants to lead your crew!`;
    if (!won) return kind === 'endless' ? '' : (tip ?? FIRST_TIP);
    if (kind === 'level' && !more) return 'That was the last party for now. Try the endless one!';
    return goals && stars > 0 && stars < 3 ? `Get ${goals[stars - 1]} in for ${stars + 1} stars.` : '';
  }

  /** A number that counts up to where it is. */
  private fact(label: string, value: number, coin = false): void {
    const box = make('div', '', this.facts);
    make('dt', '', box).textContent = label;
    const line = make('dd', '', box);
    if (coin) line.innerHTML = ICONS.coin;
    const number = make('span', '', line);
    const began = performance.now();
    const count = () => {
      const part = Math.min(1, (performance.now() - began) / 700);
      number.textContent = String(Math.round(value * (1 - (1 - part) ** 3)));
      if (part < 1 && number.isConnected) requestAnimationFrame(count);
    };
    count();
  }
}
