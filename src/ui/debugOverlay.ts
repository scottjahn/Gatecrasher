/**
 * Numbers for judging a build on a real phone, switched on with the version in the menu. A tap switches between all of
 * them and just the frame rate.
 */
import type { DrawCost } from '../render/stage.ts';
import { FrameTimes } from './frameTimes.ts';

/** Milliseconds between updates of the text. Any faster and it cannot be read. */
const REFRESH = 500;

export interface FrameReport {
  tick: number;
  cost: DrawCost;
  counts: Record<string, number>;
  /** Screen size in CSS pixels, and how many real pixels each one gets. */
  size: string;
  quality: string;
}

export class DebugOverlay {
  private readonly button = document.createElement('button');
  private readonly stress = document.createElement('button');
  private readonly levels = document.createElement('select');
  private readonly tools = document.createElement('div');
  private readonly frames = new FrameTimes();
  private readonly work = new FrameTimes();
  private open = false;
  private shownAt = -Infinity;

  /** `pick` starts the level at this place in the list. */
  constructor(parent: HTMLElement, startStress: () => void, pick: (index: number) => void) {
    this.button.type = 'button';
    this.button.className = 'debug';
    this.button.setAttribute('aria-label', 'Debug numbers');
    this.button.addEventListener('click', () => this.toggle());
    this.stress.type = 'button';
    this.stress.textContent = 'Stress test, 15 min';
    this.stress.addEventListener('click', () => {
      this.toggle();
      startStress();
    });
    this.levels.setAttribute('aria-label', 'Level');
    this.levels.addEventListener('change', () => {
      this.toggle();
      pick(this.levels.selectedIndex);
    });
    this.tools.className = 'debug-tools';
    this.tools.hidden = true;
    this.tools.append(this.levels, this.stress);
    parent.append(this.button, this.tools);
  }

  /** Whether any of this is on screen. The menu switches it on. */
  set shown(on: boolean) {
    this.button.hidden = !on;
    if (this.open) this.toggle();
  }

  private toggle(): void {
    this.open = !this.open;
    this.tools.hidden = !this.open;
    this.shownAt = -Infinity;
  }

  /** Fills the list of levels. */
  list(names: string[], now: number): void {
    this.levels.replaceChildren(...names.map((name, i) => new Option(`${i + 1}. ${name}`)));
    this.levels.selectedIndex = now;
  }

  /** `length` is the time since the last frame, `work` how much of it the game used. Both in milliseconds. */
  frame(now: number, length: number, work: number, report: () => FrameReport): void {
    this.frames.add(length);
    this.work.add(work);
    if (now - this.shownAt < REFRESH) return;
    this.shownAt = now;
    this.button.textContent = this.text(report());
  }

  private text({ tick, cost, counts, size, quality }: FrameReport): string {
    const { average, worst } = this.frames;
    const fps = `${average ? Math.round(1000 / average) : 0} fps`;
    if (!this.open) return fps;
    return [
      fps,
      `frame ${average.toFixed(1)} ms, worst ${worst.toFixed(1)}`,
      `work ${this.work.average.toFixed(1)} ms, worst ${this.work.worst.toFixed(1)}`,
      `draw calls ${cost.calls}, triangles ${cost.triangles}`,
      ...Object.entries(counts).map(([name, count]) => `${name} ${count}`),
      `step ${tick}`,
      size,
      `quality ${quality}`,
      `build ${__BUILD__}`,
    ].join('\n');
  }
}
