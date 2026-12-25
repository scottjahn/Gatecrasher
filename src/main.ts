import './style.css';
import { FixedStep } from './fixedStep.ts';
import { keepOnDevice } from './platform/offline.ts';
import { Stage } from './render/stage.ts';
import { newWorld, step, STEPS_PER_SECOND } from './sim/world.ts';
import { DebugOverlay } from './ui/debugOverlay.ts';
import { offerUpdate } from './ui/updateButton.ts';

const game = document.querySelector<HTMLElement>('#game')!;
const canvas = document.querySelector<HTMLCanvasElement>('#stage')!;

function start(): void {
  const stage = new Stage(canvas);
  const overlay = new DebugOverlay(game);
  const world = newWorld();
  const steps = new FixedStep(STEPS_PER_SECOND);
  let before = world.walked;
  let last = performance.now();

  const resize = () => stage.resize(game.clientWidth, game.clientHeight);
  new ResizeObserver(resize).observe(game);
  resize();

  const report = () => ({
    tick: world.tick,
    cost: stage.cost,
    counts: stage.counts,
    size: `${game.clientWidth} x ${game.clientHeight} at ${stage.pixelRatio.toFixed(2)}`,
  });

  function frame(now: number): void {
    requestAnimationFrame(frame);
    const began = performance.now();
    const length = now - last;
    last = now;
    for (let due = steps.take(length / 1000); due > 0; due--) {
      before = world.walked;
      step(world);
    }
    stage.draw(before + (world.walked - before) * steps.between);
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
