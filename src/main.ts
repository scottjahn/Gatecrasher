import './style.css';
import { Game } from './game.ts';
import { keepOnDevice } from './platform/offline.ts';
import { troubles } from './platform/troubles.ts';
import { WEAPONS, type WeaponName } from './sim/rules.ts';
import { offerUpdate } from './ui/updateButton.ts';
import { APP, REPORT } from './words.ts';
import { make, makeButton } from './ui/make.ts';

const root = document.querySelector<HTMLElement>('#game')!;
troubles.listen();

try {
  const game = new Game(root, document.querySelector<HTMLCanvasElement>('#stage')!);
  /**
   * `#stress=0.5` starts half a minute of the stress test at once, for `npm run bench`. The level page opens the game at a
   * spot in a level, with `#level=3&from=120&crew=40&weapon=cake`.
   */
  const follow = () => {
    const wanted = new URLSearchParams(location.hash.slice(1));
    const minutes = Number(wanted.get('stress'));
    const level = Number(wanted.get('level'));
    const weapon = wanted.get('weapon') as WeaponName;
    if (minutes > 0 || level > 0) game.skipTitle();
    if (minutes > 0 && minutes <= 60) game.startStress(minutes);
    else if (level > 0) game.open(level - 1, weapon in WEAPONS ? { at: Number(wanted.get('from')) || 0, crew: Number(wanted.get('crew')) || 1, weapon } : null);
  };
  follow();
  window.addEventListener('hashchange', follow);
} catch (error) {
  console.error(error);
  const sorry = make('div', 'sorry', root);
  const words = make('p', '', sorry);
  words.textContent = APP.noGraphics;
  const copy = makeButton(sorry, 'small', REPORT.copy, () => {
    // Whoever cannot copy it can still read it out.
    navigator.clipboard.writeText(troubles.report()).then(
      () => (copy.textContent = APP.copied),
      () => (words.textContent = troubles.report()),
    );
  });
}

// The dev server has no offline copy to keep.
if (import.meta.env.PROD) void keepOnDevice((update) => offerUpdate(root, update));
