/** The first world: a backyard barbecue at sunset. The lane is the driveway, and the house stands at the end of it. */
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { at, DOOR, doorHalf, type Front, glowBehindDoor, hedge as hedgeOf, kerbs, lane, type Place, stripes, tree as treeOf } from './scenery.ts';
import { block, box, join } from './shapes.ts';
import { COLORS } from './style.ts';

const { gold, orange, pink, mint, sky, cream, night, siren, silver } = COLORS;
const STONE = 0xb8a4b4;
const WOOD = 0x8a5f45;
const LEAVES: [number, number] = [0x4f9560, 0x3f7f58];
const WHITE = 0xf4e6dc;

const HILLS = 0xd9788a;

const hedge = (x: number, from: number, to: number) => hedgeOf(x, from, to, LEAVES);
const tree = (x: number, z: number, size: number) => treeOf(x, z, size, WOOD, LEAVES);

function fence(x: number, from: number, to: number): BufferGeometry[] {
  const length = from - to;
  const rails = [0.32, 0.66].map((y) => box(WHITE, [0.06, 0.1, length], [x, y, (from + to) / 2]));
  const many = Math.floor(length / 0.8);
  return [...rails, ...Array.from({ length: many }, (_, i) => box(WHITE, [0.09, 0.95, 0.3], [x, 0.48, from - (i + 0.5) * (length / many)], { top: 0.55 }))];
}

const grill = (x: number, z: number, size = 1): BufferGeometry[] =>
  at(x, z, [
    ...[-0.3, 0.3].flatMap((a) => [-0.22, 0.22].map((b) => box(silver, [0.07 * size, 0.8 * size, 0.07 * size], [a * size, 0.4 * size, b * size]))),
    block('ball', siren, [1.05 * size, 0.8 * size, 1.05 * size], [0, 0.95 * size, 0]),
    block('can', night, [1.1 * size, 0.08 * size, 1.1 * size], [0, 1.05 * size, 0]),
    ...[-0.25, 0.05, 0.3].map((a) => box(0x9a4a2c, [0.12 * size, 0.1 * size, 0.5 * size], [a * size, 1.13 * size, 0])),
  ]);

const table = (x: number, z: number, color: number): BufferGeometry[] =>
  at(x, z, [
    block('can', cream, [1.8, 0.1, 1.8], [0, 0.85, 0]),
    box(WOOD, [0.1, 2.6, 0.1], [0, 1.3, 0]),
    block('cone', color, [3, 0.75, 3], [0, 2.75, 0]),
    block('ball', cream, [0.2, 0.2, 0.2], [0, 3.15, 0]),
    ...[[0.5, 0.3, pink], [-0.5, 0.2, mint], [0.1, -0.5, gold]].map(([a, b, c]) => box(c, [0.16, 0.22, 0.16], [a, 1, b])),
  ]);

const chair = (x: number, z: number, color: number, turn: number): BufferGeometry[] =>
  at(x, z, [box(color, [0.7, 0.12, 0.7], [0, 0.42, 0]), box(color, [0.7, 0.8, 0.12], [0, 0.8, 0.34]), box(cream, [0.66, 0.4, 0.62], [0, 0.2, 0])], turn);

const flamingo = (x: number, z: number, turn: number): BufferGeometry[] =>
  at(x, z, [
    box(0x5a4a5e, [0.06, 0.7, 0.06], [0, 0.35, 0]),
    block('ball', pink, [0.38, 0.34, 0.62], [0, 0.82, 0]),
    box(pink, [0.09, 0.56, 0.09], [0, 1.16, -0.24], { turn: [0.25, 0, 0] }),
    block('ball', pink, [0.2, 0.2, 0.22], [0, 1.44, -0.3]),
    box(night, [0.07, 0.09, 0.16], [0, 1.4, -0.45]),
  ], turn);

const gnome = (x: number, z: number): BufferGeometry[] =>
  at(x, z, [
    block('can', sky, [0.42, 0.42, 0.42], [0, 0.21, 0], { top: 0.8 }),
    block('ball', 0xf0b48a, [0.34, 0.32, 0.34], [0, 0.54, 0]),
    block('ball', cream, [0.3, 0.32, 0.2], [0, 0.44, 0.13]),
    block('cone', siren, [0.38, 0.55, 0.38], [0, 0.88, 0]),
  ]);

