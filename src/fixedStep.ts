/** Turns uneven screen frames into even steps of the rules. */
export class FixedStep {
  private left = 0;
  private readonly length: number;
  private readonly most: number;

  /** `most` is how many steps one frame may run, so a slow device slows down instead of falling ever further behind. */
  constructor(stepsPerSecond: number, most = 5) {
    this.length = 1 / stepsPerSecond;
    this.most = most;
  }

  /** How many steps are due after a frame of this many seconds. */
  take(seconds: number): number {
    this.left += Math.max(0, seconds);
    // The small extra keeps a frame of exactly one step from being rounded down to none.
    const due = Math.floor(this.left / this.length + 1e-6);
    if (due > this.most) {
      // After a long gap, such as a locked phone, the lost time is dropped.
      this.left = 0;
      return this.most;
    }
    this.left = Math.max(0, this.left - due * this.length);
    return due;
  }

  /** How far the screen is between the last step and the next, from 0 to 1. */
  get between(): number {
    return Math.min(1, this.left / this.length);
  }
}
