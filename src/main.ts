import './style.css';
import { Game } from './game.ts';
import { keepOnDevice } from './platform/offline.ts';
import { offerUpdate } from './ui/updateButton.ts';

const root = document.querySelector<HTMLElement>('#game')!;

try {
  const game = new Game(root, document.querySelector<HTMLCanvasElement>('#stage')!);
  // `#stress=0.5` starts half a minute of the stress test at once, for `npm run bench`.
  const minutes = Number(/^#stress=([\d.]+)$/.exec(location.hash)?.[1]);
  if (minutes > 0 && minutes <= 60) game.startStress(minutes);
} catch (error) {
  console.error(error);
  const message = document.createElement('p');
  message.className = 'sorry';
  message.textContent = 'Gatecrasher needs 3D graphics (WebGL), and this browser has them switched off or missing.';
  root.append(message);
}

// The dev server has no offline copy to keep.
if (import.meta.env.PROD) void keepOnDevice((update) => offerUpdate(root, update));
