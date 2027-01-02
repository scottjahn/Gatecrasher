/** What the places of all five worlds are made of, and what each of them has to bring. */
import { type BufferGeometry, Color, PlaneGeometry } from 'three';
import { LANE_WIDTH } from '../sim/rules.ts';
import { block, box, fill, type Three } from './shapes.ts';
import { COLORS } from './style.ts';

const { gold, pink, cream } = COLORS;

/** Everything beside the lane repeats after this many metres, so that it can slide back unnoticed. */
export const STRETCH = 48;
/** How wide the door at the end is, and how high. */
export const DOOR: [width: number, height: number] = [3.4, 4.3];
/** Where the edge of the lane is trimmed. */
export const KERB = LANE_WIDTH / 2 + 0.2;

/** The building at the end, around 0, 0 and looking down the lane: the walls, what shines by itself, and half of the door. */
export interface Front {
  walls: BufferGeometry;
  lights: BufferGeometry;
  door: BufferGeometry;
}

export interface Place {
  /** From the top of the sky down to where it meets the ground, and the fog, which has the colour of the lowest part. */
  sky: [string, string, string, string];
  haze: number;
  sun: { color: number; strength: number; from: Three };
  /** The light in the shade, from above and from below. */
  shade: { above: number; below: number; strength: number };
  /** The posts along the lane, and the bulbs between them. */
  posts: number;
  bulbs: [number, number, number, number];
  /** One stretch of what is on both sides of the lane, from 0 up to `STRETCH` metres, and what shines there by itself. */
  stretch(): { things: BufferGeometry; shine: BufferGeometry | null };
  /** What stands against the sky and never comes nearer. */
  far(): BufferGeometry;
  front(): Front;
  /** Where guests dance, and where smoke rises, in metres from the lane and along the stretch. */
  dancers: [x: number, z: number][];
  fires: [x: number, y: number, z: number][];
}

/** The most of both that any place has. */
export const MOST_DANCERS = 12;
export const MOST_FIRES = 2;

export const flat = (color: number, width: number, length: number, x: number, y: number, z: number): BufferGeometry => {
  const plane = new PlaneGeometry(width, length).rotateX(-Math.PI / 2).translate(x, y, z);
  plane.deleteAttribute('uv');
  return fill(plane, 'color', new Color(color).toArray());
};

/** Moves what is built around 0, 0 to where it stands, after turning it. */
export const at = (x: number, z: number, blocks: BufferGeometry[], turn = 0): BufferGeometry[] => blocks.map((shape) => shape.rotateY(turn).translate(x, 0, z));

/** The lane itself: its colour, a seam every four metres, and the middle, because the two halves are what the game is about. */
export const lane = (color: number, seam: number, chalk: number): BufferGeometry[] => [
  flat(color, LANE_WIDTH, STRETCH, 0, 0, -STRETCH / 2),
  ...Array.from({ length: 12 }, (_, i) => flat(seam, LANE_WIDTH, 0.09, 0, 0.01, -i * 4 - 2)),
  ...Array.from({ length: 12 }, (_, i) => flat(chalk, 0.14, 1.5, 0, 0.012, -i * 4)),
];

/** The ground on both sides, in stripes of two colours. */
export const stripes = (one: number, other: number, y = -0.02): BufferGeometry[] =>
  [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [-1, 1].map((side) => flat(i % 2 ? one : other, 110, 6, side * (55 + LANE_WIDTH / 2), y, -i * 6 - 3)));

export const kerbs = (color: number): BufferGeometry[] => [-KERB, KERB].map((x) => box(color, [0.36, 0.2, STRETCH], [x, 0.06, -STRETCH / 2]));

/** `leaves` are the light and the dark ones. */
export function hedge(x: number, from: number, to: number, leaves: [number, number], flowers: number[] = [pink, gold, cream]): BufferGeometry[] {
  const many = Math.round((from - to) / 2.6);
  return Array.from({ length: many }, (_, i) => {
    const z = from - (i + 0.5) * ((from - to) / many);
    const height = 1 + 0.25 * Math.sin(i * 2.4);
    return [
      box(leaves[i % 2 ? 0 : 1], [1.1, height, 2.7], [x, height / 2, z]),
      block('ball', flowers[i % 3], [0.24, 0.24, 0.24], [x - Math.sign(x) * 0.5, height * 0.8, z + 0.6]),
      block('ball', flowers[(i + 1) % 3], [0.24, 0.24, 0.24], [x - Math.sign(x) * 0.45, height * 0.96, z - 0.5]),
    ];
  }).flat();
}

export const tree = (x: number, z: number, size: number, wood: number, [light, dark]: [number, number]): BufferGeometry[] =>
  at(x, z, [
    block('can', wood, [0.5 * size, 2 * size, 0.5 * size], [0, size, 0], { top: 0.7 }),
    block('ball', dark, [2.8 * size, 2.2 * size, 2.8 * size], [0, 2.6 * size, 0]),
    block('ball', light, [2.2 * size, 1.9 * size, 2.2 * size], [0.7 * size, 3.5 * size, 0.2]),
    block('ball', light, [1.9 * size, 1.6 * size, 1.9 * size], [-0.8 * size, 3.3 * size, 0.3]),
  ]);

/** Half of a door with two panels and a knob, its hinge at 0. */
export const doorHalf = (color: number, panels: number): BufferGeometry[] => {
  const [w, h] = [DOOR[0] / 2, DOOR[1]];
  return [
    box(color, [w, h, 0.16], [w / 2, h / 2, 0]),
    ...[0.27, 0.72].map((y) => box(panels, [w * 0.66, h * 0.36, 0.1], [w / 2, h * y, 0.08])),
    block('ball', gold, [0.24, 0.24, 0.24], [w * 0.84, h * 0.48, 0.16]),
  ];
};

/** The light that falls out when the door opens. */
export const glowBehindDoor = (color = 0xfff0b8): BufferGeometry => box(color, [DOOR[0], DOOR[1], 0.3], [0, DOOR[1] / 2 + 0.22, 0.14]);
