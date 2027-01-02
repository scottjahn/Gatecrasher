/** The crew, the guards and the boss. */
import { Group } from 'three';
import { BOSS_FIGURES, type Costume, COSTUMES, GUARD_FIGURES } from '../art/figure.ts';
import { CLOTHES } from '../art/style.ts';
import { moveOf } from '../sim/boss.ts';
import { forwards, shown, sideways } from '../sim/formation.ts';
import { isAiming, knowsCrew } from '../sim/guards.ts';
import { type BossKind, type GuardKind, LANE_WIDTH, MOST_SHOWN } from '../sim/rules.ts';
import type { World } from '../sim/world.ts';
import { Figures } from './figures.ts';
import type { Moment } from './runView.ts';

/** How far up the lane anything is drawn. Beyond this the haze hides it. */
export const SIGHT = 95;
/** Guards that are bursting at once, and how many seconds it takes. */
const MOST_BURSTING = 96;
const BURST = 0.45;
const BOSS_BURST = 0.9;
const BOSS_SIZE = 2.4;
const KINDS = Object.keys(GUARD_FIGURES) as GuardKind[];
const BOSS_KINDS = Object.keys(BOSS_FIGURES) as BossKind[];
/** How many of each kind can be drawn. */
const MOST: Record<GuardKind, number> = { bouncer: 512, runner: 256, doorman: 256, pinata: 96, photographer: 64, guest: 160 };
/** How fast each kind steps, and how far its legs swing. */
const GAIT: Record<GuardKind, [number, number]> = { bouncer: [7, 0.6], runner: [6, 0.9], doorman: [5, 0.4], pinata: [9, 0.5], photographer: [0, 0], guest: [8, 0.5] };

const WORN = Object.keys(COSTUMES) as Costume[];
/**
 * Who wears what: every second one the same as whoever leads. The first are in the middle of the crowd, and are all there
 * is of a small crew, so they show every costume. The others come in no order, because any order that repeats shows up as
 * stripes in the spiral they stand in.
 */
function lineUp(leader: Costume): Costume[] {
  const others = WORN.filter((costume) => costume !== leader);
  const first = [leader, others[0], leader, others[1], others[2], leader, others[3], others[4]];
  const chance = (i: number) => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
  return Array.from({ length: MOST_SHOWN }, (_, i) => first[i] ?? (chance(i) < 0.5 ? leader : others[Math.floor(chance(i + 0.5) * others.length)]));
}
/** Members in the air at once after they have been lost, and how many seconds they fly. */
const MOST_TOSSED = 48;
const TOSS = 0.8;
/** Seconds a guard lights up after a hit, and the least time until the next, so that a horde under fire never flickers. */
const FLASH = 0.12;
const FLASH_GAP = 0.55;

/** How hard a crew in the air is pulled down again, in metres for a second and a second. That is for show: the rules only count the time. */
const PULL = 13.5;
/** How high a crew is that lands in `air` seconds, out of `flight`. */
export const heightOf = (air: number, flight: number): number => (PULL / 2) * Math.max(0, air) * Math.max(0, flight - air);

/** Guards who take more along are drawn bigger. */
const sizeOf = (strong: number): number => 1 + Math.min(0.5, Math.log2(strong) * 0.09);

/** The raised arm of a guest who waves. */
const wave = (time: number, id: number): number => 0.55 + 0.35 * Math.sin(time * 6 + id);

