/**
 * Every word the player can see or have read out, in one place. Only the names and tips of levels are in their own files,
 * and those of the parties for a day or a week with their rules. Words for testing stay with what they test.
 */
import { LEADERS, type LeaderName } from './progress/leaders.ts';
import { UPGRADES, type UpgradeName } from './progress/upgrades.ts';
import type { WorldName } from './sim/level.ts';
import type { BossKind, WeaponName } from './sim/rules.ts';

export const WEAPON_NAMES: Record<WeaponName, string> = {
  confetti: 'Confetti cannon',
  popper: 'Party popper',
  cake: 'Cake launcher',
  laser: 'Disco laser',
};

/** Short enough for a gate, and for the line over the run. */
export const WEAPON_WORDS: Record<WeaponName, string> = { confetti: 'Confetti', popper: 'Popper', cake: 'Cake', laser: 'Laser' };

export const BOSS_NAMES: Record<BossKind, string> = { dad: 'Angry Dad', security: 'Head of Security', dj: 'The DJ', captain: 'The Captain', host: 'The Host', astronaut: 'The Astronaut' };

export const WORLD_NAMES: Record<WorldName, string> = { backyard: 'The backyard', club: 'The nightclub', yacht: 'The yacht', mansion: 'The mansion', moon: 'The moon' };

export const LEADER_WORDS: Record<LeaderName, string> = { hat: 'Party hat', banana: 'Banana', cone: 'Traffic cone', duck: 'Rubber duck', shark: 'Shark', robot: 'Robot' };

const percent = (part: number) => `${Math.round(part * 100)}%`;

/** What a leader does for the crew. */
export function leaderLine(name: LeaderName): string {
  const { crew, guards, hazards, blows, heavy, charge } = LEADERS[name].perks;
  if (crew) return `Brings ${crew} more friends`;
  if (guards) return `Guards grab ${percent(1 - guards)} fewer`;
  if (hazards) return `Hazards take ${percent(1 - hazards)} fewer`;
  if (blows) return `A boss’s blows take ${percent(1 - blows)} fewer`;
  if (heavy) return `Hits bosses, crates and towers ${percent(heavy - 1)} harder`;
  return `Shots count ${percent((charge ?? 1) - 1)} more on gates`;
}

export const UPGRADE_WORDS: Record<UpgradeName, string> = { crew: 'More friends', power: 'Stronger arms', rate: 'Quicker hands', coins: 'Deeper pockets' };

/** What an upgrade does once it has been bought this many times. */
export function upgradeLine(name: UpgradeName, times: number): string {
  const sum = times * UPGRADES[name].adds;
  if (name === 'crew') return `${sum} more at the start`;
  if (name === 'power') return `Throws ${percent(sum)} harder`;
  if (name === 'rate') return `Throws ${percent(sum)} more often`;
  return `${percent(sum)} more coins`;
}

export const starsOfThree = (stars: number): string => `${stars} of 3 stars`;

export const TITLE = { line: 'You are not on the list.', begin: 'Tap to play' };

export const HOME = {
  name: 'Home',
  pages: { map: 'Map', upgrades: 'Upgrades', crew: 'Crew' },
  stars: (have: number, all: number) => `${have} of ${all} stars`,
  coins: (coins: number) => `${coins} coins`,
  play: 'Play',
  winFirst: (levels: number) => `Win ${levels} levels`,
  /** These three share the width of a phone. */
  today: 'Today',
  todayNew: 'New party',
  todayRules: 'The same for everyone, all day. Upgrades and leaders stay at home.',
  week: 'This week',
  weekRules: (days: number) => `The same for everyone, ${days === 1 ? 'only today' : `${days} more days`}. No upgrades or leaders.`,
  endless: 'Endless',
  endlessNew: 'How far?',
  endlessBest: (metres: number) => `Best ${metres} m`,
  endlessRules: 'It gets harder until you are thrown out.',
  yourBest: 'Your best:',
  best: 'Best:',
  getIn: 'get in',
  stop: (number: number, name: string, state: string) => `${number}. ${name}${state && `, ${state}`}`,
  locked: 'locked',
  bought: (have: number, all: number) => `${have} of ${all} bought`,
  full: 'Full',
  allBought: (name: string) => `${name}: all bought`,
  buy: (name: string, cost: number) => `${name} for ${cost} coins`,
  coinsNote: 'Every run brings coins, also when you are thrown out.',
  leads: 'Leads the crew',
  choose: 'Choose',
  toJoin: (stars: number) => `${stars} to join`,
  crewNote: 'Whoever leads brings their friends along.',
};

