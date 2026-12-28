/** The guests who were invited, dancing beside the lane, and smoke and steam. Only for show. */
import { Group } from 'three';
import { guestFigure } from '../art/figure.ts';
import { PLACES } from '../art/places.ts';
import { MOST_DANCERS, MOST_FIRES, STRETCH } from '../art/scenery.ts';
import { CLOTHES } from '../art/style.ts';
import { puffShape } from '../art/things.ts';
import type { WorldName } from '../sim/level.ts';
import { Figures } from './figures.ts';
import { Props } from './props.ts';

/** Metres up the lane, and behind the crew, in which guests and smoke are drawn. */
const AHEAD = 90;
const BEHIND = 6;
/** The music's beat, in half turns of a dancer. */
const BEAT = Math.PI * 2;
const PUFFS = 5;
const STRETCHES = Math.ceil((AHEAD + BEHIND) / STRETCH) + 1;

export class Party {
  readonly group = new Group();
  private readonly guests = new Figures(guestFigure(), MOST_DANCERS * STRETCHES, 0.24, CLOTHES);
  private readonly smoke = new Props(puffShape(), MOST_FIRES * STRETCHES * PUFFS, false);
  private time = 0;
  /** Whose party it is. */
  world: WorldName = 'backyard';

  constructor() {
    this.group.add(this.guests.group, this.smoke.mesh);
  }

  set shadows(on: boolean) {
    this.guests.shadows = on;
  }

  /** `end` is how far up the lane the party goes on. */
  draw(walked: number, end: number, seconds: number): void {
    if (!this.group.visible) return;
    this.time += seconds;
    const { guests, smoke, time } = this;
    const { dancers, fires } = PLACES[this.world];
    const slid = walked % STRETCH;
    guests.begin();
    smoke.begin();
    for (let copy = 0; copy < STRETCHES; copy++) {
      const start = slid - copy * STRETCH;
      for (let i = 0; i < dancers.length; i++) {
        const z = start + dancers[i][1];
        if (z > BEHIND || z < -AHEAD || walked - z > end) continue;
        // Every other one waves an arm, and they step from side to side.
        const beat = time * BEAT + i;
        const wave = i % 2 ? 0.55 + 0.35 * Math.sin(beat) : 0;
        guests.put(dancers[i][0] + 0.12 * Math.sin(beat / 2), z, 1.25, beat, 0.7, wave);
      }
      for (let i = 0; i < fires.length; i++) {
        const z = start + fires[i][2];
        if (z > BEHIND || z < -AHEAD || walked - z > end) continue;
        for (let k = 0; k < PUFFS; k++) {
          const age = (time * 0.35 + k / PUFFS + i * 0.37) % 1;
          smoke.put(fires[i][0] + age * 0.9 + 0.15 * Math.sin(k * 5 + time), fires[i][1] + age * 3, z, 0, 0.75 * Math.sin(Math.PI * Math.sqrt(age)));
        }
      }
    }
    guests.end();
    smoke.end();
  }
}
