/** The numbers of the game. Distances are in metres, times in seconds unless the name says steps. */

/** The rules always advance by whole steps, however fast the screen draws. */
export const STEPS_PER_SECOND = 60;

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

/** Every member throws this often. */
export const THROWS_PER_SECOND = 3;
/** A bigger crew throws harder instead of more often, which keeps the number of shots on screen in bounds. */
export const MOST_THROWERS = 40;
export const SHOT_SPEED = 45;
export const SHOT_RADIUS = 0.18;
export const RANGE = 32;
/** Shots in the air at once. */
export const MOST_SHOTS = 320;

export const GUARD_RADIUS = 0.36;
export const GUARD_SPEED = 1.5;
/** Guards stand still until the crew is this near, then come for it. */
export const GUARD_WAKES = 46;
/** Guards on their way at once. More than that wait their turn. */
export const MOST_AWAKE = 1024;
/** Inside this distance guards also move sideways towards the crew. */
export const GUARD_CHASES = 15;
export const GUARD_SIDE_SPEED = 2.4;

/** The crew stops this far from the boss. */
export const BOSS_STOP = 24;
export const BOSS_RADIUS = 1.1;
export const BOSS_SPEED = 0.7;
/** He walks this far to either side of the middle. */
export const BOSS_SWAY = 2.2;
/** Knocked out each second once he reaches the crew. */
export const BOSS_GRABS = 12;
export const SLAM_EVERY = 3.4;
/** How long the ground is marked before the blow lands. */
export const SLAM_WARNING = 1.1;
export const SLAM_HALF_WIDTH = 1.3;
/** Part of the crew a blow takes, and the least it takes. */
export const SLAM_SHARE = 0.2;
export const SLAM_LEAST = 3;
