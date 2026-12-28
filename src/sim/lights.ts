/** Spotlights that wander over the lane. A crew that stands in one shows off, and throws faster. */
import { LIGHT_HALF_WIDTH, STEP } from './rules.ts';
import { tell, turnOf, type World } from './state.ts';

/** Those further ahead than this do not move yet. */
const AHEAD = 60;

export function moveLights(world: World): void {
  const { lights, crew, walked, tick } = world;
  while (world.nextLight < lights.length && lights[world.nextLight].until < walked) world.nextLight += 1;
  let lit = false;
  for (let i = world.nextLight; i < lights.length && lights[i].at - walked < AHEAD; i++) {
    const light = lights[i];
    light.x = light.middle + light.reach * Math.sin(turnOf(light, tick * STEP) * Math.PI * 2);
    if (light.at <= walked && walked <= light.until && Math.abs(light.x - crew.x) < LIGHT_HALF_WIDTH) lit = true;
  }
  if (lit && !crew.lit) tell(world, 'lit', crew.x, walked);
  crew.lit = lit;
}
