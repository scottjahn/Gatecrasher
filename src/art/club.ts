/** The second world: a street at night. The lane leads past shops and a long queue to the door of the nightclub. */
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { at, DOOR, doorHalf, flat, type Front, glowBehindDoor, kerbs, lane, type Place, STRETCH } from './scenery.ts';
import { block, box, join, type Three } from './shapes.ts';
import { COLORS } from './style.ts';

const { gold, orange, mint, sky, cream, night, silver } = COLORS;
const PAVEMENT = 0x7a6fa6;
const PAVEMENT_DARK = 0x6e6399;
const SKYLINE = 0x5c3f96;
const WALLS = [0x6a5796, 0x57508f, 0x7a5a8e, 0x4f5a94];
const LAMP = 0xffe7a8;
const WINDOW = 0xffcf7a;
/** Shops begin this far from the middle of the lane. */
const FACADE = 11.5;
const SHOP = STRETCH / 4;

/** Two posts and the rope between them. */
const rope = (x: number, from: number, to: number): BufferGeometry[] => {
  const many = Math.round((from - to) / 2);
  const gap = (from - to) / many;
  return Array.from({ length: many }, (_, i) => {
    const z = from - i * gap;
    return [
      block('can', gold, [0.14, 0.95, 0.14], [x, 0.48, z]),
      block('can', gold, [0.42, 0.08, 0.42], [x, 0.04, z]),
      box(0x9a4a9c, [0.1, 0.12, gap], [x, 0.76, z - gap / 2]),
    ];
  }).flat();
};

const lamp = (x: number, z: number): BufferGeometry[] =>
  at(x, z, [box(0x3d3570, [0.16, 4.4, 0.16], [0, 2.2, 0]), box(0x3d3570, [1.1, 0.12, 0.12], [-Math.sign(x) * 0.5, 4.4, 0]), block('can', 0x3d3570, [0.4, 0.3, 0.4], [0, 0.15, 0])]);

/** A taxi waiting at the side. */
const taxi = (x: number, z: number): BufferGeometry[] =>
  at(x, z, [
    box(0xe0a92e, [1.7, 0.66, 3.8], [0, 0.62, 0]),
    box(0xe0a92e, [1.5, 0.56, 1.9], [0, 1.2, 0.1], { top: 0.86 }),
    box(0x2c2752, [1.54, 0.36, 1.6], [0, 1.2, 0.1], { top: 0.9 }),
    box(cream, [0.6, 0.2, 0.26], [0, 1.58, 0.1]),
    ...[-0.8, 0.8].flatMap((a) => [-1.2, 1.2].map((b) => block('can', night, [0.66, 0.26, 0.66], [a, 0.33, b], { turn: [0, 0, Math.PI / 2] }))),
  ]);

const scooter = (x: number, z: number, color: number, turn: number): BufferGeometry[] =>
  at(x, z, [
    ...[-0.55, 0.55].map((b) => block('can', night, [0.46, 0.16, 0.46], [0, 0.23, b], { turn: [0, 0, Math.PI / 2] })),
    box(color, [0.36, 0.42, 0.7], [0, 0.55, 0.35]),
    box(color, [0.32, 0.12, 0.6], [0, 0.32, -0.2]),
    box(color, [0.36, 0.72, 0.14], [0, 0.68, -0.5], { turn: [-0.2, 0, 0] }),
    box(0x2c2752, [0.34, 0.12, 0.66], [0, 0.82, 0.32]),
    box(silver, [0.62, 0.08, 0.08], [0, 1.08, -0.5]),
  ], turn);

const palm = (x: number, z: number): BufferGeometry[] =>
  at(x, z, [
    block('can', cream, [0.7, 0.6, 0.7], [0, 0.3, 0], { top: 1.2 }),
    box(0x7a5a4a, [0.14, 1.4, 0.14], [0, 1.2, 0]),
    ...[0, 1, 2, 3, 4].map((i) => box(i % 2 ? 0x3f8f7a : 0x357a6c, [0.34, 0.07, 1.2], [0, 0, -0.55], { turn: [0.5, 0, 0] }).rotateY((i * Math.PI * 2) / 5).translate(0, 1.95, 0)),
  ]);

const bin = (x: number, z: number): BufferGeometry[] => at(x, z, [box(0x3f6f8c, [0.7, 0.9, 0.7], [0, 0.45, 0], { top: 1.12 }), box(0x335a74, [0.86, 0.14, 0.86], [0, 0.97, 0])]);

/** A row of shops along one side: walls, awnings and roofs. */
function shops(side: number): BufferGeometry[] {
  const x = side * FACADE;
  return [0, 1, 2, 3].flatMap((i) => {
    const n = side < 0 ? i : i + 2;
    const z = -(i + 0.5) * SHOP;
    const height = 6 + 2.2 * Math.sin(n * 2.3 + side);
    return [
      box(WALLS[n % 4], [5, height, SHOP - 0.4], [x + side * 2.5, height / 2, z]),
      box(0x453c7c, [5.4, 0.4, SHOP - 0.2], [x + side * 2.5, height, z]),
      box([orange, sky, mint, 0xb45ad0][n % 4], [1.5, 0.16, SHOP * 0.62], [x - side * 0.6, 2.75, z], { turn: [0, 0, side * 0.28] }),
      box(0x352d63, [0.24, 2.3, SHOP * 0.56], [x - side * 0.02, 1.35, z]),
    ];
  });
}

