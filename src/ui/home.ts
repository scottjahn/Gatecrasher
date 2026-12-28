/** Where the player is between runs: the map, the upgrades and the crew. */
import { LEADER_WORDS, leaderLine, UPGRADE_WORDS, upgradeLine } from '../names.ts';
import { levelParty, todaysParty, endlessParty, type Party } from '../parties.ts';
import { LEADER_NAMES, LEADERS, type LeaderName } from '../progress/leaders.ts';
import { starsIn, type Save } from '../progress/save.ts';
import { costOf, UPGRADE_NAMES, UPGRADES, type UpgradeName } from '../progress/upgrades.ts';
import { EXTRAS_AFTER, extrasOpen, nextLevel } from '../progress/way.ts';
import type { Level } from '../sim/level.ts';
import { ICONS, starRow } from './icons.ts';
import { make, makeButton } from './make.ts';
import { drawTrail } from './trail.ts';

export type PageName = 'map' | 'upgrades' | 'crew';
const PAGES: Record<PageName, string> = { map: 'Map', upgrades: 'Upgrades', crew: 'Crew' };

/** What the home screen needs from the game. */
export interface House {
  save: () => Save;
  levels: () => { list: Level[]; ids: string[] };
  play: (party: Party) => void;
  buy: (name: UpgradeName) => void;
  lead: (name: LeaderName) => void;
  portraits: () => Record<LeaderName, string>;
}

/** Whether there is anything the player could buy. */
export const canBuy = ({ coins, upgrades }: Save): boolean => UPGRADE_NAMES.some((name) => (costOf(name, upgrades) ?? Infinity) <= coins);

export class Home {
  private readonly house: House;
  private readonly screen: HTMLElement;
  private readonly purse: HTMLElement;
  private readonly page: HTMLElement;
  private readonly card: HTMLElement;
  private readonly tabs: Record<PageName, HTMLButtonElement>;
  private at: PageName = 'map';

  constructor(parent: HTMLElement, house: House) {
    this.house = house;
    this.screen = make('section', 'home', parent);
    this.screen.setAttribute('aria-label', 'Home');
    this.screen.hidden = true;
    this.purse = make('header', 'purse', this.screen);
    this.page = make('div', 'page', this.screen);
    this.card = make('div', 'choice', this.screen);
    const nav = make('nav', 'tabs', this.screen);
    this.tabs = Object.fromEntries(
      (Object.keys(PAGES) as PageName[]).map((name) => {
        const tab = makeButton(nav, 'tab', '', () => this.show(name));
        tab.innerHTML = `${ICONS[name]}<span>${PAGES[name]}</span>`;
        return [name, tab];
      }),
    ) as Record<PageName, HTMLButtonElement>;
  }

  get open(): boolean {
    return !this.screen.hidden;
  }

  close(): void {
    this.screen.hidden = true;
  }

  show(page: PageName): void {
    this.at = page;
    this.screen.hidden = false;
    this.draw();
    this.page.scrollTop = 0;
    if (page !== 'map') return;
    this.page.querySelector('.stop.chosen')?.scrollIntoView({ block: 'center' });
    // Enter then starts the next run.
    this.card.querySelector('button')?.focus({ preventScroll: true });
  }

  /** Shows what has changed, without moving anything. */
  draw(): void {
    const save = this.house.save();
    const { ids } = this.house.levels();
    this.purse.innerHTML = `<span aria-label="${starsIn(save)} of ${ids.length * 3} stars">${ICONS.star}${starsIn(save)}</span><span aria-label="${save.coins} coins">${ICONS.coin}${save.coins}</span>`;
    for (const name of Object.keys(PAGES) as PageName[]) {
      if (name === this.at) this.tabs[name].setAttribute('aria-current', 'page');
      else this.tabs[name].removeAttribute('aria-current');
    }
    this.tabs.upgrades.classList.toggle('dot', canBuy(save));
    this.page.replaceChildren();
    this.screen.dataset.at = this.at;
    this.card.hidden = this.at !== 'map';
    if (this.at === 'map') this.drawMap(save);
    else if (this.at === 'upgrades') this.drawUpgrades(save);
    else this.drawCrew(save);
  }

