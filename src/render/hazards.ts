/** Hazards, crates and trampolines, and the signs that say what is in a crate. */
import { Group } from 'three';
import { sprayShape, THING_SHAPES } from '../art/things.ts';
import { moveOf } from '../sim/boss.ts';
import { BOSS_STOP, CRATE_RADIUS, MARCH_SPEED, MOVES } from '../sim/rules.ts';
import type { Thing, ThingKind, World } from '../sim/world.ts';
import { isHarmful } from '../sim/things.ts';
import type { Marks } from './marks.ts';
import { SIGHT } from './people.ts';
import { Props } from './props.ts';
import { Sign } from './signs.ts';

const KINDS = Object.keys(THING_SHAPES) as ThingKind[];
/** In sight at once, of each kind. */
const MOST = 12;
const SIGNS = 4;
const WATER = [0.45, 0.78, 1] as const;
/** A sprinkler sputters for this last part of its dry spell. */
const SPUTTERS = 0.82;

/** How high a trampoline is next to usual, so many seconds after somebody was on it. */
const springs = (ago: number): number => 1 + 0.9 * Math.sin(ago * 26) * Math.exp(-ago * 5);

export class Hazards {
  readonly group = new Group();
  private readonly kinds = Object.fromEntries(KINDS.map((kind) => [kind, new Props(THING_SHAPES[kind](), MOST, true)])) as Record<ThingKind, Props>;
  private readonly spray = new Props(sprayShape(), MOST, false);
  private readonly signs = Array.from({ length: SIGNS }, () => ({ sign: new Sign(1.7, 1.1, 1), thing: null as Thing | null }));
  private time = 0;

  constructor() {
    this.group.add(...KINDS.map((kind) => this.kinds[kind].mesh), this.spray.mesh, ...this.signs.map(({ sign }) => sign.face));
    for (const { sign } of this.signs) sign.face.visible = false;
  }

  draw({ things, nextThing, crew, boss, phase }: World, walked: number, seconds: number, ground: Marks): void {
    this.time += seconds;
    const { time, kinds, spray } = this;
    for (const kind of KINDS) kinds[kind].begin();
    spray.begin();
    let last = nextThing;
    for (; last < things.length && things[last].at - walked < SIGHT; last++) {
      const thing = things[last];
      const { kind, x, at, turn, radius, health, full, gone } = thing;
      const z = walked - at;
      if (kind === 'trampoline') {
        kinds.trampoline.put(x, 0, z, 0, 1, gone && crew.air > 0 ? springs(z / MARCH_SPEED) : 1);
        continue;
      }
      if (gone) continue;
      if (kind === 'speaker') {
        // It jumps with the beat.
        kinds.speaker.put(x, 0, z, 0, 1, 1 + 0.06 * Math.abs(Math.sin(time * 7)));
      } else if (kind === 'sprinkler') {
        const on = isHarmful(thing);
        kinds.sprinkler.put(x, 0, z, time * 3);
        ground.put(x, z, radius * 2, radius * 2, WATER, on ? 0.5 : turn > SPUTTERS ? 0.32 : 0.14);
        if (on) spray.put(x, 0, z, time * 3, radius, 1.6);
        else if (turn > SPUTTERS) spray.put(x, 0, z, time * 3, radius * 0.4, 0.8);
      } else {
        // The more it has been hit, the more it wobbles.
        kinds[kind].put(x, 0, z, Math.sin(time * 30) * 0.12 * (1 - health / full), 1);
      }
    }
    // The one in the gap that a boss leaves slides down it from him, and is under the crew when the ground shakes.
    if (phase === 'boss') {
      if (boss.warning && moveOf(boss) === 'quake') kinds.trampoline.put(boss.gap, 0, (BOSS_STOP - 3) * Math.min(0, boss.clock / MOVES.quake.warning - 1), 0, Math.min(1, boss.clock * 5));
      else if (crew.air > 0) kinds.trampoline.put(boss.gap, 0, 0, 0, 1, springs(crew.flight - crew.air));
    }
    for (const kind of KINDS) kinds[kind].end();
    spray.end();
    this.drawSigns(things, nextThing, last, walked);
  }

  private drawSigns(things: Thing[], first: number, last: number, walked: number): void {
    for (const slot of this.signs) if (slot.thing && (slot.thing.gone || !things.includes(slot.thing) || slot.thing.at < walked - 8)) slot.thing = null;
    for (let i = first; i < last; i++) {
      const thing = things[i];
      if (thing.kind !== 'crate' || thing.gone || thing.at < walked - 8 || this.signs.some((slot) => slot.thing === thing)) continue;
      const free = this.signs.find((slot) => slot.thing === null);
      if (free) free.thing = thing;
    }
    for (const { sign, thing } of this.signs) {
      sign.face.visible = thing !== null;
      if (!thing) continue;
      sign.show(thing.prize!, 'open', 1);
      sign.face.position.set(thing.x, CRATE_RADIUS * 2 + 0.75, walked - thing.at);
    }
  }
}
