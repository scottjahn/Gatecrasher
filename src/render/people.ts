/** The crew, the guards and the boss. */
import { Group } from 'three';
import { BOSS_FIGURES, crewFigure, GUARD_FIGURES } from '../art/figure.ts';
import { moveOf } from '../sim/boss.ts';
import { forwards, shown, sideways } from '../sim/formation.ts';
import { isAiming } from '../sim/guards.ts';
import { type BossKind, type GuardKind, MOST_SHOWN } from '../sim/rules.ts';
import type { World } from '../sim/world.ts';
import { Figures } from './figures.ts';
import type { Moment } from './runView.ts';

const CREW_COLORS = [0xffd23f, 0xff8a3d, 0x2fd6b3, 0xff5d8f, 0x6f9dff];
/** How far up the lane anything is drawn. Beyond this the fog hides it. */
export const SIGHT = 95;
/** Guards that are bursting at once, and how many seconds it takes. */
const MOST_BURSTING = 96;
const BURST = 0.45;
const BOSS_BURST = 0.9;
const BOSS_SIZE = 2.4;
const KINDS = Object.keys(GUARD_FIGURES) as GuardKind[];
const BOSS_KINDS = Object.keys(BOSS_FIGURES) as BossKind[];
/** How many of each kind can be drawn. */
const MOST: Record<GuardKind, number> = { bouncer: 512, runner: 256, doorman: 256, pinata: 96, photographer: 64 };
/** How fast each kind steps, and how far its legs swing. */
const GAIT: Record<GuardKind, [number, number]> = { bouncer: [7, 0.6], runner: [6, 0.9], doorman: [5, 0.4], pinata: [9, 0.5], photographer: [0, 0] };

export class People {
  readonly group = new Group();
  private readonly crew = new Figures(crewFigure(), MOST_SHOWN, CREW_COLORS, 0.24);
  private readonly guards = Object.fromEntries(
    KINDS.map((kind) => [kind, new Figures(GUARD_FIGURES[kind](), MOST[kind] + MOST_BURSTING, [0xffffff], kind === 'pinata' ? 0.55 : 0.4)]),
  ) as Record<GuardKind, Figures>;
  private readonly bosses = Object.fromEntries(BOSS_KINDS.map((kind) => [kind, new Figures(BOSS_FIGURES[kind](), 1, [0xffffff], 0.5)])) as Record<BossKind, Figures>;
  /** Where each member is drawn, on its way to its place in the crowd: sideways, forwards, size, and its throw. */
  private readonly members = new Float32Array(MOST_SHOWN * 4);
  private membersShown = 0;
  private threw = 0;
  /** Guards that are bursting: sideways, metres up the lane, seconds left, place in their stride, and which kind. */
  private readonly bursting = new Float32Array(MOST_BURSTING * 5);
  private nextBurst = 0;
  private time = 0;
  private flash = 0;
  private bossOut = 0;

  constructor() {
    for (const { group } of [this.crew, ...KINDS.map((kind) => this.guards[kind]), ...BOSS_KINDS.map((kind) => this.bosses[kind])]) this.group.add(group);
  }

  get counts(): Record<string, number> {
    return { crew: this.crew.count, guards: KINDS.reduce((sum, kind) => sum + this.guards[kind].count, 0) };
  }

  set shadows(on: boolean) {
    this.crew.shadows = on;
    for (const kind of KINDS) this.guards[kind].shadows = on;
  }

  reset(): void {
    this.membersShown = 0;
    this.threw = 0;
    this.flash = 0;
    this.bossOut = 0;
    this.bursting.fill(0);
  }

  /** Makes the boss light up for a moment, because something hit him. */
  hit(): void {
    this.flash = 1;
  }

  burst(kind: GuardKind, x: number, at: number): void {
    const b = this.nextBurst * 5;
    this.nextBurst = (this.nextBurst + 1) % MOST_BURSTING;
    this.bursting[b] = x;
    this.bursting[b + 1] = at;
    this.bursting[b + 2] = BURST;
    this.bursting[b + 3] = x * 7 + at;
    this.bursting[b + 4] = KINDS.indexOf(kind);
  }

