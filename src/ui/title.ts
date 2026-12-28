/** The first thing on screen. It takes a tap to get past, because browsers allow sound only after one. */
import { logo } from './logo.ts';
import { make } from './make.ts';

export class Title {
  private readonly parent: HTMLElement;
  private readonly cover: HTMLButtonElement;
  private readonly begin: () => void;

  constructor(parent: HTMLElement, begin: () => void) {
    this.parent = parent;
    this.begin = begin;
    this.cover = make('button', 'title', parent);
    this.cover.type = 'button';
    make('div', 'logo', this.cover).innerHTML = logo();
    make('p', 'subtitle', this.cover).textContent = 'You are not on the list.';
    make('p', 'begin', this.cover).textContent = 'Tap to play';
    this.cover.addEventListener('click', () => this.enter());
    parent.classList.add('titled');
    this.cover.focus({ preventScroll: true });
  }

  /** Goes in, as a tap does. */
  enter(): void {
    if (!this.open) return;
    this.close();
    this.begin();
  }

  get open(): boolean {
    return !this.cover.hidden;
  }

  close(): void {
    if (!this.open) return;
    this.cover.hidden = true;
    this.parent.classList.remove('titled');
  }
}
