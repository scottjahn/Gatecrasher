/** The map: a driveway that winds up to a house, with a stop for every level. */
import { hasWon, isOpen, nextLevel } from '../progress/way.ts';
import type { Save } from '../progress/save.ts';
import { ICONS, starRow } from './icons.ts';
import { make, makeButton } from './make.ts';

/** All in the units of the picture, which are pixels. */
const WIDTH = 320;
const STEP = 96;
const HOUSE = 150;
const middleOf = (i: number) => WIDTH / 2 + 88 * Math.sin(i * 1.1);

const HOUSE_PICTURE = `
  <path d="M60 60h200v80H60z" fill="#b3a4d6"/><path d="M40 64l30-46h180l30 46z" fill="#69406e"/>
  <path d="M138 78h44v62h-44z" fill="#ffe9a8"/><path d="M122 82l38-30 38 30z" fill="#8f5a86"/>
  <path d="M78 84h36v26H78zM206 84h36v26h-36zM90 32h26v20H90zM204 32h26v20h-26z" fill="#ffe28a"/>
  <path d="M60 72q50 16 100 0t100 0" fill="none" stroke="#2a1a4a" stroke-width="1.5"/>
  <g><circle cx="80" cy="79" r="3.5" fill="#ffd23f"/><circle cx="110" cy="80" r="3.5" fill="#ff5d8f"/><circle cx="140" cy="75" r="3.5" fill="#2fd6b3"/><circle cx="180" cy="69" r="3.5" fill="#6f9dff"/><circle cx="210" cy="65" r="3.5" fill="#ff8a3d"/><circle cx="240" cy="68" r="3.5" fill="#ffd23f"/></g>`;

const tree = (x: number, y: number, size: number) =>
  `<path d="M${x} ${y}v${size * 0.8}" stroke="#6b4a3a" stroke-width="6"/><circle cx="${x}" cy="${y - size * 0.3}" r="${size * 0.62}" fill="#2c6a4b"/><circle cx="${x - size * 0.16}" cy="${y - size * 0.46}" r="${size * 0.36}" fill="#3d8159"/>`;

/** The driveway from the first stop at the bottom to the door at the top. */
function picture(stops: number): string {
  const height = HOUSE + stops * STEP;
  const y = (i: number) => height - STEP * (i + 0.5);
  let way = `M${middleOf(0)} ${height + 20}L${middleOf(0)} ${y(0)}`;
  const bend = (fromX: number, fromY: number, toX: number, toY: number) => `C${fromX} ${(fromY + toY) / 2} ${toX} ${(fromY + toY) / 2} ${toX} ${toY}`;
  for (let i = 1; i < stops; i++) way += bend(middleOf(i - 1), y(i - 1), middleOf(i), y(i));
  way += bend(middleOf(stops - 1), y(stops - 1), WIDTH / 2, HOUSE - 12);
  const trees = Array.from({ length: stops }, (_, i) => tree(middleOf(i) < WIDTH / 2 ? WIDTH - 24 - ((i * 37) % 34) : 24 + ((i * 37) % 34), y(i) + ((i * 29) % 20), 30 + ((i * 13) % 14))).join('');
  return `<svg viewBox="0 0 ${WIDTH} ${height}" width="${WIDTH}" height="${height}" aria-hidden="true">
    <path d="${way}" fill="none" stroke="#6d4c70" stroke-width="62" stroke-linecap="round"/><path d="${way}" fill="none" stroke="#9a7399" stroke-width="54" stroke-linecap="round"/>
    <path d="${way}" fill="none" stroke="#e8c6d8" stroke-width="4" stroke-dasharray="14 18"/>${trees}${HOUSE_PICTURE}</svg>`;
}

/** Draws the map. `choose` is called with the place of a level in the list. */
export function drawTrail(parent: HTMLElement, save: Save, ids: string[], names: string[], choose: (index: number) => void): HTMLButtonElement[] {
  const trail = make('div', 'trail', parent);
  trail.innerHTML = picture(ids.length);
  const list = make('ol', '', trail);
  const next = nextLevel(save, ids);
  return ids.map((id, i) => {
    const place = make('li', '', list);
    place.style.left = `${middleOf(i)}px`;
    place.style.bottom = `${STEP * (i + 0.5)}px`;
    const open = isOpen(save, ids, i);
    const won = hasWon(save, id);
    const stop = makeButton(place, `stop${won ? ' won' : ''}${i === next && !won ? ' next' : ''}`, '', () => choose(i));
    stop.disabled = !open;
    stop.innerHTML = open ? `<b>${i + 1}</b>${won ? starRow(save.levels[id].stars) : ''}` : ICONS.lock;
    stop.setAttribute('aria-label', `${i + 1}. ${names[i]}${won ? `, ${save.levels[id].stars} of 3 stars` : open ? '' : ', locked'}`);
    return stop;
  });
}
