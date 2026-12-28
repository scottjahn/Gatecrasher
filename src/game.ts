/** Ties the rules, the screen and the player together, frame by frame. */
import { RunSound } from './audio/runSound.ts';
import { Speaker } from './audio/speaker.ts';
import { FixedStep } from './fixedStep.ts';
import { Steer } from './input/steering.ts';
import { LEVELS, onLevelChange } from './levels.ts';
import { load, save } from './platform/saved.ts';
import { Settings } from './platform/settings.ts';
import { stayAwake } from './platform/stayAwake.ts';
import { Vibration } from './platform/vibration.ts';
import { HIGHEST, QUALITIES, QualityGovernor } from './quality.ts';
import { RunView, type Moment } from './render/runView.ts';
import { Stage } from './render/stage.ts';
import { halfLength, steerLimit } from './sim/formation.ts';
import type { Level } from './sim/level.ts';
import { STEPS_PER_SECOND, type WeaponName } from './sim/rules.ts';
import { stressLevel } from './sim/stress.ts';
import { isOver, newWorld, startAt, step, type World } from './sim/world.ts';
import { DebugOverlay, type FrameReport } from './ui/debugOverlay.ts';
import { Hud } from './ui/hud.ts';
import { Menu } from './ui/menu.ts';
import { StressLog } from './ui/stressLog.ts';
import { StressPanel } from './ui/stressPanel.ts';
import { Title } from './ui/title.ts';

/** Seconds between the end of a run and its result, to see what happened. */
const LOOK_AT_THE_END = 1.4;
/** Seconds a lost picture may take to come back before the player is offered another way out. */
const GRAPHICS_PATIENCE = 5;
/** Seconds at the start of a stress test that do not count, while everything is loaded for the first time. */
const WARM_UP = 3;
/** Minutes, long enough for a phone to get as hot as it will. */
const STRESS_MINUTES = 15;

/** Part of the way up the lane of a level, for trying out one spot of it. */
export interface Start {
  at: number;
  crew: number;
  weapon: WeaponName;
}

interface StressTest {
  warmUp: number;
  log: StressLog;
  minutes: number;
  letSleep: () => void;
}

export class Game {
  private readonly root: HTMLElement;
  private readonly stage: Stage;
  /** Whether the device asks for less motion. */
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly view = new RunView();
  private readonly hud: Hud;
  private readonly overlay: DebugOverlay;
  private readonly steer: Steer;
  private readonly stressPanel: StressPanel;
  private readonly title: Title;
  private readonly menu: Menu;
  private readonly speaker = new Speaker();
  private readonly runSound = new RunSound(this.speaker);
  private readonly vibration = new Vibration();
  private readonly governor = new QualityGovernor(Number(load('quality') ?? HIGHEST));
  private steps = new FixedStep(STEPS_PER_SECOND);
  private levels = LEVELS;
  /** The level being played, as a place in the list. */
  private number = 0;
  private from: Start | null = null;
  private world: World = newWorld(LEVELS[0], Date.now());
  /** Where things were one step ago, to draw the moments in between. */
  private walkedBefore = 0;
  private crewBefore = 0;
  private playing = false;
  private sinceEnd = 0;
  private stress: StressTest | null = null;
  private graphicsLost = false;
  private last = performance.now();
  /** Filled in anew for every frame. */
  private readonly moment: Moment = { world: this.world, walked: 0, crewX: 0, between: 1 };

