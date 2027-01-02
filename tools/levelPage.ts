/** The level page of the dev server, at /levels.html: every level seen from above, and how a run through it goes. */
import { BOSS_NAMES, WEAPON_WORDS, WORLD_NAMES } from '../src/words.ts';
import { FILES, LEVELS, onLevelChange } from '../src/levels.ts';
import { gateLabel, gateMood } from '../src/sim/gates.ts';
import type { Level } from '../src/sim/level.ts';
import { BOSS_STOP, FLIGHT, type GuardKind, GUARDS, LANE_WIDTH, LIGHT_HALF_WIDTH, MARCH_SPEED, STEPS_PER_SECOND, TOWER_FALLS, TOWER_HALF_WIDTH, type WeaponName } from '../src/sim/rules.ts';
import { isOver, newWorld, step, type ThingKind, type World } from '../src/sim/world.ts';
import { casual, greedy, play } from './bots.ts';
import { usualPerks } from './usual.ts';

/** Pixels for a metre along the lane and across it, and the height of the curve of the crew. */
const ALONG = 3.4;
const ACROSS = 13;
const LANE = LANE_WIDTH * ACROSS;
const CURVE = 70;
const TOP = 16;
const SEED = 1;
const CASUAL_RUNS = 40;

const GUARD_COLORS: Record<GuardKind, string> = { bouncer: '#a99fc4', runner: '#ff4d6a', doorman: '#b06bff', pinata: '#ff9d2e', photographer: '#ffe9a8', guest: '#7dffde' };
const THING_COLORS: Record<ThingKind, string> = { speaker: '#ff5d8f', tower: '#ffe08a', sprinkler: '#5fb8ff', crate: '#c98a4b', trampoline: '#6f9dff' };
const MOODS = { good: '#12a594', bad: '#d6336c', nothing: '#6b6880', weapon: '#e08a00' };

interface Stop {
  walked: number;
  x: number;
  crew: number;
  weapon: WeaponName;
}

/** What a greedy player does, with the weapon at each spot, so that a run can start from there. */
function runThrough(level: Level, number: number): { stops: Stop[]; won: boolean } {
  const world = newWorld(level, SEED, usualPerks(number));
  const player = greedy();
  const stops: Stop[] = [];
  while (!isOver(world) && world.tick < STEPS_PER_SECOND * 300) {
    if (world.tick % 10 === 0) stops.push({ walked: world.walked, x: world.crew.x, crew: world.crew.count, weapon: world.crew.weapon });
    step(world, { x: player(world) });
  }
  return { stops, won: world.phase === 'won' };
}

function draw(canvas: HTMLCanvasElement, level: Level, world: World, stops: Stop[]): void {
  const width = (level.boss.at + 12) * ALONG;
  const height = TOP + LANE + 8 + CURVE;
  canvas.width = width * devicePixelRatio;
  canvas.height = height * devicePixelRatio;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const pen = canvas.getContext('2d')!;
  pen.scale(devicePixelRatio, devicePixelRatio);
  // The start is on the left, and the left side of the lane at the top.
  const across = (x: number) => TOP + (x + LANE_WIDTH / 2) * ACROSS;
  const spot = (at: number, x: number, radius: number, color: string) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.ellipse(at * ALONG, across(x), Math.max(1.6, radius * ALONG), radius * ACROSS, 0, 0, Math.PI * 2);
    pen.fill();
  };
  const write = (text: string, at: number, y: number, color: string) => {
    pen.fillStyle = color;
    pen.fillText(text, at * ALONG, y);
  };
  pen.font = '700 11px system-ui, sans-serif';
  pen.textAlign = 'center';
  pen.fillStyle = '#4b3f66';
  pen.fillRect(0, TOP, width, LANE);
  for (let at = 0; at < level.boss.at; at += 50) write(String(at), at + 5, 11, '#b7aad6');

  for (const { at, until, middle, reach } of world.lights) {
    pen.fillStyle = 'rgb(255 233 160 / 0.16)';
    pen.fillRect(at * ALONG, across(middle - reach - LIGHT_HALF_WIDTH), (until - at) * ALONG, (reach + LIGHT_HALF_WIDTH) * 2 * ACROSS);
  }
  for (const { kind, at, x, reach, middle, radius } of world.things) {
    if (kind === 'speaker') {
      pen.strokeStyle = THING_COLORS.speaker;
      pen.setLineDash([4, 3]);
      pen.beginPath();
      pen.moveTo(at * ALONG, across(middle - reach));
      pen.lineTo(at * ALONG, across(middle + reach));
      pen.stroke();
      pen.setLineDash([]);
    }
    if (kind === 'tower') {
      pen.fillStyle = 'rgb(255 224 138 / 0.18)';
      pen.fillRect(at * ALONG, across(x - TOWER_HALF_WIDTH), TOWER_FALLS * ALONG, TOWER_HALF_WIDTH * 2 * ACROSS);
    }
    if (kind === 'trampoline') {
      // As far as it throws the crew.
      pen.fillStyle = 'rgb(111 157 255 / 0.25)';
      pen.fillRect(at * ALONG, across(middle - reach - radius), FLIGHT * MARCH_SPEED * ALONG, (reach + radius) * 2 * ACROSS);
    }
    spot(at, x, radius, THING_COLORS[kind]);
  }
  for (const { kind, at, x, health } of world.guards) if (health > 0) spot(at, x, GUARDS[kind].radius * 0.8, GUARD_COLORS[kind]);
  for (const gate of world.gates) {
    const { at, x, half, reach, lock, hidden, weapon } = gate;
    pen.fillStyle = MOODS[gateMood(gate)];
    pen.fillRect(at * ALONG - 2, across(x - half) + 1, 5, half * 2 * ACROSS - 2);
    const label = `${lock ? '🔒' : ''}${hidden ? '?' : ''}${weapon ? WEAPON_WORDS[weapon] : gateLabel(gate)}${reach ? ' ↕' : ''}`;
    const wide = pen.measureText(label).width + 8;
    pen.fillRect(at * ALONG - wide / 2, across(x) - 9, wide, 18);
    write(label, at, across(x) + 4, '#fff');
  }
  spot(level.boss.at, 0, 1.1, '#ff5d5d');
  pen.fillStyle = 'rgb(255 93 93 / 0.25)';
  pen.fillRect((level.boss.at - BOSS_STOP) * ALONG, TOP, 2, LANE);

  pen.strokeStyle = '#4de1c1';
  pen.lineWidth = 2;
  pen.beginPath();
  for (const { walked, x } of stops) pen.lineTo(walked * ALONG, across(x));
  pen.stroke();

  const floor = height - 2;
  const most = Math.max(...stops.map(({ crew }) => crew));
  pen.fillStyle = 'rgb(77 225 193 / 0.3)';
  pen.beginPath();
  pen.moveTo(0, floor);
  for (const { walked, crew } of stops) pen.lineTo(walked * ALONG, floor - (crew / most) * (CURVE - 14));
  pen.lineTo(stops.at(-1)!.walked * ALONG, floor);
  pen.fill();
  for (const { at } of level.rows) {
    const after = stops.find(({ walked }) => walked > at);
    if (after) write(String(after.crew), at + 4, floor - 4, '#fff6e0');
  }
}

