/** The fourth world: a gala at a mansion, just after sunset. The lane is a path of pale stone through a garden with statues. */
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { at, DOOR, doorHalf, type Front, glowBehindDoor, hedge as hedgeOf, kerbs, lane, type Place, stripes, tree as treeOf } from './scenery.ts';
import { block, box, join } from './shapes.ts';
import { COLORS } from './style.ts';

const { gold, pink, cream, night } = COLORS;
const LEAVES: [number, number] = [0x3f8068, 0x33695e];
const MARBLE = 0xd6d2ea;
const MARBLE_DARK = 0xb4afd0;
const FLAME = 0xffd98a;
const HILLS = 0x4d5f9c;

const hedge = (x: number, from: number, to: number) => hedgeOf(x, from, to, LEAVES, [cream, 0xd9b8ff, 0xf0a8c8]);
const tree = (x: number, z: number, size: number) => treeOf(x, z, size, 0x5a4a6a, LEAVES);

/** A tree cut into balls, or into a spiral of rings. */
const topiary = (x: number, z: number, balls: boolean): BufferGeometry[] =>
  at(x, z, [
    box(MARBLE_DARK, [0.9, 0.7, 0.9], [0, 0.35, 0], { top: 1.15 }),
    ...(balls
      ? [block('ball', LEAVES[0], [1.4, 1.3, 1.4], [0, 1.3, 0]), block('ball', LEAVES[1], [1.05, 1, 1.05], [0, 2.3, 0]), block('ball', LEAVES[0], [0.7, 0.7, 0.7], [0, 3.05, 0])]
      : [0, 1, 2, 3].map((i) => block('cone', LEAVES[i % 2 ? 0 : 1], [1.5 - i * 0.3, 1, 1.5 - i * 0.3], [0, 1.15 + i * 0.62, 0]))),
  ]);

/** Somebody important, in stone, with one arm in the air. */
const statue = (x: number, z: number, turn: number): BufferGeometry[] =>
  at(x, z, [
    box(MARBLE_DARK, [1.3, 0.3, 1.3], [0, 0.15, 0]),
    box(MARBLE, [1, 1.1, 1], [0, 0.8, 0]),
    box(MARBLE_DARK, [1.2, 0.2, 1.2], [0, 1.42, 0]),
    box(MARBLE, [0.56, 0.9, 0.4], [0, 1.95, 0], { top: 0.8 }),
    box(MARBLE, [0.6, 0.6, 0.36], [0, 2.6, 0], { top: 1.2 }),
    box(MARBLE, [0.34, 0.36, 0.34], [0, 3.1, 0]),
    box(MARBLE, [0.18, 0.8, 0.18], [0.42, 3, 0], { turn: [0, 0, -0.5] }),
    box(MARBLE, [0.18, 0.6, 0.18], [-0.42, 2.5, 0.06], { turn: [0, 0, -0.3] }),
    block('ball', gold, [0.3, 0.3, 0.3], [0.64, 3.45, 0]),
  ], turn);

const fountain = (x: number, z: number): BufferGeometry[] =>
  at(x, z, [
    block('can', MARBLE_DARK, [6, 0.6, 6], [0, 0.3, 0]),
    block('can', 0x7fb4e6, [5.3, 0.64, 5.3], [0, 0.31, 0]),
    block('can', MARBLE, [0.7, 1.8, 0.7], [0, 1.2, 0], { top: 0.7 }),
    block('can', MARBLE, [2.6, 0.3, 2.6], [0, 2, 0], { top: 1.25 }),
    block('can', 0x7fb4e6, [2.7, 0.1, 2.7], [0, 2.16, 0]),
    block('can', MARBLE, [0.4, 0.9, 0.4], [0, 2.6, 0]),
    ...[0, 1, 2, 3, 4, 5].map((i) => box(0xcfe6ff, [0.12, 0.9, 0.12], [0.8, 3, 0], { turn: [0, 0, 0.6] }).rotateY((i * Math.PI) / 3)),
    ...[0, 1, 2, 3, 4, 5].map((i) => box(0xcfe6ff, [0.12, 1.2, 0.12], [1.75, 1.4, 0], { turn: [0, 0, 0.16] }).rotateY((i * Math.PI) / 3 + 0.5)),
  ]);

const bench = (x: number, z: number, turn: number): BufferGeometry[] =>
  at(x, z, [box(MARBLE, [2, 0.16, 0.7], [0, 0.5, 0]), box(MARBLE, [2, 0.6, 0.14], [0, 0.95, 0.3]), ...[-0.8, 0.8].map((a) => box(MARBLE_DARK, [0.2, 0.46, 0.6], [a, 0.23, 0]))], turn);