const pool = (x: number, z: number): BufferGeometry[] =>
  at(x, z, [
    block('ring', 0x5b9be8, [6, 0.6, 6], [0, 0.3, 0]),
    block('can', 0x8fd6f2, [4.6, 0.36, 4.6], [0, 0.18, 0]),
    block('ring', pink, [1.5, 0.3, 1.5], [0.8, 0.48, 0.4]),
    block('ball', gold, [0.7, 0.7, 0.7], [-1, 0.62, -0.6]),
  ]);

const castle = (x: number, z: number): BufferGeometry[] =>
  at(x, z, [
    box(gold, [6, 0.9, 5], [0, 0.45, 0]),
    box(pink, [6, 1.6, 0.6], [0, 1.6, -2.2]),
    ...[-2.7, 2.7].flatMap((a) => [
      box(orange, [0.6, 1.2, 4.6], [a, 1.4, 0]),
      ...[-2.2, 2.2].flatMap((b) => [block('can', sky, [1.1, 3, 1.1], [a, 1.5, b]), block('cone', siren, [1.5, 1.3, 1.5], [a, 3.6, b])]),
    ]),
  ]);

const cooler = (x: number, z: number): BufferGeometry[] => at(x, z, [box(siren, [0.9, 0.5, 0.6], [0, 0.25, 0]), box(cream, [0.94, 0.14, 0.64], [0, 0.56, 0])]);

function garden(): BufferGeometry {
  const things = join([
    ...kerbs(STONE),
    ...fence(-6, 0, -15), ...hedge(-6.4, -31, -41), ...fence(-6, -41, -48),
    ...hedge(6.4, -8, -18.5), ...fence(6, -18.5, -32),
    ...grill(-7.2, -25.5), ...grill(9.4, -41.6),
    ...table(-10.4, -26.5, siren), ...table(8.6, -1.8, sky), ...table(12.6, -40, orange),
    ...chair(-8.6, -28.4, mint, 2.6), ...chair(-12.4, -28, gold, -2.4), ...chair(10.6, -3.4, pink, -1.2), ...chair(6.6, -34, gold, 1.9),
    ...flamingo(-5.4, -17, 0.6), ...flamingo(-5.9, -29.6, 2.4), ...flamingo(5.7, -5.6, -0.7), ...flamingo(6.4, -46, -2),
    ...gnome(5.5, -35), ...gnome(-5.5, -22.6), ...gnome(5.6, -2.6),
    ...cooler(-5.9, -26.8), ...cooler(7, -42.6),
    ...pool(-13.2, -8), ...castle(15.5, -14),
    ...tree(-9.4, -13, 1), ...tree(-16.5, -20, 1.5), ...tree(-11, -36.4, 1.2), ...tree(-19, -42, 1.7),
    ...tree(10.6, -29, 1.1), ...tree(17.5, -31, 1.6), ...tree(20, -45, 1.5), ...tree(24, -4, 1.7),
  ], 3.2);
  // The driveway, and a lawn that has been mown in stripes.
  return mergeGeometries([things, ...lane(0x8f7d9c, 0x7d6c8d, 0xd9c6cf), ...stripes(0x5aa061, 0x68ad66)]);
}

/** Roofs and trees of the neighbours, against the sky. They never come nearer. */
function neighbours(): BufferGeometry {
  const blocks: BufferGeometry[] = [];
  for (let i = -9; i <= 9; i++) {
    const x = i * 13 + 4 * Math.sin(i * 5);
    const height = 9 + 3 * Math.sin(i * 2.7);
    if (i % 3 === 0) blocks.push(box(HILLS, [9, height, 4], [x, height / 2, 0]), block('cone', HILLS, [13, 5, 6], [x, height + 2.4, 0]));
    else blocks.push(block('ball', HILLS, [12, height * 1.5, 6], [x, height * 0.4, 0]), block('ball', HILLS, [9, height * 1.2, 6], [x + 6, height * 0.35, 0]));
  }
  return mergeGeometries(blocks);
}