export class People {
  readonly group = new Group();
  private readonly crew = Object.fromEntries(
    WORN.map((costume) => [costume, new Figures(COSTUMES[costume](), MOST_SHOWN + MOST_TOSSED, 0.24, CLOTHES)]),
  ) as Record<Costume, Figures>;
  private readonly guards = Object.fromEntries(
    KINDS.map((kind) => [kind, new Figures(GUARD_FIGURES[kind](), MOST[kind] + MOST_BURSTING, kind === 'pinata' ? 0.55 : 0.42, kind === 'guest' ? CLOTHES : undefined)]),
  ) as Record<GuardKind, Figures>;
  private readonly bosses = Object.fromEntries(BOSS_KINDS.map((kind) => [kind, new Figures(BOSS_FIGURES[kind](), 1, 0.5)])) as Record<BossKind, Figures>;
  /** Where each member is drawn, on its way to its place in the crowd: sideways, forwards, size, and its throw. */
  private readonly members = new Float32Array(MOST_SHOWN * 4);
  private membersShown = 0;
  private wears = lineUp('hat');
  private threw = 0;
  /** Members on their way off the lane: sideways, metres up the lane, speed sideways, seconds left, and place in the line-up. */
  private readonly tossed = new Float32Array(MOST_TOSSED * 5);
  private nextToss = 0;
  /** Guards that are bursting: sideways, metres up the lane, seconds left, place in their stride, and which kind. */
  private readonly bursting = new Float32Array(MOST_BURSTING * 5);
  private nextBurst = 0;
  /** For every guard, by its number: the health last seen, and seconds since it last lit up. */
  private health = new Float32Array(0);
  private lit = new Float32Array(0);
  private time = 0;
  private flash = 0;
  private bossOut = 0;

  constructor() {
    for (const { group } of [...WORN.map((costume) => this.crew[costume]), ...KINDS.map((kind) => this.guards[kind]), ...BOSS_KINDS.map((kind) => this.bosses[kind])]) this.group.add(group);
  }

  get counts(): Record<string, number> {
    return { crew: this.membersShown, guards: KINDS.reduce((sum, kind) => sum + this.guards[kind].count, 0) };
  }

  set shadows(on: boolean) {
    for (const costume of WORN) this.crew[costume].shadows = on;
    for (const kind of KINDS) this.guards[kind].shadows = on;
  }

  /** Whoever leads the crew. */
  set leader(costume: Costume) {
    this.wears = lineUp(costume);
  }

  /** Gets ready for a run with this many guards. */
  reset(guards: number): void {
    this.membersShown = 0;
    this.threw = 0;
    this.flash = 0;
    this.bossOut = 0;
    this.bursting.fill(0);
    this.tossed.fill(0);
    if (this.health.length < guards) {
      this.health = new Float32Array(guards);
      this.lit = new Float32Array(guards);
    }
    this.health.fill(0);
    this.lit.fill(FLASH_GAP);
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

  private drawCrew({ world, walked, crewX, up }: Moment, seconds: number): void {
    const { count } = world.crew;
    const { crew, members, time, wears } = this;
    const many = shown(count);
    const close = 1 - Math.exp(-10 * seconds);
    const cheering = world.phase === 'won';
    // Everyone whose turn it was since the last frame swings an arm.
    if (many > 0) for (let turn = Math.max(this.threw, world.throwing.next - many); turn < world.throwing.next; turn++) members[(turn % many) * 4 + 3] = 1;
    this.threw = world.throwing.next;

    for (const costume of WORN) {
      crew[costume].lift = up;
      crew[costume].begin();
    }
    for (let i = many; i < this.membersShown; i++) this.toss(i, crewX + members[i * 4], walked - members[i * 4 + 1]);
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
      const figures = crew[wears[i]];
      // A crew that is in jumps up and down with an arm in the air.
      if (cheering) figures.put(crewX + members[m], members[m + 1], members[m + 2], time * 9 + i * 1.7, 2.6, 0.85);
      // In the air they wave and kick.
      else if (up > 0) figures.put(crewX + members[m], members[m + 1], members[m + 2], time * 14 + i * 1.7, 1.5, 0.85);
      else figures.put(crewX + members[m], members[m + 1], members[m + 2], time * 10 + i * 1.7, 0.75, members[m + 3]);
    }
    this.membersShown = many;

    const { tossed } = this;
    for (let t = 0; t < tossed.length; t += 5) {
      if (tossed[t + 3] <= 0) continue;
      tossed[t + 3] -= seconds;
      tossed[t] += tossed[t + 2] * seconds;
      const gone = Math.min(1, 1 - tossed[t + 3] / TOSS);
      crew[wears[tossed[t + 4]]].put(tossed[t], walked - tossed[t + 1], 1, 0, 0, 0, -gone);
    }
    for (const costume of WORN) crew[costume].end();
  }

