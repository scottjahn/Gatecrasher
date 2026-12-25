/** Everything that moves in a run, as boxes. It reads the world it is given and never changes it. */
import { BoxGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry } from 'three';
import { forwards, shown, sideways } from '../sim/formation.ts';
import {
  BOSS_RADIUS,
  GUARD_SPEED,
  GUARD_WAKES,
  MOST_SHOWN,
  SHOT_SPEED,
  SLAM_HALF_WIDTH,
  SLAM_WARNING,
  STEPS_PER_SECOND,
} from '../sim/rules.ts';
import type { RunEvent, World } from '../sim/world.ts';
import { Confetti } from './confetti.ts';
import { Crowd } from './crowd.ts';
import { GatePanels } from './gatePanels.ts';

const CREW_COLORS = [0xffd23f, 0xffa94d, 0x4de1c1, 0xff8fab, 0x9bc1ff];
const GUARD = 0x2b2540;
const BOSS = 0xb03a2e;
/** How far up the lane anything is drawn. Beyond this the fog hides it. */
const SIGHT = 95;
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
  /** How hard the camera should shake just now, in metres. */
  shake = 0;
  private readonly crew = new Crowd(MOST_SHOWN, 0.36, 0.95, 0.3);
  private readonly guards = new Crowd(420, 0.6, 1.25, 0.42, GUARD);
  private readonly shots = new Crowd(320, 0.14, 0.14, 0.5, 0xfff6e0);
  private readonly confetti = new Confetti();
  private readonly gates = new GatePanels();
  private readonly boss = new Mesh(new BoxGeometry(BOSS_RADIUS * 2, 3.4, 1.5).translate(0, 1.7, 0), new MeshLambertMaterial({ color: BOSS }));
  private readonly strip = new Mesh(new PlaneGeometry(SLAM_HALF_WIDTH * 2, STRIP_LENGTH), new MeshBasicMaterial({ color: 0xff2e4d, transparent: true, depthWrite: false }));
  /** Where each member is drawn, on its way to its place in the crowd: sideways, forwards and size. */
  private readonly members = new Float32Array(MOST_SHOWN * 3);
  private membersShown = 0;
  private time = 0;
  private flash = 0;
  private warned = 0;

  constructor() {
    for (let i = 0; i < MOST_SHOWN; i++) this.crew.paint(i, CREW_COLORS[i % CREW_COLORS.length]);
    this.strip.rotation.x = -Math.PI / 2;
    this.strip.position.set(0, 0.02, -STRIP_LENGTH / 2 + 8);
    this.group.add(this.crew.mesh, this.guards.mesh, this.shots.mesh, this.confetti.crowd.mesh, this.gates.group, this.boss, this.strip);
  }

  /** What is on screen, by name, for the debug overlay. */
  get counts(): Record<string, number> {
    return { crew: this.crew.count, guards: this.guards.count, shots: this.shots.count };
  }

  /** Forgets the last run. */
  reset(): void {
    this.membersShown = 0;
    this.shake = 0;
    this.flash = 0;
    this.warned = 0;
  }

  take(events: RunEvent[]): void {
    for (const event of events) {
      if (event.type === 'guardOut') this.confetti.burst(event.x, event.at, 6);
      else if (event.type === 'bump') this.confetti.burst(event.x, event.at, 4);
      else if (event.type === 'gateRaised') this.gates.bump(event.gate);
      else if (event.type === 'hit') this.flash = 1;
      else if (event.type === 'slam') this.shake = 0.35;
    }
  }

  draw(moment: Moment, seconds: number): void {
    const { world, walked } = moment;
    this.time += seconds;
    this.shake = Math.max(0, this.shake - seconds);
    this.flash = Math.max(0, this.flash - seconds * 12);
    this.drawCrew(moment, seconds);
    this.drawGuards(moment);
    this.drawShots(moment);
    this.drawBoss(world, walked, seconds);
    this.gates.draw(world, walked, seconds);
    this.confetti.draw(walked, seconds);
  }

  private drawCrew({ world, crewX }: Moment, seconds: number): void {
    const { count } = world.crew;
    const { members, time } = this;
    const many = shown(count);
    const close = 1 - Math.exp(-10 * seconds);
    this.crew.begin();
    for (let i = 0; i < many; i++) {
      const m = i * 3;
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
      const hop = Math.abs(Math.sin(time * 9 + i * 1.7)) * 0.14;
      this.crew.put(crewX + members[m], hop, members[m + 1], members[m + 2]);
    }
    this.membersShown = many;
    this.crew.end();
  }

  private drawGuards({ world, walked, between }: Moment): void {
    const back = ((1 - between) * GUARD_SPEED) / STEPS_PER_SECOND;
    this.guards.begin();
    for (const { id, x, at } of world.guards) {
      const ahead = at - walked;
      if (ahead > SIGHT) continue;
      const awake = ahead < GUARD_WAKES;
      const hop = awake ? Math.abs(Math.sin(this.time * 7 + id * 2.3)) * 0.1 : 0;
      this.guards.put(x, hop, -(ahead + (awake ? back : 0)));
    }
    this.guards.end();
  }

  private drawShots({ world, walked, between }: Moment): void {
    const back = ((1 - between) * SHOT_SPEED) / STEPS_PER_SECOND;
    this.shots.begin();
    for (const { x, at } of world.shots) this.shots.put(x, 0.6, walked - at + back);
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
