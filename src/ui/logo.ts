/** The name of the game in fat letters, drawn as lines so that it needs no font. */
import { COLORS } from '../art/style.ts';

/** Each letter as the middle of its strokes, 8 wide and 10 high. */
const LETTERS: Record<string, string> = {
  G: 'M8 2.4Q8 0 5 0H3Q0 0 0 3V7Q0 10 3 10H5Q8 10 8 7V5.6H5.2',
  A: 'M0 10L4 0L8 10M1.7 6.8H6.3',
  T: 'M0 0H8M4 0V10',
  E: 'M7.4 0H0V10H7.4M0 5H6',
  C: 'M8 2.6Q8 0 5 0H3Q0 0 0 3V7Q0 10 3 10H5Q8 10 8 7.4',
  R: 'M0 10V0H5Q8 0 8 2.8Q8 5.6 5 5.6H0M4.2 5.6L8 10',
  S: 'M8 2.4Q8 0 5 0H3Q0 0 0 2.5Q0 5 3 5H5Q8 5 8 7.5Q8 10 5 10H3Q0 10 0 7.6',
  H: 'M0 0V10M8 0V10M0 5H8',
};
const PAINT = [COLORS.gold, COLORS.pink, COLORS.mint, COLORS.orange, COLORS.sky];
const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

/** One word, with every letter tipped a little the other way. */
function word(text: string, x: number, y: number, size: number, first: number): string {
  const gap = 13.2 * size;
  const letters = [...text].map((letter, i) => ({ path: LETTERS[letter], turn: i % 2 ? 5 : -5, up: i % 2 ? 0.7 : -0.7, at: x + i * gap, color: css(PAINT[(i + first) % PAINT.length]) }));
  const layer = (width: number, down: number, paint: (color: string) => string) =>
    letters
      .map(({ path, turn, up, at, color }) => `<path transform="translate(${at.toFixed(1)} ${(y + up + down).toFixed(1)}) scale(${size}) rotate(${turn} 4 5)" d="${path}" stroke="${paint(color)}" stroke-width="${width}"/>`)
      .join('');
  const ink = css(COLORS.ink);
  return layer(6.6, 1.9 * size, () => ink) + layer(6.6, 0, () => ink) + layer(3.7, 0, (color) => color) + layer(1, -0.7 * size, () => 'rgb(255 255 255 / 0.4)');
}

export const logo = (): string =>
  `<svg viewBox="0 0 100 50" role="img" aria-label="Gatecrasher" fill="none" stroke-linecap="round" stroke-linejoin="round">${word('GATE', 13.6, 7, 1.4, 0)}${word('CRASHER', 6.6, 32, 1, 1)}</svg>`;