  draw(moment: Moment, seconds: number): void {
    this.time += seconds;
    this.flash = Math.max(0, this.flash - seconds * 12);
    this.drawCrew(moment, seconds);
    this.drawGuards(moment, seconds);
    this.drawBoss(moment.world, moment.walked, seconds);
  }

  private drawCrew({ world, crewX }: Moment, seconds: number): void {
    const { count } = world.crew;
    const { members, time } = this;
    const many = shown(count);
    const close = 1 - Math.exp(-10 * seconds);
    // Everyone whose turn it was since the last frame swings an arm.
    for (let turn = Math.max(this.threw, world.throwing.next - many); turn < world.throwing.next; turn++) members[(turn % many) * 4 + 3] = 1;
    this.threw = world.throwing.next;

    this.crew.begin();
    for (let i = 0; i < many; i++) {
      const m = i * 4;
      const x = sideways(i, count);
      const z = -forwards(i, count);
      if (i >= this.membersShown) {
        // Newcomers pop up in their place.
        members[m] = x;
        members[m + 1] = z;
        members[m + 2] = 0;
      }
      members[m] += (x - members[m]) * close;
      members[m + 1] += (z - members[m + 1]) * close;
      members[m + 2] += (1 - members[m + 2]) * close;
      members[m + 3] = Math.max(0, members[m + 3] - seconds * 5);
      this.crew.put(crewX + members[m], members[m + 1], members[m + 2], time * 10 + i * 1.7, 0.75, members[m + 3]);
    }
    this.membersShown = many;
    this.crew.end();
  }

  private drawGuards({ world, walked, between }: Moment, seconds: number): void {
    const { guards, awake, asleep } = world;
    const { bursting, time } = this;
    for (const kind of KINDS) this.guards[kind].begin();
    for (let i = 0; i < awake; i++) {
      const { kind, x, at, was, id } = guards[i];
      const [pace, swing] = GAIT[kind];
      // An aiming photographer lifts the camera with both hands.
      this.guards[kind].put(x, walked - at - (was - at) * (1 - between), 1, time * pace + id * 2.3, swing, isAiming(guards[i]) ? 0.7 : 0);
    }
    // Those further off stand and wait.
    for (let i = asleep; i < guards.length && guards[i].at - walked < SIGHT; i++) this.guards[guards[i].kind].put(guards[i].x, walked - guards[i].at, 1, 0, 0);
    for (let b = 0; b < bursting.length; b += 5) {
      if (bursting[b + 2] <= 0) continue;
      bursting[b + 2] -= seconds;
      const figures = this.guards[KINDS[bursting[b + 4]]];
      figures.put(bursting[b], walked - bursting[b + 1], 1, bursting[b + 3], 0.6, 0, Math.min(1, 1 - bursting[b + 2] / BURST));
    }
    for (const kind of KINDS) this.guards[kind].end();
  }

  private drawBoss({ boss, phase }: World, walked: number, seconds: number): void {
    if (phase === 'won') this.bossOut = Math.min(1, this.bossOut + seconds / BOSS_BURST);
    const figures = this.bosses[boss.kind];
    figures.glow = phase === 'boss' ? this.flash * 0.12 : 0;
    for (const kind of BOSS_KINDS) this.bosses[kind].begin();
    if (boss.at - walked < SIGHT && this.bossOut < 1) {
      // He winds up while the ground is marked, faster when he only has to whistle.
      const wind = boss.warning ? Math.min(1, boss.clock * (moveOf(boss) === 'call' ? 6 : 3)) : 0;
      figures.put(boss.x, walked - boss.at, BOSS_SIZE, this.time * (boss.angry ? 7 : 4), 0.4, wind, this.bossOut);
    }
    for (const kind of BOSS_KINDS) this.bosses[kind].end();
  }
}