/** Over a run. The words that rise from the crew have to fit on a narrow phone: about 20 letters. */
export const RUN = {
  steer: 'Drag to steer',
  goOn: 'Drag to go on',
  /** `←` and `→` are drawn as keys. */
  orKeys: 'or',
  door: 'To the door',
  metres: (metres: number) => `${metres} m`,
  shootHigher: 'Shoot it higher!',
  stillLocked: 'Still locked!',
  lit: 'Faster throws!',
  offended: 'Don’t hit the guests!',
  whistle: 'Tweeeet!',
  bounced: 'Boing!',
  dazzled: 'Dazzled!',
  slower: 'slower',
  faster: 'faster',
  moment: 'One moment…',
  noPicture: 'The picture is gone. Close the game and open it again.',
};

export const MENU = {
  name: 'Menu',
  button: 'Pause and settings',
  paused: 'Paused',
  settings: 'Settings',
  music: 'Music',
  sounds: 'Sounds',
  drag: 'Steering',
  /** What a slider is at, for those who cannot see it. */
  percent: (part: number) => percent(part),
  vibration: 'Vibration',
  calm: 'Less motion',
  on: 'On',
  off: 'Off',
  goOn: 'Go on',
  done: 'Done',
  again: 'Start again',
  leave: 'To the map',
  version: (version: string) => `Version ${version}`,
  versionTitle: 'Shows numbers for testing',
  madeBy: 'Made by Scott Jahn',
  licences: 'Licences',
  issues: 'Report issue',
};

export const INSTALL = {
  button: 'Install',
  /** After a win. */
  offer: 'Play from your home screen, also offline.',
  /** For iPhones and iPads, where the app does not see what was saved in the browser. */
  how: 'How?',
  steps: 'Open the browser’s Share menu and choose “Add to Home Screen”. Your stars stay here: take them along with “Keep a copy” in the settings.',
};

export const REPORT = {
  copy: 'Copy report',
  copied: 'Copied: what has gone wrong lately. Paste it into a message to whoever can help. The game sends nothing by itself.',
  kept: (name: string) => `Saved as ${name}. The game sends nothing by itself.`,
};

export const COPIES = {
  keep: 'Keep a copy',
  load: 'Load a copy',
  use: 'Use the copy',
  sum: (stars: number, coins: number) => `${stars} stars and ${coins} coins`,
  kept: (name: string) => `Saved as ${name}`,
  found: (there: string, here: string) => `That copy has ${there}. It takes the place of the ${here} here.`,
  loaded: 'Loaded.',
  broken: 'That is not a Gatecrasher save, or it is damaged.',
  newer: 'That copy is from a newer version. Update the game first.',
};

export const RESULT = {
  name: 'How it went',
  won: 'You’re in!',
  lost: 'Thrown out!',
  onePast: (boss: string) => `One of you got past ${boss}.`,
  manyPast: (crew: number, boss: string) => `${crew} of you got past ${boss}.`,
  bossLeft: (boss: string, percent: number) => `${boss} had ${percent}% left.`,
  ofTheWay: (percent: number) => `You got ${percent}% of the way to the door.`,
  metresIn: (metres: number) => `You got ${metres} metres in.`,
  record: ' Your best yet!',
  gotIn: 'Got in',
  biggest: 'Biggest crew',
  knockedOut: 'Knocked out',
  coins: 'Coins',
  joined: (leader: string) => `${leader} wants to lead your crew!`,
  firstTip: 'Shoot a gate to make it better.',
  lastLevel: 'That was the last party. Try the endless one!',
  forStars: (crew: number, stars: number) => `Get ${crew} in for ${stars} stars.`,
  next: 'Next party',
  again: 'Go again',
  upgrades: 'Upgrades',
  map: 'Map',
  tell: 'Tell a friend',
  copied: 'Copied',
  sent: 'Sent',
  /** What a friend gets to read. */
  brag: (party: string, crew: number, stars: number) => `Gatecrasher, ${party}: ${crew} of us got in ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
};

export const APP = {
  update: 'New version ready. Tap to update.',
  noGraphics: 'Gatecrasher needs 3D graphics (WebGL), and this browser has them switched off or missing.',
  copied: 'Copied',
};
