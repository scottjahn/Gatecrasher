/** The first thing on screen. It takes a tap to get past, because browsers allow sound only after one. */
import { logo } from './logo.ts';
import { make } from './make.ts';

export class Title {
  private readonly parent: HTMLElement;
  private readonly cover: HTMLButtonElement;

  constructor(parent: HTMLElement, begin: () => void) {
    this.parent = parent;
    this.cover = make('button', 'title', parent);
    this.cover.type = 'button';
    make('div', 'logo', this.cover).innerHTML = logo();
    make('p', 'subtitle', this.cover).textContent = 'You are not on the list.';
    make('p', 'begin', this.cover).textContent = 'Tap to play';
    this.cover.addEventListener('click', () => {
      this.close();
      begin();
    });
    parent.classList.add('titled');
    this.cover.focus({ preventScroll: true });
  }

  get open(): boolean {
    return !this.cover.hidden;
  }

  close(): void {
    this.cover.hidden = true;
    this.parent.classList.remove('titled');
  }
}