  private drawMap(save: Save): void {
    const { list, ids } = this.house.levels();
    const choices: HTMLButtonElement[] = [];
    /** Shows what has been picked in the card, with a button to play it. */
    const choose = (button: HTMLButtonElement | undefined, party: Party, lines: string[]) => {
      for (const other of choices) other.classList.toggle('chosen', other === button);
      this.card.replaceChildren();
      const words = make('div', '', this.card);
      make('h2', '', words).textContent = party.heading;
      for (const line of lines) make('p', '', words).innerHTML = line;
      makeButton(this.card, 'big', 'Play', () => this.house.play(party));
    };
    const extras = make('div', 'extras', this.page);
    const open = extrasOpen(save, ids);
    const extra = (title: string, line: string, party: () => Party, lines: string[]) => {
      const button = makeButton(extras, 'extra', '', () => choose(button, party(), lines));
      button.innerHTML = `<b>${title}</b><span>${open ? line : `${ICONS.lock} Win ${EXTRAS_AFTER} levels`}</span>`;
      button.disabled = !open;
      choices.push(button);
    };
    const today = todaysParty();
    const done = save.daily.day === (today.occasion.kind === 'daily' ? today.occasion.id : '') ? save.daily : null;
    extra('Today’s party', done ? `${starRow(done.stars)} ${done.best} got in` : 'New today', () => today, [
      'The same for everyone, all day. Upgrades and leaders stay at home.',
      this.goals(today.level, done?.best ?? 0),
    ]);
    extra('Endless party', save.endless ? `Best ${save.endless} m` : 'How far can you get?', endlessParty, ['It gets harder until you are thrown out.', save.endless ? `Your best: <b>${save.endless} m</b>` : '']);
    const stops = drawTrail(this.page, save, ids, list.map(({ name }) => name), (i) => pick(i));
    choices.push(...stops);
    const pick = (i: number) => choose(stops[i], levelParty(list[i], ids[i], i + 1), [this.goals(list[i], save.levels[ids[i]]?.best ?? 0)]);
    pick(nextLevel(save, ids));
  }

  /** How many have to get in for more stars, and the most that ever did. */
  private goals({ stars }: Level, best: number): string {
    const goals = stars ? `<span class="goal">${ICONS.star}${ICONS.star} ${stars[0]}</span> <span class="goal">${ICONS.star}${ICONS.star}${ICONS.star} ${stars[1]}</span>` : '';
    return `${goals}${best > 1 ? ` Best: <b>${best}</b>` : ' get in'}`;
  }

  private drawUpgrades(save: Save): void {
    const list = make('ul', 'cards', this.page);
    for (const name of UPGRADE_NAMES) {
      const have = save.upgrades[name];
      const cost = costOf(name, save.upgrades);
      const card = make('li', 'card upgrade', list);
      make('div', 'icon', card).innerHTML = ICONS[name];
      const words = make('div', 'words', card);
      make('h2', '', words).textContent = UPGRADE_WORDS[name];
      make('p', '', words).textContent = upgradeLine(name, Math.max(have, cost === null ? 0 : have + 1));
      const steps = make('div', 'steps', words);
      steps.setAttribute('role', 'img');
      steps.setAttribute('aria-label', `${have} of ${UPGRADES[name].most} bought`);
      for (let i = 0; i < UPGRADES[name].most; i++) make('i', i < have ? 'have' : '', steps);
      const button = makeButton(card, 'buy', '', () => {
        this.house.buy(name);
        this.draw();
        // The button is a new one now.
        this.page.querySelectorAll<HTMLButtonElement>('.buy')[UPGRADE_NAMES.indexOf(name)]?.focus({ preventScroll: true });
      });
      if (cost === null) button.textContent = 'Full';
      else button.innerHTML = `${ICONS.coin}${cost}`;
      button.setAttribute('aria-label', cost === null ? `${UPGRADE_WORDS[name]}: all bought` : `${UPGRADE_WORDS[name]} for ${cost} coins`);
      button.disabled = cost === null || cost > save.coins;
    }
    make('p', 'note', this.page).textContent = 'Every run brings coins, also when you are thrown out.';
  }

  private drawCrew(save: Save): void {
    const stars = starsIn(save);
    const portraits = this.house.portraits();
    const list = make('ul', 'cards people', this.page);
    for (const name of LEADER_NAMES) {
      const here = LEADERS[name].stars <= stars;
      const leads = save.leader === name;
      const card = makeButton(make('li', '', list), `card person${here ? '' : ' away'}`, '', () => {
        this.house.lead(name);
        this.draw();
        this.page.querySelectorAll<HTMLButtonElement>('.person')[LEADER_NAMES.indexOf(name)]?.focus({ preventScroll: true });
      });
      card.disabled = !here;
      card.setAttribute('aria-pressed', String(leads));
      const picture = make('img', '', card);
      picture.src = portraits[name];
      picture.alt = '';
      make('b', '', card).textContent = LEADER_WORDS[name];
      make('span', '', card).textContent = leaderLine(name);
      const state = make('span', 'state', card);
      if (here) state.textContent = leads ? 'Leads the crew' : 'Choose';
      else state.innerHTML = `${ICONS.star}${LEADERS[name].stars} to join`;
    }
    make('p', 'note', this.page).textContent = 'Whoever leads brings their friends along.';
  }
}
