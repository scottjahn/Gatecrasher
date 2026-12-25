/** Numbers for judging a build on a real phone. A tap switches between all of them and just the frame rate. */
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
}

export class DebugOverlay {
  private readonly button = document.createElement('button');
  private readonly frames = new FrameTimes();
  private readonly work = new FrameTimes();
  private open = false;
  private shownAt = -Infinity;

  constructor(parent: HTMLElement) {
    this.button.type = 'button';
    this.button.className = 'debug';
    this.button.setAttribute('aria-label', 'Debug numbers');
    this.button.addEventListener('click', () => {
      this.open = !this.open;
      this.shownAt = -Infinity;
    });
    parent.append(this.button);
  }

  /** `length` is the time since the last frame, `work` how much of it the game used. Both in milliseconds. */
  frame(now: number, length: number, work: number, report: () => FrameReport): void {
    this.frames.add(length);
    this.work.add(work);
    if (now - this.shownAt < REFRESH) return;
    this.shownAt = now;
    this.button.textContent = this.text(report());
  }

  private text({ tick, cost, counts, size }: FrameReport): string {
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
      `build ${__BUILD__}`,
    ].join('\n');
  }
}
