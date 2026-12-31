/** How a run went, and where to go from here. */
import { BOSS_NAMES, INSTALL, LEADER_WORDS, RESULT, starsOfThree } from '../words.ts';
import type { Way } from '../platform/install.ts';
import type { Occasion, Reward } from '../progress/rewards.ts';
import { BOSS_STOP } from '../sim/rules.ts';
import type { World } from '../sim/world.ts';
import { ICONS } from './icons.ts';
import { make, makeButton } from './make.ts';

/** How the run ended, in a line. Losing says how near it was, because that is what makes people try again. */
export function verdict({ phase, crew, walked, boss }: World, endless = false): string {
  const name = BOSS_NAMES[boss.kind];
  if (endless) return RESULT.metresIn(Math.floor(walked));
  if (phase === 'won') return crew.count === 1 ? RESULT.onePast(name) : RESULT.manyPast(crew.count, name);
  if (boss.awake > 0) return RESULT.bossLeft(name, Math.max(1, Math.round((100 * boss.health) / boss.full)));
  return RESULT.ofTheWay(Math.floor((100 * walked) / (boss.at - BOSS_STOP)));
}

export interface Ending {
  world: World;
  kind: Occasion['kind'];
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
  /** How the game can be installed, if this is the moment to say so. */
  install: Way;
}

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
  private readonly offer: HTMLElement;
  private readonly offerWords: HTMLElement;
  private readonly install: HTMLButtonElement;
  private way: Way = null;

  constructor(parent: HTMLElement, go: Record<'again' | 'onward' | 'upgrades' | 'map' | 'install', () => void> & { tell: () => Promise<string> }) {
    this.panel = make('section', 'panel result', parent);
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-label', RESULT.name);
    // Two halves, which are side by side on a phone that lies on its side.
    const past = make('div', '', this.panel);
    const next = make('div', '', this.panel);
    this.title = make('h1', '', past);
    this.stars = make('div', 'won-stars', past);
    this.line = make('p', 'line', past);
    this.facts = make('dl', 'facts', past);
    this.tip = make('p', 'tip', next);
    this.offer = make('div', 'offer', next);
    this.offerWords = make('p', '', this.offer);
    this.install = makeButton(this.offer, 'small', '', () => {
      this.offer.hidden = this.way === 'button';
      this.offerWords.textContent = INSTALL.steps;
      this.install.hidden = true;
      go.install();
    });
    this.onward = makeButton(next, 'big', RESULT.next, go.onward);
    this.again = makeButton(next, 'big', RESULT.again, go.again);
    const others = make('div', 'others', next);
    this.tell = makeButton(others, 'small', RESULT.tell, async () => (this.tell.textContent = await go.tell()));
    this.upgrades = makeButton(others, 'small', RESULT.upgrades, go.upgrades);
    makeButton(others, 'small', RESULT.map, go.map);
    this.hide();
  }

  hide(): void {
    this.panel.hidden = true;
  }

  show({ world, kind, reward, biggest, goals, tip, more, rich, install }: Ending): void {
    const won = world.phase === 'won';
    const stars = reward?.stars ?? 0;
    this.panel.classList.toggle('won', won);
    this.title.textContent = won ? RESULT.won : RESULT.lost;
    this.stars.hidden = !stars;
    this.stars.setAttribute('role', 'img');
    this.stars.setAttribute('aria-label', starsOfThree(stars));
    this.stars.innerHTML = [1, 2, 3].map((n) => (n <= stars ? ICONS.star : ICONS.noStar)).join('');
    this.line.textContent = `${verdict(world, kind === 'endless')}${reward?.record ? RESULT.record : ''}`;
    this.facts.replaceChildren();
    this.fact(won ? RESULT.gotIn : RESULT.biggest, won ? world.crew.count : biggest);
    this.fact(RESULT.knockedOut, world.knockedOut);
    if (reward) this.fact(RESULT.coins, reward.coins, true);
    this.tip.textContent = this.advice(won, stars, reward, goals, tip, kind, more);
    // One of them is enough to read.
    this.tip.hidden = !this.tip.textContent || !!install;
    this.onward.hidden = !won || !more;
    this.again.classList.toggle('quiet', !this.onward.hidden);
    // Only worth telling where a friend can try the same.
    this.tell.hidden = (kind !== 'daily' && kind !== 'weekly') || !won;
    this.tell.textContent = RESULT.tell;
    this.upgrades.classList.toggle('dot', rich);
    this.offer.hidden = !install;
    this.offerWords.textContent = INSTALL.offer;
    this.install.textContent = install === 'steps' ? INSTALL.how : INSTALL.button;
    this.install.hidden = false;
    this.way = install;
    this.panel.hidden = false;
    this.panel.scrollTop = 0;
    // Enter or the space bar then starts the next run.
    (this.onward.hidden ? this.again : this.onward).focus({ preventScroll: true });
  }

  private advice(won: boolean, stars: number, reward: Reward | null, goals: Ending['goals'], tip: string | undefined, kind: Ending['kind'], more: boolean): string {
    if (reward?.joined) return RESULT.joined(LEADER_WORDS[reward.joined]);
    if (!won) return kind === 'endless' ? '' : (tip ?? RESULT.firstTip);
    if (kind === 'level' && !more) return RESULT.lastLevel;
    return goals && stars > 0 && stars < 3 ? RESULT.forStars(goals[stars - 1], stars + 1) : '';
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
