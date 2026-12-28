import { APP } from '../words.ts';

/** Offers a newer version once it is on the device. It never switches by itself, which could end a run. */
export function offerUpdate(parent: HTMLElement, update: () => void): void {
  parent.querySelector('.update')?.remove();
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'update';
  button.textContent = APP.update;
  button.addEventListener('click', () => {
    button.disabled = true;
    update();
  });
  parent.append(button);
}