  /** Throws if the browser cannot draw in 3D. */
  constructor(root: HTMLElement, canvas: HTMLCanvasElement) {
    this.root = root;
    this.stage = new Stage(canvas);
    this.stage.add(this.view.group);
    this.stage.prepare();
    this.steer = new Steer(canvas, () => this.stage.metre, () => this.takeHold());
    this.hud = new Hud(root, () => this.restart(true), () => this.open(this.number + 1));
    this.stressPanel = new StressPanel(root, () => this.endStress(), () => this.restart(false));
    this.overlay = new DebugOverlay(root, () => this.startStress(STRESS_MINUTES), (index) => this.open(index));
    const settings = new Settings((choice, on) => {
      if (choice === 'music') this.speaker.music = on;
      else if (choice === 'sounds') this.speaker.effects = on;
      else if (choice === 'vibration') this.vibration.on = on;
      else this.overlay.shown = on;
    });
    settings.apply();
    this.menu = new Menu(root, settings, () => this.pause(), () => this.goOn(), () => this.restart(false));
    this.title = new Title(root, () => {});
    this.listen();

    this.useQuality();
    const resize = () => this.stage.resize(root.clientWidth, root.clientHeight);
    new ResizeObserver(resize).observe(root);
    resize();
    this.open(Number(load('level') ?? 0));
    onLevelChange((levels) => this.changeLevels(levels));
    this.watchGraphics(canvas);
    // A call or another app stops the run until the player takes hold again.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.speaker.sleep();
      else this.speaker.wake();
      if (document.hidden && !this.stress && this.playing) this.play(false, 'Drag to go on');
    });
    requestAnimationFrame(this.frame);
  }

  /** Goes straight to the level, for links that open one. */
  skipTitle(): void {
    this.title.close();
  }

  /** Browsers allow sound from the first tap on. For fingers that is when they let go. */
  private listen(): void {
    for (const type of ['pointerdown', 'pointerup', 'keydown'] as const) window.addEventListener(type, () => this.speaker.wake(), { passive: true });
    this.root.addEventListener('click', ({ target }) => {
      if (target instanceof Element && target.closest('button')) this.speaker.play('tap');
    });
  }

  /** For the menu. Says whether there is a run to go on with. */
  private pause(): boolean {
    if (isOver(this.world)) return false;
    this.play(false, '');
    return this.world.tick > 0;
  }

  private goOn(): void {
    if (!isOver(this.world)) this.play(false, this.world.tick ? 'Drag to go on' : undefined);
  }

  /** Lays out a level, which starts when the player takes hold. */
  open(number: number, from: Start | null = null): void {
    this.number = Math.min(this.levels.length - 1, Math.max(0, Math.round(number) || 0));
    this.from = from;
    save('level', String(this.number));
    this.overlay.list(this.levels.map(({ name }) => name), this.number);
    this.restart(false);
  }

  /** Only while working on levels: starts again with what has just been saved. */
  private changeLevels(levels: Level[]): void {
    this.levels = levels;
    if (!this.stress) this.open(this.number, this.from);
  }

  /** The hardest thing the game can ask of a device, followed by a report. */
  startStress(minutes: number): void {
    if (this.stress) return;
    const level = stressLevel(minutes);
    this.begin(newWorld(level, 1), level);
    this.stress = { warmUp: WARM_UP, log: new StressLog(), minutes, letSleep: stayAwake() };
    this.root.classList.add('stressing');
    this.play(true);
  }

  private endStress(): void {
    const { stress } = this;
    if (!stress) return;
    const { log } = stress;
    log.close();
    stress.letSleep();
    this.stress = null;
    this.play(false, '');
    const whole = log.elapsed >= stress.minutes * 60_000 - 1000;
    const report = [
      `Gatecrasher stress test, build ${__BUILD__}`,
      `${this.size()}, ${this.stage.chip}`,
      navigator.userAgent,
      `${(log.elapsed / 60_000).toFixed(1)} of ${stress.minutes} minutes${log.pauses ? `, ${log.pauses} pauses` : ''}`,
      '',
      'min   fps  slow worst  quality',
      ...log.lines(QUALITIES.map(({ name }) => name)),
    ].join('\n');
    this.stressPanel.finish(!whole ? 'Stopped early' : log.passed ? 'It holds up!' : 'Too slow', report);
  }

  private begin(world: World, level: Level): void {
    this.world = world;
    this.walkedBefore = world.walked;
    this.crewBefore = this.sinceEnd = 0;
    this.steps = new FixedStep(STEPS_PER_SECOND);
    this.view.reset(world, this.stage.build(level.boss.at));
    this.steer.reset();
    this.runSound.reset();
    this.hud.start(level, this.number + 1);
    this.stressPanel.hide();
    this.root.classList.remove('stressing');
  }

  private restart(atOnce: boolean): void {
    const level = this.levels[this.number];
    const world = newWorld(level, Date.now());
    if (this.from) startAt(world, this.from.at, this.from.crew, this.from.weapon);
    this.begin(world, level);
    this.play(atOnce);
  }

  private takeHold(): void {
    if (this.title.open) {
      this.title.close();
      return;
    }
    this.menu.close();
    if (!isOver(this.world) && !this.graphicsLost && !this.stress && !this.root.classList.contains('stressing')) this.play(true);
  }

  private play(on: boolean, hint = 'Drag to steer'): void {
    this.playing = on;
    // The offer of a new version stays out of the way until the run is over.
    this.root.classList.toggle('playing', on);
    this.hud.wait(on ? null : hint);
  }

  /** Android takes the graphics away from apps in the background, and mostly gives them back. */
  private watchGraphics(canvas: HTMLCanvasElement): void {
    let patience = 0;
    canvas.addEventListener('webglcontextlost', () => {
      this.graphicsLost = true;
      if (!isOver(this.world)) this.play(false, 'One moment…');
      const wait = () => {
        // Nothing comes back while the game is out of sight, so that time does not count.
        if (document.hidden) patience = window.setTimeout(wait, 1000);
        else this.hud.wait('The picture is gone. Close the game and open it again.');
      };
      patience = window.setTimeout(wait, GRAPHICS_PATIENCE * 1000);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.graphicsLost = false;
      clearTimeout(patience);
      if (this.stress) this.play(true);
      else if (!isOver(this.world)) this.play(false, this.world.tick ? 'Drag to go on' : undefined);
    });
  }

  private useQuality(): void {
    const { pixels, shadows, confetti, guests } = QUALITIES[this.governor.level];
    this.stage.limitPixels(pixels);
    this.view.shadows = shadows;
    this.view.confetti.amount = confetti;
    this.view.guests = guests;
  }

  private advance(seconds: number): void {
    const { world, hud, view, steer } = this;
    for (let due = this.steps.take(seconds); due > 0 && this.playing; due--) {
      this.walkedBefore = world.walked;
      this.crewBefore = world.crew.x;
      const x = steer.next(1 / STEPS_PER_SECOND, steerLimit(world.crew.count));
      this.steering.x = this.stress ? Math.sin(world.tick / 90) * 1.4 : x;
      step(world, this.steering);
      view.take(world);
      this.runSound.take(world);
      if (!this.stress) {
        hud.take(world);
        this.vibration.take(world);
      }
      if (isOver(world)) this.play(false, '');
    }
  }
  private readonly steering = { x: 0 };

  private readonly frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    const began = performance.now();
    // The first frame can carry a time from just before the page was ready.
    const length = Math.max(0, now - this.last);
    this.last = now;
    // A long gap, such as a locked phone, is not made up for on screen either.
    const seconds = Math.min(0.1, length / 1000);
    const { world, stage, view, hud, stress, moment } = this;
    if (this.playing) {
      this.judge(length);
      this.advance(length / 1000);
    } else if (isOver(world) && this.sinceEnd < LOOK_AT_THE_END) {
      this.sinceEnd += seconds;
      if (this.sinceEnd >= LOOK_AT_THE_END) hud.finish(world, this.number === this.levels.length - 1);
    }

    const between = this.playing ? this.steps.between : 1;
    moment.world = world;
    moment.between = between;
    moment.walked = this.walkedBefore + (world.walked - this.walkedBefore) * between;
    moment.crewX = this.crewBefore + (world.crew.x - this.crewBefore) * between;
    this.runSound.draw(world, this.playing);
    view.draw(moment, seconds);
    if (world.phase === 'won') stage.door = Math.min(1, this.sinceEnd * 1.6);
    stage.draw(moment.walked, this.calm.matches ? 0 : view.shake, seconds);
    hud.draw(world, stage.onScreen(moment.crewX, 1.5, -halfLength(world.crew.count)));
    if (stress) {
      const left = stress.minutes * 60 - stress.log.elapsed / 1000;
      if (left > 0) this.stressPanel.running(left);
      else this.endStress();
    }
    this.overlay.frame(now, length, performance.now() - began, this.report);
  };

  /** Draws less or more, depending on how long frames take. */
  private judge(length: number): void {
    const { stress } = this;
    if (stress && stress.warmUp > 0) stress.warmUp -= length / 1000;
    else stress?.log.frame(length, this.governor.level);
    if (!this.governor.frame(length)) return;
    this.useQuality();
    save('quality', String(this.governor.level));
  }

  private size(): string {
    return `${this.root.clientWidth} x ${this.root.clientHeight} at ${this.stage.pixelRatio.toFixed(2)}`;
  }

  private readonly report = (): FrameReport => ({
    tick: this.world.tick,
    cost: this.stage.cost,
    counts: this.view.counts,
    size: this.size(),
    quality: QUALITIES[this.governor.level].name,
  });
}
