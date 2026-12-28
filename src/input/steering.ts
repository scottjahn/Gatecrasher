/** Where the player wants the crew: dragging from anywhere on the screen, or the arrow keys and A and D. */

/** The crew moves a little further than the finger, so a thumb reaches both sides of the lane. */
const REACH = 1.3;
/** How many times as far it goes at the end of the slider as in the middle. */
const MOST_REACH = 1.8;
/** Metres a second with the keys. */
const KEY_SPEED = 9;
const KEYS: Record<string, number> = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };

export class Steer {
  private x = 0;
  private reach = REACH;
  private finger: { id: number; x: number } | null = null;
  private readonly held = new Set<string>();

  /** `metre` gives the pixels in a metre beside the crew. `begin` is called whenever the player takes hold. */
  constructor(surface: HTMLElement, metre: () => number, begin: () => void) {
    surface.addEventListener('pointerdown', (event) => {
      if (this.finger || event.button !== 0) return;
      surface.setPointerCapture(event.pointerId);
      this.finger = { id: event.pointerId, x: event.clientX };
      begin();
    });
    surface.addEventListener('pointermove', (event) => {
      if (this.finger?.id !== event.pointerId) return;
      this.x += ((event.clientX - this.finger.x) / metre()) * this.reach;
      this.finger.x = event.clientX;
    });
    const letGo = (event: PointerEvent) => {
      if (this.finger?.id === event.pointerId) this.finger = null;
    };
    surface.addEventListener('pointerup', letGo);
    surface.addEventListener('pointercancel', letGo);

    window.addEventListener('keydown', (event) => {
      if (!(event.code in KEYS) || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      if (event.repeat) return;
      this.held.add(event.code);
      begin();
    });
    window.addEventListener('keyup', (event) => this.held.delete(event.code));
    // The game stops then, and whoever goes on takes hold again.
    window.addEventListener('blur', () => {
      this.held.clear();
      this.finger = null;
    });
  }

  reset(): void {
    this.x = 0;
  }

  /** How far a drag goes, from 0 to 1. Half way is the usual. */
  set sensitivity(part: number) {
    this.reach = REACH * MOST_REACH ** (part * 2 - 1);
  }

  /** The place to steer to in this step. `limit` is how far the crew can go to either side. */
  next(seconds: number, limit: number): number {
    let direction = 0;
    for (const key of this.held) direction += KEYS[key];
    this.x += Math.sign(direction) * KEY_SPEED * seconds;
    // Held to the limit, so that turning back works at once after dragging too far.
    this.x = Math.min(limit, Math.max(-limit, this.x));
    return this.x;
  }
}
