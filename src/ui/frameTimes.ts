/** The last couple of seconds of frame lengths. It reuses its one list, so measuring costs nothing. */
export class FrameTimes {
  private readonly times: Float32Array;
  private next = 0;
  private filled = 0;

  constructor(size = 120) {
    this.times = new Float32Array(size);
  }

  add(milliseconds: number): void {
    this.times[this.next] = milliseconds;
    this.next = (this.next + 1) % this.times.length;
    this.filled = Math.min(this.filled + 1, this.times.length);
  }

  get average(): number {
    let sum = 0;
    for (let i = 0; i < this.filled; i++) sum += this.times[i];
    return this.filled ? sum / this.filled : 0;
  }

  get worst(): number {
    let worst = 0;
    for (let i = 0; i < this.filled; i++) worst = Math.max(worst, this.times[i]);
    return worst;
  }
}