const FLAT_SIGN: Three = [0, 0, Math.PI / 2];

/** What shines over each shop: a cocktail, a heart, a star and a record. */
function signs(side: number): BufferGeometry[] {
  const x = side * (FACADE - 0.24);
  const spot = (color: number, tall: number, wide: number, y: number, z: number, turn = 0) => box(color, [0.12, tall, wide], [x, y, z], { turn: [turn, 0, 0] });
  return [0, 1, 2, 3].flatMap((i) => {
    const n = side < 0 ? i : i + 2;
    const z = -(i + 0.5) * SHOP;
    const y = 4.3;
    const sign =
      n % 4 === 0
        ? [spot(0x7dffde, 0.14, 1.5, y + 0.6, z), spot(0x7dffde, 0.14, 1.05, y + 0.2, z + 0.36, 0.8), spot(0x7dffde, 0.14, 1.05, y + 0.2, z - 0.36, -0.8), spot(0x7dffde, 0.8, 0.14, y - 0.5, z), spot(0x7dffde, 0.14, 0.7, y - 0.9, z), block('ball', 0xff7ab8, [0.16, 0.34, 0.34], [x, y + 0.45, z])]
        : n % 4 === 1
          ? [spot(0xff7ab8, 0.75, 0.75, y, z, Math.PI / 4), ...[-0.36, 0.36].map((a) => block('ball', 0xff7ab8, [0.2, 0.86, 0.86], [x, y + 0.36, z + a]))]
          : n % 4 === 2
            ? [0, 1, 2].map((k) => spot(0xffe27a, 0.2, 1.7, y, z, (k * Math.PI) / 3))
            : [block('ring', 0x9fb8ff, [1.9, 0.16, 1.9], [x, y, z], { turn: FLAT_SIGN }), block('ball', 0xff9d5a, [0.16, 0.5, 0.5], [x, y, z])];
    const panes = [-0.24, 0, 0.24].map((a) => box([0xffb46a, 0xff9ac8, 0xffd98a, 0xa9c4ff][n % 4], [0.12, 1.5, SHOP * 0.15], [x, 1.45, z + a * SHOP * 0.8]));
    return [...sign, ...panes];
  });
}

function street(): { things: BufferGeometry; shine: BufferGeometry } {
  const things = join([
    ...kerbs(0xa99cd0),
    ...shops(-1), ...shops(1),
    ...rope(-5.7, -2, -22), ...rope(5.7, -28, -46),
    ...lamp(-5.5, -26), ...lamp(5.5, -2), ...lamp(5.5, -26), ...lamp(-5.5, -47),
    ...taxi(-7.4, -33), ...taxi(7.6, -12),
    ...scooter(-7, -38.6, 0x5a86d8, 0.5), ...scooter(-7.2, -40.6, 0xd08a4a, 0.3), ...scooter(7, -18.4, 0x4fb39c, -0.4),
    ...palm(-9.9, -24), ...palm(9.9, -24), ...palm(9.9, -47.4), ...palm(-9.9, -47.4), ...palm(6.4, -21.4),
    ...bin(-6.4, -44), ...bin(9.6, -5.4),
  ], 5);
  const lampLight = ([[-5.5, -26], [5.5, -2], [5.5, -26], [-5.5, -47]] as const).map(([x, z]) => box(LAMP, [0.7, 0.14, 0.3], [x - Math.sign(x) * 0.8, 4.3, z]));
  const ground = [
    ...lane(0x857ba6, 0x746a96, 0xd6cbe8),
    ...[-1, 1].flatMap((side) => Array.from({ length: 12 }, (_, i) => flat(i % 2 ? PAVEMENT : PAVEMENT_DARK, 60, 4, side * 34, -0.01, -i * 4 - 2))),
    // Light from the shop windows on the pavement.
    ...[-1, 1].flatMap((side) => [0, 1, 2, 3].map((i) => flat([0xb08a9c, 0xb07fb0, 0xb3a090, 0x8f92c4][(side < 0 ? i : i + 2) % 4], 2.6, 6, side * (FACADE - 1.5), 0, -(i + 0.5) * SHOP))),
  ];
  return { things: mergeGeometries([things, ...ground]), shine: mergeGeometries([...signs(-1), ...signs(1), ...lampLight]) };
}

