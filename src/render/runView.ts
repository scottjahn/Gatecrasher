/** Everything that moves in a run. It reads the world it is given and never changes it. */
import { CircleGeometry, Group, PlaneGeometry, RingGeometry } from 'three';
import type { Costume } from '../art/figure.ts';
import { isAiming } from '../sim/guards.ts';
import { MOVES, PHOTO_EVERY, PHOTO_HALF_WIDTH, PHOTO_WARNING, TOWER_FALLS } from '../sim/rules.ts';
import { moveOf } from '../sim/boss.ts';
import type { WorldName } from '../sim/level.ts';
import type { World } from '../sim/world.ts';
import { gateMood } from '../sim/gates.ts';
import { type BurstName, Confetti } from './confetti.ts';
import { GatePanels } from './gatePanels.ts';
import { Hazards } from './hazards.ts';
import { Marks } from './marks.ts';
import { Party } from './party.ts';
import { People } from './people.ts';
import { Shows } from './shows.ts';
import { Shots } from './shots.ts';

/** What the screen shows: the world, and how far it is on the way from one step to the next. */
export interface Moment {
  world: World;
  walked: number;
  crewX: number;
  /** How high the crew is in the air. */
  up: number;
  /** From 0, at the last step but one, to 1, at the last. */
  between: number;
}

const STRIP_LENGTH = 40;
const DANGER = [1, 0.1, 0.24] as const;
const CAMERA = [1, 0.95, 0.65] as const;
const CREAM = [1, 0.9, 0.75] as const;
const MOST_RINGS = 32;
/** Seconds the ring of a blast can be seen. */
const RING = 0.35;
/** Seconds between puffs from the ears of an angry boss, and between the confetti cannons of a win. */
const STEAM = 0.3;
const CANNONS = 0.35;

/** What a banner turns into when the crew runs through it. */
const SHARDS: Record<ReturnType<typeof gateMood>, BurstName> = { good: 'good', bad: 'bad', weapon: 'weapon', nothing: 'party' };

