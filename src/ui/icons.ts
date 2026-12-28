import { starsOfThree } from '../words.ts';

/** Small pictures drawn as lines, in the colour of the words around them unless they have their own. */
const svg = (inside: string, box = '0 0 24 24') => `<svg viewBox="${box}" aria-hidden="true">${inside}</svg>`;

const STAR = 'M12 2.2l2.9 6.2 6.8.8-5 4.7 1.3 6.7-6-3.3-6 3.3 1.3-6.7-5-4.7 6.8-.8z';

export const ICONS = {
  star: svg(`<path d="${STAR}" fill="#ffd23f" stroke="#2a1a4a" stroke-width="1.6" stroke-linejoin="round"/>`),
  noStar: svg(`<path d="${STAR}" fill="#57487a" stroke="#2a1a4a" stroke-width="1.6" stroke-linejoin="round"/>`),
  coin: svg('<circle cx="12" cy="12" r="9" fill="#ffd23f" stroke="#2a1a4a" stroke-width="2"/><path d="M12 7.5v9" stroke="#b98a12" stroke-width="3" stroke-linecap="round"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2.5" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/>'),
  pause: svg('<path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="4.4" stroke-linecap="round"/>'),
  gear: svg('<path d="M12 3v3.5M12 17.5V21M3 12h3.5M17.5 12H21M5.6 5.6l2.5 2.5M15.9 15.9l2.5 2.5M5.6 18.4l2.5-2.5M15.9 8.1l2.5-2.5" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><circle cx="12" cy="12" r="4.6" fill="none" stroke="currentColor" stroke-width="3.2"/>'),
  map: svg('<path d="M7 21c0-5 10-4 10-9S7 8 7 3" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/>'),
  crew: svg('<circle cx="8" cy="8.5" r="3.5" fill="currentColor"/><circle cx="17" cy="9.5" r="2.8" fill="currentColor"/><path d="M1.5 20c0-5 3-7 6.5-7s6.5 2 6.5 7zM16 20c0-3-.8-5-2-6.2 4.5-1.6 8.5.7 8.5 6.2z" fill="currentColor"/>'),
  power: svg('<path d="M4 20l5-16 11 11z" fill="currentColor"/><path d="M14 3l1.5 3M21 6l-3 2.5M19.5 1.5l-.5 3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  rate: svg('<path d="M4 5l7 7-7 7M12.5 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>'),
  coins: svg('<ellipse cx="12" cy="17" rx="8" ry="3.6" fill="currentColor"/><ellipse cx="12" cy="11.5" rx="8" ry="3.6" fill="currentColor" stroke="#2a1a4a" stroke-width="1.4"/><ellipse cx="12" cy="6" rx="8" ry="3.6" fill="currentColor" stroke="#2a1a4a" stroke-width="1.4"/>'),
  upgrades: svg('<path d="M12 20V6M5.5 12L12 5l6.5 7" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'),
} as const;

/** Up to three stars in a row, with words for those who cannot see them. */
export const starRow = (stars: number): string => `<span class="star-row" role="img" aria-label="${starsOfThree(stars)}">${[1, 2, 3].map((n) => (n <= stars ? ICONS.star : ICONS.noStar)).join('')}</span>`;
