/** Keeps the score of a stress test, minute by minute, so that a phone slowing down from heat shows. */

export interface Minute {
  /** Average frames a second, and in its slowest second. */
  average: number;
  slowest: number;
  /** The longest frame, in milliseconds. */
  worst: number;
  /** The lowest quality drawn in it. */
  quality: number;
}

/** From the performance targets in `docs/MILESTONES.md`. The average may miss a frame now and then. */
const AVERAGE = 58;
const SLOWEST = 45;
/** Longer gaps are a phone call or a locked screen, not a slow frame. */
const PAUSE = 1000;

export class StressLog {
  readonly minutes: Minute[] = [];
  pauses = 0;
  /** Milliseconds measured. */
  elapsed = 0;
  private minute = { time: 0, frames: 0, slowest: Infinity, worst: 0, quality: Infinity };
  private second = { time: 0, frames: 0 };

  frame(milliseconds: number, quality: number): void {
    if (milliseconds > PAUSE) {
      this.pauses += 1;
      return;
    }
    const { minute, second } = this;
    this.elapsed += milliseconds;
    second.time += milliseconds;
    second.frames += 1;
    minute.time += milliseconds;
    minute.frames += 1;
    minute.worst = Math.max(minute.worst, milliseconds);
    minute.quality = Math.min(minute.quality, quality);
    if (second.time >= 1000) {
      minute.slowest = Math.min(minute.slowest, (1000 * second.frames) / second.time);
      second.time = second.frames = 0;
    }
    if (minute.time >= 60_000) this.close();
  }

  /** Ends the minute under way, if enough of it was measured to say something. */
  close(): void {
    const { minute } = this;
    if (minute.time >= 5000) {
      const { time, frames, slowest, worst, quality } = minute;
      this.minutes.push({ average: (1000 * frames) / time, slowest, worst, quality });
    }
    this.minute = { time: 0, frames: 0, slowest: Infinity, worst: 0, quality: Infinity };
  }

  get passed(): boolean {
    return this.minutes.length > 0 && this.minutes.every(({ average, slowest }) => average >= AVERAGE && slowest >= SLOWEST);
  }

  /** `names` are the names of the quality levels. */
  lines(names: string[]): string[] {
    return this.minutes.map(({ average, slowest, worst, quality }, i) => {
      const numbers = [average.toFixed(1), slowest.toFixed(1), worst.toFixed(0)].map((text) => text.padStart(5)).join(' ');
      return `${String(i + 1).padStart(3)} ${numbers}  ${names[quality]}`;
    });
  }
}