/** A table with a white cloth, and glasses in a pyramid. */
const buffet = (x: number, z: number): BufferGeometry[] =>
  at(x, z, [
    box(cream, [1.4, 0.95, 3.4], [0, 0.48, 0], { top: 0.94 }),
    ...[0, 1, 2].map((i) => block('can', 0xffe3a0, [0.9 - i * 0.28, 0.26, 0.9 - i * 0.28], [0, 1.1 + i * 0.27, -0.8])),
    block('can', 0xd9b8ff, [0.7, 0.2, 0.7], [0, 1.06, 0.4]), block('can', pink, [0.5, 0.2, 0.5], [0, 1.26, 0.4]),
    block('ball', gold, [0.36, 0.36, 0.36], [0, 1.14, 1.2]),
  ]);

/** A tall lantern. Its flame is drawn with what shines. */
const LANTERNS: [x: number, z: number][] = [[-5.6, -4], [5.6, -4], [-5.6, -28], [5.6, -28]];
const lantern = (x: number, z: number): BufferGeometry[] =>
  at(x, z, [
    block('can', night, [0.5, 0.2, 0.5], [0, 0.1, 0]),
    box(0x3a3560, [0.14, 2.4, 0.14], [0, 1.3, 0]),
    box(0x3a3560, [0.5, 0.1, 0.5], [0, 2.5, 0]),
    ...[-0.2, 0.2].flatMap((a) => [-0.2, 0.2].map((b) => box(0x3a3560, [0.05, 0.6, 0.05], [a, 2.8, b]))),
    block('cone', 0x3a3560, [0.76, 0.4, 0.76], [0, 3.3, 0]),
  ]);

function garden(): { things: BufferGeometry; shine: BufferGeometry } {
  const things = join([
    ...kerbs(MARBLE_DARK),
    ...LANTERNS.flatMap(([x, z]) => lantern(x, z)),
    ...hedge(-6.6, -6, -13.8), ...hedge(6.6, -30, -40.4), ...hedge(-6.6, -40, -47.8), ...hedge(6.6, -13, -18.2),
    ...topiary(-6.4, -16, true), ...topiary(-6.4, -26, false), ...topiary(6.4, -10.8, false), ...topiary(6.4, -20.4, true), ...topiary(6.4, -42.6, true), ...topiary(-6.4, -37.8, false),
    ...statue(-7.2, -31.6, 0.5), ...statue(7.2, -24.4, -0.5), ...statue(7.2, -46, -0.4), ...statue(-7.2, -1.4, 0.4),
    ...fountain(-14, -21), ...fountain(15, -36),
    ...bench(-8.4, -34.6, 1.2), ...bench(9.6, -28.2, -0.9), ...bench(-10.2, -14.4, 0.4),
    ...buffet(-11.6, -40), ...buffet(10.4, -7.6),
    ...tree(-17, -8, 1.6), ...tree(-19, -33, 1.8), ...tree(-13, -46, 1.2), ...tree(17, -14, 1.7), ...tree(20, -26, 1.5), ...tree(14.6, -47, 1.4),
  ], 3.4);
  const shine = mergeGeometries(LANTERNS.map(([x, z]) => box(FLAME, [0.32, 0.5, 0.32], [x, 2.8, z])));
  return { things: mergeGeometries([things, ...lane(0x8b8cb2, 0x7a7ba2, 0xdcd8ee), ...stripes(0x43806f, 0x4b8a76)]), shine };
}

/** Dark woods, and the towers of somebody even richer. */
function woods(): BufferGeometry {
  const blocks: BufferGeometry[] = [];
  for (let i = -12; i <= 12; i++) {
    const x = i * 9.4 + 3 * Math.sin(i * 5);
    const height = 9 + 3.5 * Math.sin(i * 2.7);
    blocks.push(block('ball', i % 2 ? HILLS : 0x465691, [12, height * 1.6, 6], [x, height * 0.35, 0]));
    if (i % 4 === 1) blocks.push(box(0x5566a6, [3.4, height + 8, 3], [x, (height + 8) / 2, -2]), block('cone', 0x5566a6, [5, 6, 5], [x, height + 11, -2]));
  }
  return mergeGeometries([...blocks, block('ball', 0xf6eed8, [9, 9, 1], [34, 38, -3])]);
}

