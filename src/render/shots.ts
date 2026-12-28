/** Everything the crew has thrown. */
import { Group } from 'three';
import { SHOT_SHAPES } from '../art/things.ts';
import { MOST_SHOTS, STEPS_PER_SECOND, type WeaponName, WEAPONS } from '../sim/rules.ts';
import type { World } from '../sim/world.ts';
import { Props } from './props.ts';

const NAMES = Object.keys(WEAPONS) as WeaponName[];
/** How high cakes are lobbed. */
const LOB = 1.6;

export class Shots {
  readonly group = new Group();
  private readonly kinds = Object.fromEntries(NAMES.map((name) => [name, new Props(SHOT_SHAPES[name](), MOST_SHOTS, false)])) as Record<WeaponName, Props>;

  constructor() {
    this.group.add(...NAMES.map((name) => this.kinds[name].mesh));
  }

  get count(): number {
    return NAMES.reduce((sum, name) => sum + this.kinds[name].count, 0);
  }

  draw({ shots, flying }: World, walked: number, between: number): void {
    for (const name of NAMES) this.kinds[name].begin();
    for (let i = 0; i < flying; i++) {
      const { weapon, x, at, until, aside } = shots[i];
      const { speed, range } = WEAPONS[weapon];
      const back = 1 - between;
      const z = walked - at + (back * speed) / STEPS_PER_SECOND;
      // A cake goes up and comes down again over its whole range.
      const height = weapon === 'cake' ? 0.8 + LOB * Math.sin(Math.PI * Math.min(1, Math.max(0, 1 - (until - at) / range))) : 0.65;
      const turn = weapon === 'popper' ? at * 2 : Math.atan2(-aside * STEPS_PER_SECOND, speed);
      this.kinds[weapon].put(x - aside * back, height, z, turn);
    }
    for (const name of NAMES) this.kinds[name].end();
  }
}
