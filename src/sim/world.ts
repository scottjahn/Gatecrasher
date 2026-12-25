/** The state of a run and the only way it moves on. Nothing here may touch the screen, a clock or `Math.random`. */

/** Steps in a second. The rules always advance by whole steps, however fast the screen draws. */
export const STEPS_PER_SECOND = 60;

/** Metres. The crew walks up the middle of the lane. */
export const LANE_WIDTH = 8;

/** Metres a second. */
export const MARCH_SPEED = 6;

export interface World {
  /** Steps since the run began. */
  tick: number;
  /** Metres the crew has come up the lane. */
  walked: number;
}

export function newWorld(): World {
  return { tick: 0, walked: 0 };
}

/** Moves the world on by one step. */
export function step(world: World): void {
  world.tick += 1;
  // Worked out from the tick, so rounding errors cannot build up over a long run.
  world.walked = (world.tick * MARCH_SPEED) / STEPS_PER_SECOND;
}