export class RunView {
  readonly group = new Group();
  readonly confetti = new Confetti();
  /** How hard the camera should shake just now, in metres. */
  shake = 0;
  private readonly people = new People();
  private readonly party = new Party();
  private readonly shots = new Shots();
  private readonly gates = new GatePanels();
  private readonly hazards = new Hazards();
  private readonly shows = new Shows();
  private readonly strips = new Marks(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), 16, 0.02);
  private readonly rounds = new Marks(new CircleGeometry(0.5, 28).rotateX(-Math.PI / 2), 16, 0.025);
  private readonly rings = new Marks(new RingGeometry(0.36, 0.5, 24).rotateX(-Math.PI / 2), MOST_RINGS, 0.4);
  /** Blasts: sideways, metres up the lane, radius, and seconds left. */
  private readonly blasts = new Float32Array(MOST_RINGS * 4);
  private nextBlast = 0;
  /** Metres up the lane at which the party beside it ends. */
  private end = 0;
  /** Seconds until the next puff of steam, or the next cannons. */
  private wait = 0;

  constructor() {
    const { people, party, shots, gates, hazards, shows, strips, rounds, rings, confetti } = this;
    this.group.add(people.group, party.group, shots.group, hazards.group, shows.group, confetti.mesh, gates.group, strips.mesh, rounds.mesh, rings.mesh);
  }

  /** What is on screen, by name, for the debug overlay. */
  get counts(): Record<string, number> {
    return { ...this.people.counts, shots: this.shots.count };
  }

  set shadows(on: boolean) {
    this.people.shadows = on;
    this.party.shadows = on;
  }

  /** Whoever leads the crew. */
  set leader(name: Costume) {
    this.people.leader = name;
  }

  /** Whether there are guests on the lawn. */
  set guests(on: boolean) {
    this.party.group.visible = on;
  }

  /** Forgets the last run. The next is in this world, where the party beside the lane goes on until `end`. */
  reset({ guards }: World, world: WorldName, end: number): void {
    this.party.world = world;
    this.shake = 0;
    this.end = end;
    this.wait = 0;
    this.blasts.fill(0);
    this.people.reset(guards.length);
    this.confetti.clear();
  }

  /** Takes in what happened in the last step. */
  take({ events, happened, phase, boss }: World): void {
    for (let i = 0; i < happened; i++) {
      const { type, x, at, prize, guard, before, after } = events[i];
      if (type === 'guardOut') {
        this.people.burst(guard, x, at);
        this.confetti.burst(x, at, guard === 'pinata' ? 40 : 6);
      } else if (type === 'joined') {
        this.confetti.burst(x, at, 5, 'good');
      } else if (type === 'offended') {
        this.people.burst(guard, x, at);
        this.confetti.burst(x, at, 3, 'steam');
      } else if (type === 'bump') {
        // The boss's hands take members without a guard being gone.
        if (before === 0) this.people.burst(guard, x, at);
        this.confetti.burst(x, at, 4);
      } else if (type === 'tripped') {
        this.confetti.burst(x, at, 2);
        this.shake = Math.max(this.shake, 0.08);
      } else if (type === 'gateRaised' || type === 'gateOpened') {
        this.gates.bump(prize!, type === 'gateOpened' ? 3 : 1);
      } else if (type === 'gate') {
        this.confetti.burst(x, at, 46, SHARDS[gateMood(prize!)]);
        if (after < before) this.shake = Math.max(this.shake, 0.12);
      } else if (type === 'hit') {
        if (phase === 'boss') this.people.hit();
      } else if (type === 'blow') {
        this.shake = 0.35;
        if (boss.kind === 'captain') this.confetti.burst(x, at, 26, 'splash');
        else if (boss.kind === 'astronaut') this.confetti.burst(x, at, 20, 'dust');
      } else if (type === 'landed') {
        this.confetti.burst(x, at, 30, 'dust');
        this.shake = Math.max(this.shake, 0.18);
      } else if (type === 'crate') {
        this.confetti.burst(x, at, 30, 'gold');
      } else if (type === 'topple') {
        for (let away = 0; away < TOWER_FALLS; away++) this.confetti.burst(x, at + away, 7);
        this.shake = Math.max(this.shake, 0.15);
      } else if (type === 'blast') {
        // For a blast these are its size, and whether it hurts the crew too.
        this.ring(x, at, before);
        if (after > 0) this.shake = Math.max(this.shake, 0.12);
      }
    }
  }

  private ring(x: number, at: number, radius: number): void {
    const b = this.nextBlast * 4;
    this.nextBlast = (this.nextBlast + 1) % MOST_RINGS;
    this.blasts[b] = x;
    this.blasts[b + 1] = at;
    this.blasts[b + 2] = radius;
    this.blasts[b + 3] = RING;
  }

  draw(moment: Moment, seconds: number): void {
    const { world, walked } = moment;
    this.shake = Math.max(0, this.shake - seconds);
    this.people.draw(moment, seconds);
    this.party.draw(walked, this.end, seconds);
    this.show(world, walked, seconds);
    this.shots.draw(world, walked, moment.between);
    this.rounds.begin();
    this.hazards.draw(world, walked, seconds, this.rounds);
    this.shows.draw(world, walked, seconds, this.rounds);
    this.rounds.end();
    this.drawStrips(world, walked);
    this.drawRings(walked, seconds);
    this.gates.draw(world, walked, seconds);
    this.confetti.draw(walked, seconds);
  }

  /** Steam from an angry boss, and confetti cannons on both sides for a crew that got in. */
  private show({ boss, phase }: World, walked: number, seconds: number): void {
    const won = phase === 'won';
    if (!won && !(phase === 'boss' && boss.angry)) return;
    this.wait -= seconds;
    if (this.wait > 0) return;
    this.wait = won ? CANNONS : STEAM;
    if (won) for (const side of [-1, 1]) this.confetti.burst(side * 4.4, walked + 4 + Math.random() * 6, 26, 'cannon');
    else this.confetti.burst(boss.x, boss.at, 3, 'steam');
  }

  /** The ground that is about to be hit, or photographed. */
  private drawStrips({ boss, phase, guards, awake }: World, walked: number): void {
    const { strips } = this;
    strips.begin();
    if (phase === 'boss' && boss.warning) {
      const near = Math.min(1, boss.clock / MOVES[moveOf(boss)].warning);
      // Grows stronger and pulses, but never faster than twice a second, because quick red flashes can cause seizures.
      const strength = 0.22 + 0.36 * near + 0.1 * Math.sin(boss.clock * 12);
      for (const { x, half } of boss.strips) if (half > 0) strips.put(x, 8 - STRIP_LENGTH / 2, half * 2, STRIP_LENGTH, DANGER, strength);
    }
    for (let i = 0; i < awake; i++) {
      const guard = guards[i];
      if (!isAiming(guard)) continue;
      const near = 1 - (PHOTO_EVERY - guard.clock) / PHOTO_WARNING;
      const length = guard.at - walked + 6;
      strips.put(guard.aim, 6 - length / 2, PHOTO_HALF_WIDTH * 2, length, CAMERA, 0.16 + 0.34 * near);
    }
    strips.end();
  }

  private drawRings(walked: number, seconds: number): void {
    const { blasts, rings } = this;
    rings.begin();
    for (let b = 0; b < blasts.length; b += 4) {
      if (blasts[b + 3] <= 0) continue;
      blasts[b + 3] -= seconds;
      const age = 1 - Math.max(0, blasts[b + 3]) / RING;
      const width = blasts[b + 2] * 2 * (0.4 + 0.6 * Math.sqrt(age));
      rings.put(blasts[b], walked - blasts[b + 1], width, width, CREAM, 0.85 * (1 - age));
    }
    rings.end();
  }
}
