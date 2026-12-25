import './style.css';
import { FixedStep } from './fixedStep.ts';
import { Steer } from './input/steering.ts';
import { keepOnDevice } from './platform/offline.ts';
import { RunView } from './render/runView.ts';
import { Stage } from './render/stage.ts';
import { footprint, steerLimit } from './sim/formation.ts';
import { FIRST_RUN } from './sim/level.ts';
import { STEPS_PER_SECOND } from './sim/rules.ts';
import { isOver, newWorld, step } from './sim/world.ts';
import { DebugOverlay } from './ui/debugOverlay.ts';
import { Hud } from './ui/hud.ts';
import { offerUpdate } from './ui/updateButton.ts';

const game = document.querySelector<HTMLElement>('#game')!;
const canvas = document.querySelector<HTMLCanvasElement>('#stage')!;

/** Seconds between the end of a run and its result, to see what happened. */
const LOOK_AT_THE_END = 0.8;

function start(): void {
  const stage = new Stage(canvas);
  const view = new RunView();
  stage.add(view.group);
  const steps = new FixedStep(STEPS_PER_SECOND);

  let world = newWorld(FIRST_RUN, Date.now());
  let walkedBefore = 0;
  let crewBefore = 0;
  let playing = false;
  let sinceEnd = 0;
  let last = performance.now();

  const steer = new Steer(canvas, () => stage.metre, () => !isOver(world) && play(true));
  const hud = new Hud(game, () => {
    world = newWorld(FIRST_RUN, Date.now());
    walkedBefore = crewBefore = sinceEnd = 0;
    view.reset();
    steer.reset();
    hud.start();
    play(true);
  });
  const overlay = new DebugOverlay(game);

  function play(on: boolean, hint = 'Drag to steer'): void {
    playing = on;
    // The offer of a new version stays out of the way until the run is over.
    game.classList.toggle('playing', on);
    hud.wait(on ? null : hint);
  }
  play(false);

  const resize = () => stage.resize(game.clientWidth, game.clientHeight);
  new ResizeObserver(resize).observe(game);
  resize();

  // A call or another app stops the run until the player takes hold again.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing && !isOver(world)) play(false, 'Drag to go on');
  });

  const report = () => ({
    tick: world.tick,
    cost: stage.cost,
    counts: view.counts,
    size: `${game.clientWidth} x ${game.clientHeight} at ${stage.pixelRatio.toFixed(2)}`,
  });

  function advance(seconds: number): void {
    for (let due = steps.take(seconds); due > 0 && playing; due--) {
      walkedBefore = world.walked;
      crewBefore = world.crew.x;
      step(world, { x: steer.next(1 / STEPS_PER_SECOND, steerLimit(world.crew.count)) });
      view.take(world.events);
      hud.take(world.events);
      if (isOver(world)) play(false, '');
    }
  }

  function frame(now: number): void {
    requestAnimationFrame(frame);
    const began = performance.now();
    // The first frame can carry a time from just before the page was ready.
    const length = Math.max(0, now - last);
    last = now;
    // A long gap, such as a locked phone, is not made up for on screen either.
    const seconds = Math.min(0.1, length / 1000);
    if (playing) {
      advance(length / 1000);
    } else if (isOver(world) && sinceEnd < LOOK_AT_THE_END) {
      sinceEnd += seconds;
      if (sinceEnd >= LOOK_AT_THE_END) hud.finish(world);
    }

    const between = playing ? steps.between : 1;
    const walked = walkedBefore + (world.walked - walkedBefore) * between;
    const crewX = crewBefore + (world.crew.x - crewBefore) * between;
    view.draw({ world, walked, crewX, between }, seconds);
    stage.draw(walked, view.shake);
    hud.draw(world, stage.onScreen(crewX, 1.5, -footprint(world.crew.count).halfLength));
    overlay.frame(now, length, performance.now() - began, report);
  }
  requestAnimationFrame(frame);
}

try {
  start();
} catch (error) {
  console.error(error);
  const message = document.createElement('p');
  message.className = 'sorry';
  message.textContent = 'Gatecrasher needs 3D graphics (WebGL), and this browser has them switched off or missing.';
  game.append(message);
}

// The dev server has no offline copy to keep.
if (import.meta.env.PROD) void keepOnDevice((update) => offerUpdate(game, update));