const list = document.querySelector<HTMLElement>('#levels')!;
const shown: string[] = [];

/** Has an ordinary player play a level many times, a run at a time so that the page stays quick. */
async function countWins(level: Level, number: number, answer: HTMLElement): Promise<void> {
  answer.textContent = 'An ordinary player wins …';
  let wins = 0;
  for (let seed = 0; seed < CASUAL_RUNS; seed++) {
    await new Promise((later) => setTimeout(later));
    // The level has been changed in the meantime.
    if (!answer.isConnected) return;
    if (play(level, seed, casual(seed), usualPerks(number)).won) wins += 1;
  }
  answer.textContent = `An ordinary player wins ${Math.round((100 * wins) / CASUAL_RUNS)}%.`;
}

function card(level: Level, i: number): HTMLElement {
  const { stops, won } = runThrough(level, i + 1);
  const article = document.createElement('article');
  const head = document.createElement('div');
  head.className = 'head';
  const title = document.createElement('h2');
  title.textContent = `${i + 1}. ${level.name}`;
  const file = document.createElement('code');
  file.textContent = FILES[i];
  const facts = document.createElement('span');
  const guards = level.hordes.reduce((sum, { kind, guards: many }) => sum + (kind === 'guest' ? 0 : many), 0);
  facts.textContent = `${WORLD_NAMES[level.world]}${level.wind ? `, wind ${level.wind.reach}` : ''}: ${guards} guards, then ${BOSS_NAMES[level.boss.kind]}.${won ? '' : ' A greedy player loses.'}`;
  const odds = document.createElement('span');
  void countWins(level, i + 1, odds);
  const link = document.createElement('a');
  link.href = `./#level=${i + 1}`;
  link.target = 'gatecrasher';
  link.textContent = 'Play';
  head.append(title, link, facts, odds, file);
  const lane = document.createElement('div');
  lane.className = 'lane';
  const canvas = document.createElement('canvas');
  canvas.title = 'Click to play from here';
  draw(canvas, level, newWorld(level, SEED), stops);
  canvas.addEventListener('click', ({ offsetX }) => {
    const from = Math.min(offsetX / ALONG, level.boss.at - BOSS_STOP - 1);
    const { crew, weapon } = stops.findLast(({ walked }) => walked <= from) ?? stops[0];
    window.open(`./#level=${i + 1}&from=${from.toFixed(0)}&crew=${crew}&weapon=${weapon}`, 'gatecrasher');
  });
  lane.append(canvas);
  article.append(head, lane);
  return article;
}

/** Draws the levels that have changed since the last time. */
function show(levels: Level[]): void {
  levels.forEach((level, i) => {
    const text = JSON.stringify(level);
    if (shown[i] === text) return;
    shown[i] = text;
    const made = card(level, i);
    if (list.children[i]) list.children[i].replaceWith(made);
    else list.append(made);
  });
  while (list.children.length > levels.length) list.lastElementChild!.remove();
  shown.length = levels.length;
}

for (const [name, color] of Object.entries({ ...GUARD_COLORS, ...THING_COLORS })) {
  const item = document.createElement('li');
  const dot = document.createElement('i');
  dot.style.background = color;
  item.append(dot, name === 'pinata' ? 'piñata' : name);
  document.querySelector('#legend')!.append(item);
}
show(LEVELS);
onLevelChange(show);