  /** Throws a member off the lane, to the side it is on. */
  private toss(index: number, x: number, at: number): void {
    const t = this.nextToss * 5;
    this.nextToss = (this.nextToss + 1) % MOST_TOSSED;
    const { tossed } = this;
    tossed[t] = x;
    tossed[t + 1] = at;
    tossed[t + 2] = (x < 0 ? -1 : 1) * (LANE_WIDTH / 2 + 2 - Math.abs(x)) * (0.8 + ((index * 7) % 5) / 6);
    tossed[t + 3] = TOSS * (1 - ((index * 3) % 4) / 12);
    tossed[t + 4] = index;
  }

  private drawGuards({ world, walked, between }: Moment, seconds: number): void {
    const { guards, awake, asleep } = world;
    const { bursting, time, health, lit } = this;
    for (const kind of KINDS) this.guards[kind].begin();
    for (let i = 0; i < awake; i++) {
      const guard = guards[i];
      const { kind, x, at, was, id, strong } = guard;
      const [pace, swing] = GAIT[kind];
      lit[id] += seconds;
      if (guard.health < health[id] && lit[id] >= FLASH_GAP) lit[id] = 0;
      health[id] = guard.health;
      const flash = lit[id] < FLASH ? 0.7 * (1 - lit[id] / FLASH) : 0;
      // An aiming photographer lifts the camera with both hands. Guests dance and wave until they know who is coming.
      const dances = kind === 'guest' && !knowsCrew(guard, world);
      const arm = isAiming(guard) ? 0.7 : dances ? wave(time, id) : 0;
      this.guards[kind].put(x, walked - at - (was - at) * (1 - between), sizeOf(strong) + flash * 0.12, time * pace + id * 2.3, dances ? 0.15 : swing, arm, 0, flash);
    }
    // Those further off stand and wait.
    for (let i = asleep; i < guards.length && guards[i].at - walked < SIGHT; i++) {
      const { kind, x, at, strong, id } = guards[i];
      this.guards[kind].put(x, walked - at, sizeOf(strong), 0, 0, kind === 'guest' ? wave(time, id) : 0);
    }
    for (let b = 0; b < bursting.length; b += 5) {
      if (bursting[b + 2] <= 0) continue;
      bursting[b + 2] -= seconds;
      const kind = KINDS[bursting[b + 4]];
      const gone = Math.min(1, 1 - bursting[b + 2] / BURST);
      // Guests do not burst. They storm off the lane.
      const leaves = kind === 'guest';
      const x = bursting[b] + (leaves ? Math.sign(bursting[b] || 1) * gone * 4 : 0);
      this.guards[kind].put(x, walked - bursting[b + 1], 1, bursting[b + 3], 0.6, 0, leaves ? -gone : gone);
    }
    for (const kind of KINDS) this.guards[kind].end();
  }

  private drawBoss({ boss, phase }: World, walked: number, seconds: number): void {
    if (phase === 'won') this.bossOut = Math.min(1, this.bossOut + seconds / BOSS_BURST);
    const figures = this.bosses[boss.kind];
    // He turns red when he loses his temper, slowly brighter and darker.
    const red = boss.angry && phase !== 'won' ? 0.16 + 0.08 * Math.sin(this.time * 6) : 0;
    figures.glow(phase === 'boss' ? this.flash * 0.12 : 0, red);
    for (const kind of BOSS_KINDS) this.bosses[kind].begin();
    if (boss.at - walked < SIGHT && this.bossOut < 1) {
      // He winds up while the ground is marked, faster when he only has to whistle.
      const wind = boss.warning ? Math.min(1, boss.clock * (moveOf(boss) === 'call' ? 6 : 3)) : 0;
      const size = BOSS_SIZE * (1 + this.flash * 0.02);
      figures.put(boss.x, walked - boss.at, size, this.time * (boss.angry ? 9 : 5), boss.angry ? 0.6 : 0.4, wind, this.bossOut);
    }
    for (const kind of BOSS_KINDS) this.bosses[kind].end();
  }
}
