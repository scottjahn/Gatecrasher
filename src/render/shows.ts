/** Spotlights that wander over the lane, and streaks that show which way the wind blows. */
import { Group } from 'three';
import { beamShape, streakShape } from '../art/things.ts';
import { LIGHT_HALF_WIDTH } from '../sim/rules.ts';
import type { World } from '../sim/world.ts';
import type { Marks } from './marks.ts';
import { Props } from './props.ts';

/** Lights in sight at once, and how far off one is seen. */
const MOST_LIGHTS = 4;
const SEEN = 46;
const GLOW = [1, 0.93, 0.62] as const;
const STREAKS = 26;
/** Metres along the lane over which the streaks are spread, and how much of that is behind the crew. */
const SPREAD = 52;
const BEHIND = 8;
/** Metres to either side that they cross, and how much faster than the shots they blow along, so that they catch the eye. */
const ACROSS = 9;
const HURRY = 2.2;

export class Shows {
  readonly group = new Group();
  private readonly beams = new Props(beamShape(), MOST_LIGHTS, false, true);
  private readonly streaks = new Props(streakShape(), STREAKS, false);
  private blown = 0;

  constructor() {
    this.group.add(this.beams.mesh, this.streaks.mesh);
  }

  /** `ground` takes the circles of light on the lane. */
  draw({ lights, nextLight, crew, wind }: World, walked: number, seconds: number, ground: Marks): void {
    const { beams, streaks } = this;
    beams.begin();
    for (let i = nextLight; i < lights.length && lights[i].at - walked < SEEN; i++) {
      const { x, at, until } = lights[i];
      if (until < walked) continue;
      // It waits until the crew is there, and then goes along.
      const z = Math.min(0, walked - at);
      const on = z === 0 && crew.lit && Math.abs(x - crew.x) < LIGHT_HALF_WIDTH;
      ground.put(x, z, LIGHT_HALF_WIDTH * 2, LIGHT_HALF_WIDTH * 2.6, GLOW, on ? 0.62 : 0.4);
      beams.put(x, 0, z);
    }
    beams.end();
    streaks.begin();
    if (wind.seconds > 0) {
      this.blown += wind.now * HURRY * seconds;
      const long = Math.abs(wind.now) / wind.reach;
      for (let i = 0; i < STREAKS && long > 0.12; i++) {
        const z = ((((i * SPREAD) / STREAKS + walked) % SPREAD) + SPREAD) % SPREAD;
        const x = ((((i * 7.3 + this.blown) % (ACROSS * 2)) + ACROSS * 2) % (ACROSS * 2)) - ACROSS;
        streaks.put(x, 0.7 + (i % 5) * 0.5, z - SPREAD + BEHIND, 0, long, 1);
      }
    }
    streaks.end();
  }
}