function house(): Front {
  // Cool and pale, so that whoever stands in front of the door can be seen.
  const wall = 0xb3a4d6;
  const roof = 0x69406e;
  const [wide, high] = DOOR;
  const windows = [-11.4, -6.4, 6.4, 11.4];
  const flags = Array.from({ length: 14 }, (_, i) => {
    const along = (i + 0.5) / 14;
    return block('cone', [gold, pink, mint, sky, orange][i % 5], [0.62, 0.7, 0.1], [(along - 0.5) * 15, 5.9 - 1.1 * Math.sin(Math.PI * along) , 0.75], { turn: [Math.PI, 0, 0] });
  });
  const walls = join([
    box(wall, [29, 6.6, 1.4], [0, 3.3, -0.7]),
    ...[1.3, 2.6, 3.9, 5.2].map((y) => box(0xa294c6, [28.8, 0.08, 1.5], [0, y, -0.7])),
    box(roof, [31.5, 3.4, 5.4], [0, 8.1, -1.4], { top: 0.78 }),
    box(0x8d5a80, [32, 0.4, 5.8], [0, 6.5, -1.3]),
    box(0xb0705e, [1.4, 3, 1.2], [12, 9.6, -1.6]),
    // Two windows in the roof.
    ...[-8.6, 8.6].flatMap((x) => [box(wall, [3, 2.2, 2], [x, 8, 0.9]), box(roof, [2.2, 0.3, 2.5], [x - 0.85, 9.4, 0.9], { turn: [0, 0, 0.5] }), box(roof, [2.2, 0.3, 2.5], [x + 0.85, 9.4, 0.9], { turn: [0, 0, -0.5] })]),
    // The porch.
    ...[-2.9, 2.9].flatMap((x) => [block('can', WHITE, [0.6, 5, 0.6], [x, 2.7, 1.5]), box(WHITE, [0.9, 0.3, 0.9], [x, 0.4, 1.5])]),
    box(roof, [4.4, 0.4, 3], [-1.75, 6.1, 0.9], { turn: [0, 0, 0.42] }),
    box(roof, [4.4, 0.4, 3], [1.75, 6.1, 0.9], { turn: [0, 0, -0.42] }),
    box(WHITE, [7, 0.34, 2.6], [0, 5.25, 0.9]),
    box(STONE, [8, 0.22, 4], [0, 0.11, 1.6]),
    box(WHITE, [wide + 0.6, high + 0.45, 0.5], [0, high / 2 + 0.2, 0]),
    ...windows.flatMap((x) => [box(WHITE, [2.9, 2.8, 0.4], [x, 3.1, 0]), box(WOOD, [3, 0.5, 0.8], [x, 1.5, 0.3]), ...[-0.9, 0, 0.9].map((a, i) => block('ball', [pink, gold, cream][i], [0.6, 0.5, 0.5], [x + a, 1.9, 0.4]))]),
    ...flags,
    ...grill(-5.4, 3.4, 1.7),
    ...[[-3, gold], [-3.7, pink], [-3.3, sky], [3, mint], [3.7, orange], [3.3, pink]].map(([x, color], i) => block('ball', color, [0.8, 0.95, 0.8], [x, 3.9 + (i % 3) * 0.6, 2])),
    ...hedge(-16.5, 6, 0), ...hedge(16.5, 6, 0), ...tree(-19, -2, 2), ...tree(19.5, -1, 1.8),
  ], 6);
  const pane = 0xffdf8a;
  const lights = mergeGeometries([
    glowBehindDoor(),
    ...windows.flatMap((x) => [-0.62, 0.62].flatMap((a) => [2.5, 3.72].map((y) => box(pane, [1.1, 1.08, 0.3], [x + a, y, 0.12])))),
    ...[-8.6, 8.6].flatMap((x) => [-0.5, 0.5].map((a) => box(pane, [0.85, 1.3, 0.3], [x + a, 8, 1.8]))),
    ...[-2.2, 2.2].map((x) => block('ball', 0xfff3c4, [0.45, 0.45, 0.45], [x, 4.7, 1.6])),
  ]);
  return { walls, lights, door: join(doorHalf(0x3f9a94, 0x58b8ae)) };
}

export const backyard: Place = {
  sky: ['#38266e', '#6b3a8c', '#c25a94', '#f08d86'],
  haze: 0xf08d86,
  // Low and from the left behind the crew.
  sun: { color: 0xffd0a0, strength: 2.5, from: [-7, 10, 9] },
  shade: { above: 0xe6d4ff, below: 0xa06a86, strength: 1.9 },
  posts: 0x8a5f45,
  bulbs: [gold, pink, mint, sky],
  stretch: () => ({ things: garden(), shine: null }),
  far: neighbours,
  front: house,
  dancers: [
    [-7.4, -19], [-8.6, -20.6], [-9.8, -18.6], [-11.4, -21.4], [-8.2, -44], [-10.2, -42.6],
    [7.2, -36.5], [8.8, -35], [10.4, -37.4], [7.9, -5.2], [9.6, -6.4], [12.4, -24],
  ],
  fires: [[-7.2, 1.2, -25.5], [9.4, 1.2, -41.6]],
};