function mansion(): Front {
  const [wide, high] = DOOR;
  // Pale stone, because the host wears black.
  const wall = 0xc3bce0;
  const roof = 0x4b5590;
  const windows = [-13, -9.6, -6.2, 6.2, 9.6, 13];
  const walls = join([
    box(wall, [32, 9.4, 1.4], [0, 4.7, -0.7]),
    box(MARBLE, [32.4, 0.4, 1.9], [0, 5, -0.6]),
    box(MARBLE, [33.4, 0.6, 2.4], [0, 9.6, -0.5]),
    box(roof, [32, 3, 5], [0, 11.3, -1.6], { top: 0.82 }),
    ...[-14.6, 14.6].flatMap((x) => [block('can', wall, [4.4, 13, 4.4], [x, 6.5, -0.8]), block('cone', roof, [5.6, 4.6, 5.6], [x, 15.2, -0.8]), block('ball', gold, [0.5, 0.5, 0.5], [x, 17.6, -0.8])]),
    // Four columns that carry a gable.
    ...[-4.6, -2.7, 2.7, 4.6].flatMap((x) => [block('can', MARBLE, [0.8, 8.2, 0.8], [x, 4.3, 1.7], { top: 0.88 }), box(MARBLE, [1.1, 0.4, 1.1], [x, 0.4, 1.7]), box(MARBLE, [1.1, 0.4, 1.1], [x, 8.4, 1.7])]),
    box(MARBLE, [11.4, 0.7, 3], [0, 8.9, 0.9]),
    ...[0, 1, 2, 3].map((i) => box(i % 2 ? MARBLE_DARK : MARBLE, [10.6 - i * 2.7, 0.62, 2.6], [0, 9.55 + i * 0.62, 0.9], { top: 0.78 })),
    block('ball', gold, [1, 1, 0.5], [0, 10.3, 2.2]),
    // Steps up to the door.
    box(MARBLE_DARK, [12.4, 0.12, 5], [0, 0.06, 2]), box(MARBLE, [11.4, 0.22, 4], [0, 0.11, 1.5]),
    box(MARBLE, [wide + 0.7, high + 0.5, 0.5], [0, high / 2 + 0.2, 0]),
    block('cone', MARBLE, [5, 1.1, 0.6], [0, high + 0.95, 0.05]),
    ...windows.flatMap((x) => [box(MARBLE, [2, 3.2, 0.3], [x, 2.7, 0]), box(MARBLE, [2, 2.8, 0.3], [x, 7.2, 0]), box(MARBLE_DARK, [2.3, 0.24, 0.7], [x, 5.7, 0.2])]),
    ...at(-6.8, 3.4, topiary(0, 0, true)), ...at(6.8, 3.4, topiary(0, 0, true)),
    ...at(-9.6, 3.2, statue(0, 0, 0.3)), ...at(9.6, 3.2, statue(0, 0, -0.3)),
  ], 8);
  const pane = 0xffd58a;
  const lights = mergeGeometries([
    glowBehindDoor(),
    ...windows.flatMap((x) => [-0.4, 0.4].flatMap((a) => [2, 3.4].map((y) => box(pane, [0.68, 1.2, 0.2], [x + a, y, 0.14])).concat([6.6, 7.8].map((y) => box(pane, [0.68, 1.05, 0.2], [x + a, y, 0.14]))))),
    ...[-2.1, 2.1].map((x) => block('ball', FLAME, [0.5, 0.6, 0.5], [x, 3.8, 0.6])),
    ...[-14.6, 14.6].flatMap((x) => [4, 9].map((y) => box(pane, [0.9, 1.7, 0.3], [x, y, 1.42]))),
  ]);
  return { walls, lights, door: join(doorHalf(0x6a4a9a, 0x8a68be)) };
}

export const gala: Place = {
  sky: ['#16255c', '#2f4c94', '#6a7cc0', '#a59ccc'],
  haze: 0xa59ccc,
  sun: { color: 0xffe2c0, strength: 2.1, from: [-7, 11, 8] },
  shade: { above: 0xcfd6ff, below: 0x7f7fb4, strength: 2 },
  posts: 0x3a3560,
  bulbs: [0xffe9b8, 0xffd98a, 0xffe9b8, 0xfff6e0],
  stretch: garden,
  far: woods,
  front: mansion,
  dancers: [
    [-8.6, -17.6], [-9.8, -19], [-8.2, -20.4], [-9.6, -23.4], [-9.4, -38], [-9, -41.8],
    [8.4, -5], [8.2, -8.6], [9.6, -15.6], [10.6, -32.6], [10.8, -39], [9.6, -42.4],
  ],
  fires: [],
};
