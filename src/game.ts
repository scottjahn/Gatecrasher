/** Ties the rules, the screen and the player together, frame by frame. */
import { RunSound } from './audio/runSound.ts';
import { Speaker } from './audio/speaker.ts';
import { FixedStep } from './fixedStep.ts';
import { Steer } from './input/steering.ts';
import { LEVEL_IDS, LEVELS, onLevelChange } from './levels.ts';
import { levelParty, onceMore, type Party } from './parties.ts';
import { BackButton } from './platform/backButton.ts';
import { type Install, installed } from './platform/install.ts';
import { Progress } from './platform/progress.ts';
import { load, save } from './platform/saved.ts';
import { Settings } from './platform/settings.ts';
import { share } from './platform/share.ts';
import { stayAwake } from './platform/stayAwake.ts';
import { troubles } from './platform/troubles.ts';
import { Vibration } from './platform/vibration.ts';
import { LEADERS, type LeaderName } from './progress/leaders.ts';
import { isFair, settle, type Reward } from './progress/rewards.ts';
import { costOf, perksOf } from './progress/upgrades.ts';
import { starsIn } from './progress/save.ts';
import { nextLevel, timeToOffer } from './progress/way.ts';
import { HIGHEST, QUALITIES, QualityGovernor } from './quality.ts';
import { heightOf } from './render/people.ts';
import { RunView, type Moment } from './render/runView.ts';
import { Stage } from './render/stage.ts';
import { halfLength, steerLimit } from './sim/formation.ts';
import type { Level } from './sim/level.ts';
import { NO_PERKS, type Perks } from './sim/perks.ts';
import { BOSS_STOP, STEPS_PER_SECOND, type WeaponName } from './sim/rules.ts';
import { stressLevel } from './sim/stress.ts';
import { isOver, newWorld, startAt, step, type World } from './sim/world.ts';
import { DebugOverlay, type FrameReport } from './ui/debugOverlay.ts';
import { canBuy, Home, type PageName } from './ui/home.ts';
import { Hud } from './ui/hud.ts';
import { Menu } from './ui/menu.ts';
import { Result } from './ui/result.ts';
import { StressLog } from './ui/stressLog.ts';
import { StressPanel } from './ui/stressPanel.ts';
import { Title } from './ui/title.ts';
import { RESULT, RUN } from './words.ts';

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
  /** Whether the player wants less motion. */
  private calm = false;
  private readonly view = new RunView();
  private readonly hud: Hud;
  private readonly overlay: DebugOverlay;
  private readonly steer: Steer;
  private readonly stressPanel: StressPanel;
  private readonly title: Title;
  private readonly menu: Menu;
  private readonly home: Home;
  private readonly result: Result;
  private readonly progress = new Progress(() => this.home.open && this.home.draw());
  private portraits: Record<LeaderName, string> | null = null;
  private readonly speaker = new Speaker();
  private readonly runSound = new RunSound(this.speaker);
  private readonly vibration = new Vibration();
  private readonly install: Install;
  private readonly backButton = new BackButton(() => this.goBack());
  private readonly governor = new QualityGovernor(Number(load('quality') ?? HIGHEST));
  private steps = new FixedStep(STEPS_PER_SECOND);
  private levels = LEVELS;
  private party: Party = levelParty(LEVELS[0], LEVEL_IDS[0], 1);
  private from: Start | null = null;
  /** What the run that has just ended has brought. */
  private reward: Reward | null = null;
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
  private readonly moment: Moment = { world: this.world, walked: 0, crewX: 0, up: 0, between: 1 };

  /** Throws if the browser cannot draw in 3D. */
  constructor(root: HTMLElement, canvas: HTMLCanvasElement, install: Install) {
    this.root = root;
    this.install = install;
    this.stage = new Stage(canvas);
    this.stage.add(this.view.group);
    this.stage.prepare();
    this.steer = new Steer(canvas, () => this.stage.metre, () => this.takeHold());
    this.hud = new Hud(root);
    this.result = new Result(root, {
      again: () => this.restart(true),
      onward: () => this.open(this.number + 1),
      upgrades: () => this.goHome('upgrades'),
      map: () => this.goHome('map'),
      tell: () => this.tell(),
      install: () => this.install.ask(),
    });
    this.home = new Home(root, {
      save: () => this.progress.save,
      levels: () => ({ list: this.levels, ids: LEVEL_IDS }),
      play: (party) => this.start(party),
      buy: (name) => this.buy(name),
      lead: (name) => this.lead(name),
      portraits: () => (this.portraits ??= this.stage.portraits()),
    });
    this.stressPanel = new StressPanel(root, () => this.endStress(), () => this.restart(false));
    this.overlay = new DebugOverlay(root, () => this.startStress(STRESS_MINUTES), (index) => this.open(index));
    const settings = new Settings({
      music: (part) => (this.speaker.music = part),
      sounds: (part) => (this.speaker.effects = part),
      drag: (part) => (this.steer.sensitivity = part),
      vibration: (on) => (this.vibration.on = on),
      numbers: (on) => (this.overlay.shown = on),
      calm: (on) => {
        this.calm = on;
        root.classList.toggle('calm', on);
      },
    });
    settings.apply();
    this.menu = new Menu(root, settings, {
      opened: () => this.pause(),
      closed: () => this.goOn(),
      restart: () => this.restart(false),
      map: () => this.goHome('map'),
      save: () => this.progress.save,
      take: (save) => {
        this.progress.replace(save);
        this.goHome('map');
      },
      install: this.install,
      report: () => troubles.report(this.facts()),
    });
    this.title = new Title(root, () => this.arrive());
    this.listen();

    this.useQuality();
    const resize = () => this.stage.resize(root.clientWidth, root.clientHeight);
    new ResizeObserver(resize).observe(root);
    resize();
    this.open(nextLevel(this.progress.save, LEVEL_IDS));
    onLevelChange((levels) => this.changeLevels(levels));
    this.watchGraphics(canvas);
    // A call, a locked screen or another app stops the run until the player takes hold again.
    const interrupted = () => !this.stress && this.playing && this.play(false, RUN.goOn);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.speaker.sleep();
      else this.speaker.wake();
      if (document.hidden) interrupted();
    });
    // The game can still be in sight then, beside another window or under one.
    window.addEventListener('blur', interrupted);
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

  /** After the title. A new player starts at once, and everyone else comes to the map. */
  private arrive(): void {
    if (Object.keys(this.progress.save.levels).length) this.goHome('map');
  }

  private goHome(page: PageName): void {
    this.play(false, '');
    this.result.hide();
    this.root.classList.add('at-home');
    this.menu.idle = true;
    this.home.show(page);
  }

  /** What the back button of a phone does: one step out of wherever the player is. From the map it leaves the game. */
  private goBack(): void {
    if (this.stress) this.endStress();
    else if (this.root.classList.contains('stressing')) this.restart(false);
    else if (this.menu.open) this.menu.close();
    else if (this.home.open || isOver(this.world) || !this.world.tick) this.goHome('map');
    else this.menu.show();
  }

  private leaveHome(): void {
    this.home.close();
    this.root.classList.remove('at-home');
    this.menu.idle = false;
  }

  private buy(name: Parameters<typeof costOf>[0]): void {
    const { save } = this.progress;
    const cost = costOf(name, save.upgrades);
    if (cost === null || cost > save.coins) return;
    save.coins -= cost;
    save.upgrades[name] += 1;
    this.progress.keep();
    this.speaker.play('crate');
  }

  private lead(name: LeaderName): void {
    this.progress.save.leader = name;
    this.progress.keep();
  }

  /** What the player can send to a friend after a party that is the same for everyone. */
  private async tell(): Promise<string> {
    const { stars, best } = this.progress.save[this.party.occasion.kind === 'weekly' ? 'weekly' : 'daily'];
    const how = await share(RESULT.brag(this.party.heading, best, stars));
    return how === 'copied' ? RESULT.copied : how === 'shared' ? RESULT.sent : RESULT.tell;
  }

  /** For the menu. Says whether there is a run to go on with. */
  private pause(): boolean {
    if (isOver(this.world) || this.home.open) return false;
    this.play(false, '');
    return this.world.tick > 0;
  }

  private goOn(): void {
    if (!isOver(this.world) && !this.home.open) this.play(false, this.world.tick ? RUN.goOn : undefined);
  }

  /** The place in the list of the level that is played, or of the first one at any other party. */
  private get number(): number {
    const { occasion } = this.party;
    return occasion.kind === 'level' ? occasion.number - 1 : 0;
  }

  /** Lays out a level by its place in the list, which starts when the player takes hold. */
  open(number: number, from: Start | null = null): void {
    const i = Math.min(this.levels.length - 1, Math.max(0, Math.round(number) || 0));
    this.start(levelParty(this.levels[i], LEVEL_IDS[i], i + 1), from);
  }

  private start(party: Party, from: Start | null = null): void {
    this.party = party;
    this.from = from;
    this.overlay.list(this.levels.map(({ name }) => name), this.number);
    this.lay();
    this.play(false);
  }

  /** Only while working on levels: starts again with what has just been saved. */
  private changeLevels(levels: Level[]): void {
    this.levels = levels;
    if (!this.stress && this.party.occasion.kind === 'level') this.open(this.number, this.from);
  }

  /** The hardest thing the game can ask of a device, followed by a report. */
  startStress(minutes: number): void {
    if (this.stress) return;
    const level = stressLevel(minutes);
    this.begin(newWorld(level, 1), { ...this.party, level });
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

  private begin(world: World, party: Party): void {
    this.leaveHome();
    this.result.hide();
    this.world = world;
    this.reward = null;
    this.walkedBefore = world.walked;
    this.crewBefore = this.sinceEnd = 0;
    this.steps = new FixedStep(STEPS_PER_SECOND);
    this.view.reset(world, party.level.world, this.stage.build(party.level.world, party.level.boss.at));
    this.steer.reset();
    this.runSound.reset();
    this.hud.start(party, this.progress.save.endless);
    this.stressPanel.hide();
    this.root.classList.remove('stressing');
  }

  /** The same party once more. */
  private restart(atOnce: boolean): void {
    this.party = onceMore(this.party);
    this.lay();
    this.play(atOnce);
  }

  private lay(): void {
    const { party, from } = this;
    const { upgrades, leader } = this.progress.save;
    const perks: Readonly<Perks> = isFair(party.occasion) ? NO_PERKS : perksOf(upgrades, LEADERS[leader].perks);
    const world = newWorld(party.level, party.seed, perks);
    if (from) startAt(world, from.at, from.crew, from.weapon);
    this.view.leader = leader;
    this.begin(world, party);
  }

  /** Writes down what the run has brought, at once, in case the game is closed now. */
  private settle(): void {
    const { world, party, from, progress } = this;
    if (from || this.stress) return;
    const { phase, crew, walked, knockedOut, boss } = world;
    const outcome = { won: phase === 'won', crew: crew.count, walked, way: Math.min(1, walked / (boss.at - BOSS_STOP)), beaten: knockedOut };
    this.reward = settle(progress.save, party.occasion, outcome, party.level.stars);
    progress.keep();
  }

  private showResult(): void {
    const { world, party, reward, hud } = this;
    hud.finish();
    this.result.show({
      world,
      kind: party.occasion.kind,
      reward,
      biggest: hud.biggest,
      goals: party.level.stars,
      tip: party.level.tip,
      more: party.occasion.kind === 'level' && this.number < this.levels.length - 1,
      rich: canBuy(this.progress.save),
      install: reward && party.occasion.kind === 'level' && timeToOffer(this.progress.save, LEVEL_IDS, reward) ? this.install.way : null,
    });
  }

  private takeHold(): void {
    if (this.title.open || this.home.open) {
      this.title.enter();
      return;
    }
    this.menu.close();
    if (!isOver(this.world) && !this.graphicsLost && !this.stress && !this.root.classList.contains('stressing')) this.play(true);
  }

  private play(on: boolean, hint = RUN.steer): void {
    if (on !== this.playing && !this.stress) troubles.underway(on ? this.party.heading : '');
    this.playing = on;
    this.hud.wait(on ? null : hint);
  }

  /** Android takes the graphics away from apps in the background, and mostly gives them back. */
  private watchGraphics(canvas: HTMLCanvasElement): void {
    let patience = 0;
    canvas.addEventListener('webglcontextlost', () => {
      this.graphicsLost = true;
      if (!isOver(this.world)) this.play(false, RUN.moment);
      const wait = () => {
        // Nothing comes back while the game is out of sight, so that time does not count.
        if (document.hidden) patience = window.setTimeout(wait, 1000);
        else this.hud.wait(RUN.noPicture);
      };
      patience = window.setTimeout(wait, GRAPHICS_PATIENCE * 1000);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.graphicsLost = false;
      clearTimeout(patience);
      // Any that were taken in the meantime are blank.
      this.portraits = null;
      if (this.home.open) this.home.draw();
      if (this.stress) this.play(true);
      else if (!isOver(this.world)) this.play(false, this.world.tick ? RUN.goOn : undefined);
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
      if (!isOver(world)) continue;
      this.settle();
      this.play(false, '');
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
    this.backButton.wanted = !this.title.open && (this.menu.open || !this.home.atMap);
    if (this.playing) {
      this.judge(length);
      this.advance(length / 1000);
    } else if (isOver(world) && !this.home.open && this.sinceEnd < LOOK_AT_THE_END) {
      this.sinceEnd += seconds;
      if (this.sinceEnd >= LOOK_AT_THE_END) this.showResult();
    }

    const between = this.playing ? this.steps.between : 1;
    moment.world = world;
    moment.between = between;
    moment.walked = this.walkedBefore + (world.walked - this.walkedBefore) * between;
    moment.crewX = this.crewBefore + (world.crew.x - this.crewBefore) * between;
    const { air, flight } = world.crew;
    // Time stands still once a run is over, but nobody hangs in the air.
    moment.up = air > 0 ? heightOf(air + (1 - between) / STEPS_PER_SECOND - this.sinceEnd, flight) : 0;
    this.runSound.draw(world, this.playing);
    // Nothing of the lane can be seen from there, so the device can rest.
    if (this.home.open) {
      this.overlay.frame(now, length, performance.now() - began, this.report);
      return;
    }
    view.draw(moment, seconds);
    if (world.phase === 'won') stage.door = Math.min(1, this.sinceEnd * 1.6);
    stage.draw(moment.walked, this.calm ? 0 : view.shake, seconds);
    hud.draw(world, stage.onScreen(moment.crewX, 1.5 + moment.up, -halfLength(world.crew.count)));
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

  /** What helps to find out why something has gone wrong. */
  private facts(): string[] {
    const { save } = this.progress;
    const { tick, phase, crew } = this.world;
    return [
      `${this.size()}, ${this.stage.chip}, quality ${QUALITIES[this.governor.level].name}`,
      `${installed() ? 'installed' : 'in the browser'}, ${navigator.serviceWorker?.controller ? 'on the device' : 'not on the device'}, ${navigator.onLine ? 'online' : 'offline'}`,
      `${starsIn(save)} stars, ${save.coins} coins, ${Object.keys(save.levels).length} levels won, led by ${save.leader}`,
      `Last: ${this.party.heading}, step ${tick}, crew ${crew.count}, ${phase}`,
    ];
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
