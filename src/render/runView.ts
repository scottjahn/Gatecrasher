/** Everything that moves in a run. It reads the world it is given and never changes it. */
import { BoxGeometry, type Color, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry } from 'three';
import { crewFigure, guardFigure } from '../art/figure.ts';
import { forwards, shown, sideways } from '../sim/formation.ts';
import {
  BOSS_RADIUS,
  GUARD_SPEED,
  MOST_SHOWN,
  SHOT_SPEED,
  SLAM_HALF_WIDTH,
  SLAM_WARNING,
  STEPS_PER_SECOND,
} from '../sim/rules.ts';
import type { World } from '../sim/world.ts';
import { Confetti } from './confetti.ts';
import { Figures } from './figures.ts';
import { GatePanels } from './gatePanels.ts';
import { Shots } from './shots.ts';

const CREW_COLORS = [0xffd23f, 0xff8a3d, 0x2fd6b3, 0xff5d8f, 0x6f9dff];
const BOSS = 0xb03a2e;
/** How far up the lane anything is drawn. Beyond this the fog hides it. */
const SIGHT = 95;
const MOST_GUARDS = 512;
/** Guards that are bursting at once, and how many seconds it takes. */
const MOST_BURSTING = 96;
const BURST = 0.45;
const STRIP_LENGTH = 40;

/** What the screen shows: the world, and how far it is on the way from one step to the next. */
export interface Moment {
  world: World;
  walked: number;
  crewX: number;
  /** From 0, at the last step but one, to 1, at the last. */
  between: number;
}

export class RunView {
  readonly group = new Group();
  readonly confetti = new Confetti();
  /** How hard the camera should shake just now, in metres. */
  shake = 0;
  private readonly crew = new Figures(crewFigure(), MOST_SHOWN, CREW_COLORS, 0.24);
  private readonly guards = new Figures(guardFigure(), MOST_GUARDS + MOST_BURSTING, [0xffffff], 0.4);
  private readonly shots = new Shots();
  private readonly gates = new GatePanels();
  private readonly boss = new Mesh(new BoxGeometry(BOSS_RADIUS * 2, 3.4, 1.5).translate(0, 1.7, 0), new MeshLambertMaterial({ color: BOSS }));
  private readonly strip = new Mesh(new PlaneGeometry(SLAM_HALF_WIDTH * 2, STRIP_LENGTH), new MeshBasicMaterial({ color: 0xff2e4d, transparent: true, depthWrite: false }));
  /** Where each member is drawn, on its way to its place in the crowd: sideways, forwards, size, and its throw. */
  private readonly members = new Float32Array(MOST_SHOWN * 4);
  private membersShown = 0;
  private threw = 0;
  /** Guards that are bursting: sideways, metres up the lane, seconds left, and place in their stride. */
  private readonly bursting = new Float32Array(MOST_BURSTING * 4);
  private nextBurst = 0;
  private time = 0;
  private flash = 0;
  private warned = 0;

  constructor() {
    this.strip.rotation.x = -Math.PI / 2;
    this.strip.position.set(0, 0.02, -STRIP_LENGTH / 2 + 8);
    this.group.add(this.crew.group, this.guards.group, this.shots.mesh, this.confetti.mesh, this.gates.group, this.boss, this.strip);
  }

  /** What is on screen, by name, for the debug overlay. */
  get counts(): Record<string, number> {
    return { crew: this.crew.count, guards: this.guards.count, shots: this.shots.count };
  }

  set shadows(on: boolean) {
    this.crew.shadows = on;
    this.guards.shadows = on;
  }

  /** Forgets the last run. */
  reset(): void {
    this.membersShown = 0;
    this.threw = 0;
    this.shake = 0;
    this.flash = 0;
    this.warned = 0;
    this.bursting.fill(0);
    this.confetti.clear();
  }

  /** Takes in what happened in the last step. */
  take({ events, happened }: World): void {
    for (let i = 0; i < happened; i++) {
      const { type, x, at, gate } = events[i];
      if (type === 'guardOut') this.burst(x, at, 6);
      else if (type === 'bump') this.burst(x, at, 4);
      else if (type === 'gateRaised' && gate) this.gates.bump(gate);
      else if (type === 'hit') this.flash = 1;
      else if (type === 'slam') this.shake = 0.35;
    }
  }

  draw(moment: Moment, seconds: number): void {
    const { world, walked } = moment;
    this.time += seconds;
    this.shake = Math.max(0, this.shake - seconds);
    this.flash = Math.max(0, this.flash - seconds * 12);
    this.drawCrew(moment, seconds);
    this.drawGuards(moment, seconds);
    this.drawShots(moment);
    this.drawBoss(world, walked, seconds);
    this.gates.draw(world, walked, seconds);
    this.confetti.draw(walked, seconds);
  }

  private burst(x: number, at: number, pieces: number): void {
    const b = this.nextBurst * 4;
    this.nextBurst = (this.nextBurst + 1) % MOST_BURSTING;
    this.bursting[b] = x;
    this.bursting[b + 1] = at;
    this.bursting[b + 2] = BURST;
    this.bursting[b + 3] = x * 7 + at;
    this.confetti.burst(x, at, pieces);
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
    const back = ((1 - between) * GUARD_SPEED) / STEPS_PER_SECOND;
    this.guards.begin();
    for (let i = 0; i < awake; i++) this.guards.put(guards[i].x, walked - guards[i].at - back, 1, time * 7 + guards[i].id * 2.3, 0.6);
    // Those further off stand and wait.
    for (let i = asleep; i < guards.length && guards[i].at - walked < SIGHT; i++) this.guards.put(guards[i].x, walked - guards[i].at, 1, 0, 0);
    for (let b = 0; b < bursting.length; b += 4) {
      if (bursting[b + 2] <= 0) continue;
      bursting[b + 2] -= seconds;
      this.guards.put(bursting[b], walked - bursting[b + 1], 1, bursting[b + 3], 0.6, 0, Math.min(1, 1 - bursting[b + 2] / BURST));
    }
    this.guards.end();
  }

  private drawShots({ world, walked, between }: Moment): void {
    const back = ((1 - between) * SHOT_SPEED) / STEPS_PER_SECOND;
    this.shots.begin();
    for (let i = 0; i < world.flying; i++) this.shots.put(world.shots[i].x, walked - world.shots[i].at + back);
    this.shots.end();
  }

  private drawBoss({ boss, phase }: World, walked: number, seconds: number): void {
    this.boss.visible = phase !== 'won' && boss.at - walked < SIGHT;
    this.boss.position.set(boss.x, Math.abs(Math.sin(this.time * 4)) * 0.12, walked - boss.at);
    (this.boss.material.emissive as Color).setScalar(phase === 'boss' ? this.flash * 0.12 : 0);

    this.strip.visible = phase === 'boss' && boss.target !== null;
    this.warned = this.strip.visible ? this.warned + seconds : 0;
    if (boss.target === null) return;
    this.strip.position.x = boss.target;
    // Fades in and then blinks faster, so it can be read without its colour too.
    const near = Math.min(1, this.warned / SLAM_WARNING);
    this.strip.material.opacity = 0.2 + 0.3 * near + 0.2 * near * Math.sin(this.warned * (12 + 22 * near));
  }
}