/** Towers with a few lit windows. */
function skyline(): BufferGeometry {
  return mergeGeometries(
    Array.from({ length: 25 }, (_, n) => {
      const i = n - 12;
      const x = i * 9.5 + 3 * Math.sin(i * 5);
      const height = 13 + 8 * Math.sin(i * 2.7) + 4 * Math.sin(i * 1.3);
      return [
        box(i % 2 ? SKYLINE : 0x4f3588, [8, height, 4], [x, height / 2, 0]),
        ...[0, 1, 2, 3].flatMap((k) => ((i * 7 + k * 3) % 5 < 2 ? [box(WINDOW, [0.9, 1, 0.3], [x - 2.4 + k * 1.6, height * (0.45 + ((k * 3 + n) % 4) * 0.13), 2.1])] : [])),
      ];
    }).flat(),
  );
}

function club(): Front {
  const [wide, high] = DOOR;
  // Pale enough that a boss in blue can be seen in front of it.
  const wall = 0xa08fd2;
  const walls = join([
    box(wall, [30, 8.4, 1.4], [0, 4.2, -0.7]),
    ...[-12, -8.6, -5.2, 5.2, 8.6, 12].map((x) => box(0x7d6bb8, [0.9, 8.4, 0.5], [x, 4.2, 0.1])),
    box(0x574a94, [31, 1, 2.4], [0, 8.7, -0.4]),
    box(0x574a94, [15, 2.8, 2], [0, 10.4, -0.6]),
    // The roof over the entrance, on two posts.
    box(0x4a3f86, [8.6, 0.8, 3.6], [0, 5.4, 1.4]),
    ...[-3.7, 3.7].map((x) => block('can', gold, [0.3, 5, 0.3], [x, 2.6, 2.8])),
    box(0x6a5ca8, [9, 0.2, 5], [0, 0.1, 1.8]),
    box(0x574a94, [wide + 0.8, high + 0.5, 0.5], [0, high / 2 + 0.2, 0]),
    // Speakers as high as a house.
    ...[-10.3, 10.3].flatMap((x) => [box(0x2f2852, [3.4, 5.6, 1.6], [x, 2.8, 1]), ...[1.6, 4].map((y) => block('can', 0x8d82c4, [2.2, 0.2, 2.2], [x, y, 1.85], { turn: [Math.PI / 2, 0, 0] })), ...[1.6, 4].map((y) => block('can', 0x2f2852, [1.2, 0.3, 1.2], [x, y, 1.9], { turn: [Math.PI / 2, 0, 0] }))]),
    ...at(-6.6, 3.6, palm(0, 0)), ...at(6.6, 3.6, palm(0, 0)),
  ], 7);
  const bar = (i: number) => 0.7 + 1.5 * Math.abs(Math.sin(i * 1.9));
  const lights = mergeGeometries([
    glowBehindDoor(0xffc4ec),
    // A row of bars, as on a stereo, a disco ball over them, and arrows to the door.
    ...Array.from({ length: 16 }, (_, i) => box([0xff7ab8, 0xffb46a, 0xffe27a, 0x7dffde, 0x8fb4ff][i % 5], [0.62, bar(i), 0.2], [(i - 7.5) * 0.86, 9.2 + bar(i) / 2, 0.5])),
    block('ball', 0xe8f0ff, [3.4, 3.4, 3.4], [0, 13.4, -0.4]),
    ...[-0.9, 0, 0.9].flatMap((y) => [0, 1, 2, 3].map((i) => box([0xff9ac8, 0x9fd8ff, 0xffe9a8, 0xb9a4ff][(i + Math.round(y * 2) + 4) % 4], [0.5, 0.5, 0.16], [(i - 1.5) * 0.72, 13.4 + y, 1.18 - Math.abs(y) * 0.35 - Math.abs(i - 1.5) * 0.16]))),
    box(0xff7ab8, [8.7, 0.2, 0.2], [0, 5.9, 3.2]), box(0x7dffde, [8.7, 0.2, 0.2], [0, 5, 3.2]),
    ...[-1, 1].flatMap((side) => [0, 1, 2].flatMap((i) => [0.5, -0.5].map((lean) => box(0xffe27a, [0.95, 0.2, 0.16], [side * (4.9 + i * 0.9), 6.9 + lean * 0.62, 0.4], { turn: [0, 0, side * lean * 1.7] })))),
  ]);
  return { walls, lights, door: join(doorHalf(0x463a86, 0x6a5cc0)) };
}

export const nightclub: Place = {
  sky: ['#171040', '#35206e', '#6a3a9e', '#9a5cb8'],
  haze: 0x9a5cb8,
  sun: { color: 0xffc6e6, strength: 2, from: [-6, 11, 8] },
  shade: { above: 0xcdbcff, below: 0x8a5cae, strength: 2.1 },
  posts: 0x3d3570,
  bulbs: [0xff7ab8, 0x8fb4ff, 0x7dffde, 0xc79bff],
  stretch: street,
  far: skyline,
  front: club,
  dancers: [
    [-7.2, -4], [-7.4, -6.2], [-7, -8.4], [-7.3, -10.8], [-7.1, -13.2], [-7.4, -16.4], [-7, -19.6],
    [7.2, -30], [7.4, -33], [7, -36.4], [7.3, -40], [7.1, -43.6],
  ],
  fires: [[-9, 0.2, -30], [8.8, 0.2, -8.6]],
};
