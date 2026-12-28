/** Getting the game onto the home screen. Browsers only let a page offer that, and some leave it to the player. */

/** Chrome's, which the types do not know yet. */
interface InstallOffer extends Event {
  prompt(): Promise<unknown>;
}

/** Whether a button can do it, or the player has to be told how. `null` where it is done already or cannot be. */
export type Way = 'button' | 'steps' | null;

/** Whether the game runs as an app of its own by now. */
export const installed = (): boolean =>
  matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** Browsers on iPhones and iPads. Pages opened inside other apps have no menu for it, and do not call themselves Safari. */
export const onApple = (agent: string, fingers: number): boolean =>
  // An iPad says that it is a Mac, but no Mac has a touch screen.
  (/iPhone|iPad|iPod/.test(agent) || (agent.includes('Macintosh') && fingers > 1)) && /Safari\//.test(agent);

export class Install {
  private offer: InstallOffer | null = null;

  constructor() {
    window.addEventListener('beforeinstallprompt', (event) => {
      // Chrome would otherwise ask on the first visit, before anyone knows whether they like the game.
      event.preventDefault();
      this.offer = event as InstallOffer;
    });
    window.addEventListener('appinstalled', () => {
      this.offer = null;
      protect();
    });
    if (installed()) protect();
  }

  get way(): Way {
    if (installed()) return null;
    if (this.offer) return 'button';
    return onApple(navigator.userAgent, navigator.maxTouchPoints) ? 'steps' : null;
  }

  /** Has the browser ask the player. It gives a new offer if they say no, so each is used once. */
  ask(): void {
    void this.offer?.prompt();
    this.offer = null;
  }
}

/** Asks the browser not to throw the save away when space gets short. Only for the app, because Firefox shows a question. */
function protect(): void {
  navigator.storage?.persist?.().catch(() => {});
}
