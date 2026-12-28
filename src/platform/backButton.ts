/**
 * Has the back button of Android, or the back swipe of an iPhone, do something in the game instead of leaving it. For as
 * long as that is wanted there is one more step in the browser's history, and going back only takes that step away.
 *
 * Chrome does not count steps from a page that nobody has touched since the last one, so pressing back again and again
 * always gets the player out.
 */
const START = 'gatecrasher.start';
const STEP = 'gatecrasher.step';

export class BackButton {
  /** Whether the extra step is there. It still is after the page has been loaded again. */
  private there = history.state === STEP;
  /** Whether the game itself is taking the step away. */
  private leaving = false;

  /** `pressed` is called when the player has gone back. */
  constructor(pressed: () => void) {
    if (!this.there) history.replaceState(START, '');
    window.addEventListener('popstate', ({ state }) => {
      const byPlayer = !this.leaving;
      this.leaving = false;
      this.there = state === STEP;
      // A link to a spot in a level has made a step of its own, which is the new start.
      if (state !== STEP && state !== START) history.replaceState(START, '');
      else if (state === START && byPlayer) pressed();
    });
  }

  /** Whether there is anything in the game to go back from. This can be said for every frame. */
  set wanted(on: boolean) {
    if (this.leaving || on === this.there) return;
    if (on) {
      history.pushState(STEP, '');
      this.there = true;
    } else {
      this.leaving = true;
      history.back();
    }
  }
}
