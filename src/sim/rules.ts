/** The numbers of the game. Distances are in metres, times in seconds unless the name says steps. */

/** The rules always advance by whole steps, however fast the screen draws. */
export const STEPS_PER_SECOND = 60;
export const STEP = 1 / STEPS_PER_SECOND;

export const LANE_WIDTH = 8;
export const MARCH_SPEED = 6;
/** Sideways speed of the crew. Fast enough to feel tied to the finger. */
export const STEER_SPEED = 18;

/** Room each member of the crew takes in the crowd. */
export const SPACING = 0.28;
/** A crew bigger than this is not drawn any bigger. Each member counts for more instead. */
export const MOST_SHOWN = 150;
/** Past this half width the crowd grows longer instead of wider, so there is always room to steer. */
export const WIDEST = 2.6;
export const MOST_CREW = 9999;

/** A bigger crew throws harder instead of more often, which keeps the number of shots on screen in bounds. */
export const MOST_THROWERS = 40;
/** How much slower or faster than usual gates can make the crew throw. */
export const SLOWEST_RATE = 0.4;
export const FASTEST_RATE = 2.5;
export const SHOT_RADIUS = 0.18;
/** Shots in the air at once. */
export const MOST_SHOTS = 320;

export type WeaponName = 'confetti' | 'popper' | 'cake' | 'laser';

export interface Weapon {
  /** How often each member throws in a second, and how many shots fly side by side each time. */
  throws: number;
  shots: number;
  /** Sideways speed of the outermost of those. */
  spread: number;
  speed: number;
  range: number;
  /** What a shot is worth against a guard, against something big such as a boss or a crate, and against a gate. */
  power: number;
  heavy: number;
  charge: number;
  /** Everything this near to where it lands is hit too. */
  blast: number;
  /** Goes on through guards, until something solid stops it. */
  pierces: boolean;
}

/** Each asks for another place to stand: behind the target, in the thick of it, at the densest spot, or in line with a column. */
export const WEAPONS: Record<WeaponName, Weapon> = {
  confetti: { throws: 3, shots: 1, spread: 0, speed: 45, range: 32, power: 1, heavy: 1, charge: 1, blast: 0, pierces: false },
  popper: { throws: 2.6, shots: 3, spread: 9, speed: 40, range: 17, power: 2.2, heavy: 1.2, charge: 0.9, blast: 0, pierces: false },
  cake: { throws: 1, shots: 1, spread: 0, speed: 30, range: 28, power: 1, heavy: 2.6, charge: 3, blast: 1.4, pierces: false },
  laser: { throws: 2, shots: 1, spread: 0, speed: 90, range: 38, power: 0.32, heavy: 1.2, charge: 1.5, blast: 0, pierces: true },
};

export type GuardKind = 'bouncer' | 'runner' | 'doorman' | 'pinata' | 'photographer';

export interface GuardRules {
  /** Down the lane, and sideways towards the crew once it is near. */
  speed: number;
  aside: number;
  radius: number;
  /** Members of the crew it drags off with it. */
  takes: number;
}

export const GUARDS: Record<GuardKind, GuardRules> = {
  bouncer: { speed: 1.5, aside: 2.4, radius: 0.36, takes: 1 },
  runner: { speed: 5.5, aside: 3, radius: 0.34, takes: 1 },
  doorman: { speed: 1.2, aside: 1.6, radius: 0.42, takes: 2 },
  pinata: { speed: 1.5, aside: 2, radius: 0.5, takes: 0 },
  photographer: { speed: 0, aside: 0, radius: 0.36, takes: 1 },
};
/** The largest `radius` above. */
export const WIDEST_GUARD = 0.5;
/** Guards stand still until the crew is this near, then come for it. */
export const GUARD_WAKES = 46;
/** Guards on their way at once. More than that wait their turn. */
export const MOST_AWAKE = 1024;
/** Inside this distance guards also move sideways towards the crew. */
export const GUARD_CHASES = 15;
/** Runners swing from side to side: metres a second, and turns a second. */
export const RUNNER_SWERVE = 2.4;
export const RUNNER_TURNS = 0.6;
/** The part of a shot that gets past a doorman's tray. A blast goes around it. */
export const TRAY_LETS_THROUGH = 0.25;
/** A piñata that bursts hits guards this hard, and costs a crew that stands too near this many. */
export const PINATA_BLAST = 2.3;
export const PINATA_POWER = 25;
export const PINATA_TAKES = 6;
/** A photographer who sees the crew this near takes a picture this often, and shows where for this long before the flash. */
export const PHOTO_SIGHT = 32;
export const PHOTO_EVERY = 3.4;
export const PHOTO_WARNING = 1.3;
export const PHOTO_HALF_WIDTH = 1.1;
/** A dazzled crew throws nothing for this long. */
export const DAZZLED = 1.6;

