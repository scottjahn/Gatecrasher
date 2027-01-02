/** The map: a way that winds from party to party, with a stop for every level and a building at the end of each world. */
import { hasWon, isOpen, nextLevel } from '../progress/way.ts';
import { starsIn, type Save } from '../progress/save.ts';
import type { Level, WorldName } from '../sim/level.ts';
import { HOME, starsOfThree, WORLD_NAMES } from '../words.ts';
import { ICONS, starRow } from './icons.ts';
import { make, makeButton } from './make.ts';

/** All in the units of the picture, which are pixels. */
const WIDTH = 320;
const STEP = 96;
/** The building with the sign above it. */
const HOUSE = 196;
const DOOR = HOUSE - 12;
const middleOf = (i: number) => WIDTH / 2 + 88 * Math.sin(i * 1.1);

/** How the map of a world is painted: the ground, the way with its edge and its middle, what stands beside it, and the building. */
interface Look {
  ground: string;
  way: string;
  edge: string;
  line: string;
  beside: (x: number, y: number, size: number, i: number) => string;
  /** 320 by 150, with its door in the middle at the bottom. */
  building: string;
}

const rect = (x: number, y: number, w: number, h: number, fill: string, round = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${round}" fill="${fill}"/>`;
const dot = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const shape = (path: string, fill: string) => `<path d="${path}" fill="${fill}"/>`;
const BULBS = ['#ffd23f', '#ff5d8f', '#2fd6b3', '#6f9dff', '#ff8a3d'];
const bulbs = (places: [number, number][]) => places.map(([x, y], i) => dot(x, y, 3.5, BULBS[i % BULBS.length])).join('');

const LOOKS: Record<WorldName, Look> = {
  backyard: {
    ground: '#3f7a55',
    way: '#9a7399',
    edge: '#6d4c70',
    line: '#e8c6d8',
    beside: (x, y, size) => rect(x - 3, y, 6, size * 0.8, '#6b4a3a') + dot(x, y - size * 0.3, size * 0.62, '#2c6a4b') + dot(x - size * 0.16, y - size * 0.46, size * 0.36, '#3d8159'),
    building:
      rect(60, 60, 200, 80, '#b3a4d6') + shape('M40 64l30-46h180l30 46z', '#69406e') + rect(138, 78, 44, 62, '#ffe9a8') + shape('M122 82l38-30 38 30z', '#8f5a86') +
      [78, 206].map((x) => rect(x, 84, 36, 26, '#ffe28a')).join('') + [90, 204].map((x) => rect(x, 32, 26, 20, '#ffe28a')).join('') +
      '<path d="M60 72q50 16 100 0t100 0" fill="none" stroke="#2a1a4a" stroke-width="1.5"/>' + bulbs([[80, 79], [110, 80], [140, 75], [180, 69], [210, 65], [240, 68]]),
  },
  club: {
    ground: '#3a2766',
    way: '#7257a8',
    edge: '#241746',
    line: '#ff9bd2',
    // Houses with a few lights on.
    beside: (x, y, size, i) => rect(x - size * 0.6, y - size, size * 1.2, size * 1.8, '#241746', 3) + [0, 1, 2, 3].map((k) => rect(x - size * 0.38 + (k % 2) * size * 0.46, y - size * 0.78 + (k >> 1) * size * 0.6, size * 0.28, size * 0.32, (i + k) % 3 ? '#5a4390' : BULBS[(i + k) % 5])).join(''),
    building:
      rect(44, 46, 232, 94, '#5b3f97') + rect(34, 38, 252, 14, '#2a1a4a', 3) + rect(128, 74, 64, 66, '#ff7ab8', 4) + rect(136, 82, 48, 58, '#2a1a4a') + rect(116, 66, 88, 10, '#37f3ff', 3) +
      [62, 222].map((x) => rect(x, 88, 36, 52, '#1b1730', 4) + dot(x + 18, 103, 9, '#6f9dff') + dot(x + 18, 124, 12, '#ff5d8f')).join('') +
      dot(160, 20, 18, '#dfe6f2') + [[152, 14, '#ff7ab8'], [164, 12, '#ffd23f'], [158, 23, '#7dffde'], [169, 23, '#6f9dff']].map(([x, y, fill]) => rect(x as number, y as number, 6, 6, fill as string)).join('') +
      [60, 78, 96, 214, 232, 250].map((x, i) => rect(x, 60 - ((i * 7) % 12), 10, 18 + ((i * 7) % 12), BULBS[i % 5], 2)).join(''),
  },
  yacht: {
    ground: '#2f86ad',
    way: '#b08f72',
    edge: '#7a5a48',
    line: '#ecd9b8',
    // Sails.
    beside: (x, y, size) => shape(`M${x - size * 0.7} ${y + size * 0.42}h${size * 1.4}l${-size * 0.3} ${size * 0.36}h${-size * 0.8}z`, '#fff6e0') + shape(`M${x} ${y - size * 0.9}v${size * 1.2}h${size * 0.62}z`, '#ff8a3d') + shape(`M${x - size * 0.1} ${y - size * 0.6}v${size * 0.9}h${-size * 0.48}z`, '#fff6e0'),
    building:
      shape('M14 96h292l-34 44H44z', '#fff6e0') + shape('M14 96h292l-7 9H21z', '#26407c') + rect(62, 62, 196, 34, '#f3e6d2', 6) + rect(92, 32, 136, 32, '#fff6e0', 6) +
      [104, 136, 168, 200].map((x) => rect(x, 40, 18, 14, '#7fc4e6', 3)).join('') + [74, 102, 200, 228].map((x) => rect(x, 72, 18, 14, '#7fc4e6', 3)).join('') +
      rect(138, 72, 44, 68, '#a5612f', 3) + rect(156, 8, 5, 26, '#7a5a48') + shape('M161 8l30 9-30 9z', '#ff5d8f') + bulbs([[70, 60], [92, 56], [228, 56], [250, 60]]),
  },
  mansion: {
    ground: '#2f5b57',
    way: '#9a92bd',
    edge: '#4d4675',
    line: '#e9e2ff',
    // Clipped trees.
    beside: (x, y, size) => rect(x - 3, y + size * 0.2, 6, size * 0.6, '#5a4638') + dot(x, y + size * 0.05, size * 0.5, '#1f4a43') + dot(x, y - size * 0.55, size * 0.36, '#2b6157') + dot(x, y - size * 0.98, size * 0.2, '#377567'),
    building:
      rect(30, 58, 260, 82, '#a99fd0') + shape('M24 60l22-26h228l22 26z', '#4d4675') + shape('M104 60l56-44 56 44z', '#c9c1e6') + [112, 134, 178, 200].map((x) => rect(x, 60, 9, 80, '#efeaff')).join('') +
      rect(144, 82, 32, 58, '#5a3a94', 3) + dot(170, 112, 2.5, '#ffd23f') + [42, 72, 226, 256].map((x) => rect(x, 76, 20, 34, '#ffe9a8', 8)).join('') + dot(160, 42, 8, '#ffd23f'),
  },
  moon: {
    ground: '#474c7e',
    way: '#9498c2',
    edge: '#2b2f5c',
    line: '#eef0ff',
    // Craters, and every third time a rocket.
    beside: (x, y, size, i) =>
      i % 3 === 1
        ? shape(`M${x - size * 0.5} ${y + size * 0.7}l${size * 0.24} ${-size * 0.6}h${size * 0.52}l${size * 0.24} ${size * 0.6}z`, '#ff8a3d') + rect(x - size * 0.26, y - size * 0.5, size * 0.52, size * 1.1, '#e9edf7', 4) + shape(`M${x - size * 0.26} ${y - size * 0.42}l${size * 0.26} ${-size * 0.55}l${size * 0.26} ${size * 0.55}z`, '#ff8a3d') + dot(x, y - size * 0.08, size * 0.14, '#6f9dff')
        : `<ellipse cx="${x}" cy="${y}" rx="${size * 0.72}" ry="${size * 0.44}" fill="#5f6499"/><ellipse cx="${x}" cy="${y + size * 0.07}" rx="${size * 0.52}" ry="${size * 0.28}" fill="#343867"/>` + dot(x + size * 0.56, y + size * 0.6, size * 0.13, '#5f6499'),
    building:
      dot(54, 32, 24, '#4f8fe0') + shape('M36 22q14-12 22 0q-4 12-14 10z', '#5fb886') + shape('M56 40q12-8 16 0q-4 10-14 8z', '#5fb886') + [[112, 14], [212, 10], [286, 30], [14, 72], [246, 44]].map(([x, y]) => dot(x, y, 2, '#eef0ff')).join('') +
      shape('M8 140a46 46 0 0 1 92 0z', '#6b77b8') + shape('M220 140a46 46 0 0 1 92 0z', '#6b77b8') + shape('M68 140a92 92 0 0 1 184 0z', '#7f8ccd') +
      '<path d="M110 140q4-66 50-91q46 25 50 91" fill="none" stroke="#dfe3f2" stroke-width="3"/>' + rect(136, 76, 48, 64, '#dfe3f2', 8) + rect(144, 84, 32, 56, '#c77a3a', 3) + dot(170, 112, 2.5, '#ffd23f') +
      [[40, 116], [68, 116], [252, 116], [280, 116], [112, 106], [208, 106]].map(([x, y]) => dot(x, y, 8, '#ffe2a0')).join('') + rect(194, 22, 3, 42, '#dfe3f2') + dot(195.5, 20, 5, '#ff8a3d'),
  },
};

/** The way through one world, from the bottom to the door at the top. */
function picture(look: Look, stops: number, first: number): string {
  const height = HOUSE + stops * STEP;
  const x = (i: number) => middleOf(first + i);
  const y = (i: number) => height - STEP * (i + 0.5);
  const bend = (fromX: number, fromY: number, toX: number, toY: number) => `C${fromX} ${(fromY + toY) / 2} ${toX} ${(fromY + toY) / 2} ${toX} ${toY}`;
  // It comes out from behind the building of the world before.
  let way = `M${WIDTH / 2} ${height + 40}${bend(WIDTH / 2, height + 40, x(0), y(0))}`;
  for (let i = 1; i < stops; i++) way += bend(x(i - 1), y(i - 1), x(i), y(i));
  way += bend(x(stops - 1), y(stops - 1), WIDTH / 2, DOOR);
  const beside = Array.from({ length: stops }, (_, i) => look.beside(x(i) < WIDTH / 2 ? WIDTH - 24 - ((i * 37) % 34) : 24 + ((i * 37) % 34), y(i) + ((i * 29) % 20), 30 + ((i * 13) % 14), i)).join('');
  const line = (color: string, width: number, dashes = '') => `<path d="${way}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="${dashes ? 'butt' : 'round'}" stroke-dasharray="${dashes}"/>`;
  return `<svg viewBox="0 0 ${WIDTH} ${height}" width="${WIDTH}" height="${height}" aria-hidden="true">
    ${line(look.edge, 62)}${line(look.way, 54)}${line(look.line, 4, '14 18')}${beside}<g transform="translate(0 ${HOUSE - 150})">${look.building}</g></svg>`;
}

/** Draws the map. `choose` is called with the place of a level in the list. */
export function drawTrail(parent: HTMLElement, save: Save, ids: string[], levels: Level[], choose: (index: number) => void): HTMLButtonElement[] {
  // The first world comes first here and is at the bottom on screen.
  const trail = make('div', 'trail', parent);
  const next = nextLevel(save, ids);
  const stops: HTMLButtonElement[] = [];
  for (let first = 0; first < levels.length; ) {
    const { world } = levels[first];
    let many = 1;
    while (levels[first + many]?.world === world) many += 1;
    const part = make('section', 'world', trail);
    part.style.setProperty('--ground', LOOKS[world].ground);
    const inside = make('div', '', part);
    inside.innerHTML = picture(LOOKS[world], many, first);
    const mine = ids.slice(first, first + many);
    const sign = make('h2', 'world-name', inside);
    sign.innerHTML = `${WORLD_NAMES[world]} <span aria-label="${HOME.stars(starsIn(save, mine), many * 3)}">${ICONS.star}${starsIn(save, mine)}/${many * 3}</span>`;
    const list = make('ol', '', inside);
    for (let k = 0; k < many; k++) {
      const i = first + k;
      const place = make('li', '', list);
      place.style.left = `${middleOf(i)}px`;
      place.style.bottom = `${STEP * (k + 0.5)}px`;
      const open = isOpen(save, ids, i);
      const won = hasWon(save, ids[i]);
      const stop = makeButton(place, `stop${won ? ' won' : ''}${i === next && !won ? ' next' : ''}`, '', () => choose(i));
      stop.disabled = !open;
      stop.innerHTML = open ? `<b>${i + 1}</b>${won ? starRow(save.levels[ids[i]].stars) : ''}` : ICONS.lock;
      stop.setAttribute('aria-label', HOME.stop(i + 1, levels[i].name, won ? starsOfThree(save.levels[ids[i]].stars) : open ? '' : HOME.locked));
      stops.push(stop);
    }
    first += many;
  }
  return stops;
}