/** Part of the crew that a hazard takes in a second in the middle of it, and the least it takes. */
export const HAZARD_SHARE = 0.3;
export const HAZARD_LEAST = 8;
export const SPEAKER_RADIUS = 0.75;
export const TOWER_RADIUS = 0.7;
export const SPRINKLER_RADIUS = 1.7;
/** A sprinkler sprays for this part of its turn. */
export const SPRINKLER_ON = 0.5;
/** A tower that is shot down falls up the lane, over everyone in this strip. */
export const TOWER_FALLS = 8;
export const TOWER_HALF_WIDTH = 1.5;
export const CRATE_RADIUS = 0.6;
/** Members that trip over a crate nobody has opened. */
export const CRATE_TRIPS = 3;

/** Half the width of a gate that slides from side to side. Others fill half the lane. */
export const SLIDING_HALF_WIDTH = 1.4;

/** The crew stops this far from the boss. */
export const BOSS_STOP = 24;
export const BOSS_RADIUS = 1.1;
/** Below this part of his health he loses his temper. */
export const BOSS_ANGRY = 0.5;
/** Then he rests only this part of the time between moves. */
export const ANGRY_REST = 0.6;
/** The least a blow takes. */
export const BLOW_LEAST = 3;

/**
 * What a boss can do. Each move is shown on the ground before it lands:
 * - `strike`: a strip where the crew is, so get out of it
 * - `tongs`: a strip on either side of the crew, so stay put
 * - `half`: the half of the lane the crew is in, so change sides
 * - `other`: the half he left out last time, so change back
 * - `call`: he whistles, and runners come
 */
export type BossMove = 'strike' | 'tongs' | 'half' | 'other' | 'call';

export interface MoveRules {
  /** Seconds before he starts, and from the first sign until it lands. */
  rest: number;
  warning: number;
  /** Part of the crew it takes. */
  share: number;
}

export const MOVES: Record<BossMove, MoveRules> = {
  strike: { rest: 2.3, warning: 1.1, share: 0.2 },
  tongs: { rest: 2, warning: 1.2, share: 0.2 },
  half: { rest: 2.2, warning: 1.4, share: 0.25 },
  other: { rest: 0.35, warning: 1.1, share: 0.25 },
  call: { rest: 1.2, warning: 1, share: 0 },
};
export const STRIKE_HALF_WIDTH = 1.3;
/** Middle of each strip of the tongs, measured from the crew, and half its width. */
export const TONGS_REACH = 2.3;
export const TONGS_HALF_WIDTH = 1.15;

export type BossKind = 'dad' | 'security';

export interface BossRules {
  /** How far he walks to either side, how fast he turns, and how fast he comes nearer. */
  sway: number;
  turns: number;
  speed: number;
  /** Knocked out each second once he reaches the crew. */
  grabs: number;
  /** His moves, over and over. The second list is for when he is angry. */
  calm: BossMove[];
  angry: BossMove[];
}

export const BOSSES: Record<BossKind, BossRules> = {
  dad: { sway: 2.2, turns: 0.9, speed: 0.7, grabs: 12, calm: ['strike', 'strike', 'tongs'], angry: ['strike', 'tongs', 'strike', 'strike'] },
  security: { sway: 1.4, turns: 0.6, speed: 0.55, grabs: 15, calm: ['half', 'other', 'call'], angry: ['half', 'other', 'call', 'tongs', 'strike'] },
};
/** Guards kept ready for a boss to call. */
export const MOST_CALLED = 48;
