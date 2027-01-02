/** The fifth world: the party to end all parties, on the moon. The lane is a walkway between craters, and a base lies at the end of it. */
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { at, DOOR, doorHalf, type Front, glowBehindDoor, kerbs, lane, type Place, stripes } from './scenery.ts';
import { block, box, join } from './shapes.ts';
import { COLORS } from './style.ts';

const { gold, orange, pink, sky, cream, silver } = COLORS;
const DUST = 0x9c9dba;
const DUST_DARK = 0x8d8eae;
const ROCK = 0x83849f;
const WHITE = 0xdfe3f2;
const STEEL = 0x8e97ba;
const DARK = 0x3b4374;
/** Dark enough that an astronaut in white can be seen in front of it. */
const SHELL = 0x54609f;
const GLASS = 0xffe2a0;

/** A wall of dust around a hole. */
const crater = (x: number, z: number, size: number): BufferGeometry[] =>
  at(x, z, [block('ring', DUST, [size, size * 0.2, size], [0, 0, 0]), block('can', 0x73749a, [size * 0.72, 0.06, size * 0.72], [0, 0, 0])]);

const rocks = (x: number, z: number, size: number): BufferGeometry[] =>
  at(x, z, [
    block('ball', ROCK, [1.5 * size, 1.2 * size, 1.3 * size], [0, 0.35 * size, 0]),
    block('ball', DUST_DARK, [0.9 * size, 0.7 * size, size], [0.9 * size, 0.2 * size, 0.3 * size]),
    block('ball', ROCK, [0.5 * size, 0.4 * size, 0.5 * size], [-0.8 * size, 0.12 * size, 0.5 * size]),
  ]);

/** A tent with air in it, its way in towards the lane. What shines through its windows is in `shine`. */
const TENTS: [x: number, z: number, color: number][] = [[-9.4, -12, SHELL], [9.8, -33, 0x7a5aa0], [-15, -40, 0x4f7a9a]];
const tent = (x: number, z: number, color: number): BufferGeometry[] =>
  at(x, z, [
    block('ball', color, [6, 6, 6], [0, 0, 0]),
    block('ring', WHITE, [6.4, 0.4, 6.4], [0, 0.1, 0]),
    box(WHITE, [6.16, 0.2, 0.3], [0, 0, 0]),
    // The tunnel in front of it.
    block('can', WHITE, [2, 2.4, 2], [2.9, 0.7, 0], { turn: [0, 0, Math.PI / 2] }),
    block('can', DARK, [1.5, 2.5, 1.5], [2.95, 0.7, 0], { turn: [0, 0, Math.PI / 2] }),
    box(STEEL, [0.1, 1.4, 0.1], [0, 3.5, 0]),
    block('ball', orange, [0.34, 0.34, 0.34], [0, 4.3, 0]),
  ], x < 0 ? 0 : Math.PI);

const dish = (x: number, z: number, turn: number): BufferGeometry[] =>
  at(x, z, [
    ...[-0.5, 0, 0.5].map((a) => box(STEEL, [0.12, 2, 0.12], [a, 0.9, a ? 0.3 : -0.4], { turn: [a ? -0.25 : 0.3, 0, a * 0.5] })),
    block('can', WHITE, [3, 0.5, 3], [0, 2.5, 0.3], { top: 0.4, turn: [-2.1, 0, 0] }),
    box(STEEL, [0.08, 0.08, 1.3], [0, 2.9, 0.9], { turn: [-0.5, 0, 0] }),
    block('ball', orange, [0.3, 0.3, 0.3], [0, 3.2, 1.5]),
  ], turn);

/** A car for the moon, with fat wheels and a flag. */
const buggy = (x: number, z: number, color: number, turn: number): BufferGeometry[] =>
  at(x, z, [
    ...[-0.85, 0.85].flatMap((a) => [-1.1, 1.1].map((b) => block('can', DARK, [0.95, 0.44, 0.95], [a, 0.48, b], { turn: [0, 0, Math.PI / 2] }))),
    box(color, [1.3, 0.3, 3], [0, 0.72, 0]),
    ...[-0.34, 0.34].flatMap((a) => [box(WHITE, [0.5, 0.14, 0.5], [a, 0.96, 0.2]), box(WHITE, [0.5, 0.6, 0.12], [a, 1.26, 0.46])]),
    box(STEEL, [0.08, 0.8, 0.08], [0, 1.1, -0.9], { turn: [0.5, 0, 0] }),
    box(STEEL, [0.06, 1.8, 0.06], [0.55, 1.7, 1.3]),
    box(pink, [0.05, 0.36, 0.6], [0.55, 2.4, 1]),
  ], turn);

const rocket = (x: number, z: number, size: number, color: number): BufferGeometry[] =>
  at(x, z, [
    block('can', WHITE, [1.8 * size, 4.6 * size, 1.8 * size], [0, 3 * size, 0], { top: 0.82 }),
    block('cone', color, [1.5 * size, 1.9 * size, 1.5 * size], [0, 6.2 * size, 0]),
    block('can', color, [1.84 * size, 0.5 * size, 1.84 * size], [0, 1.7 * size, 0]),
    block('can', DARK, [1.2 * size, 0.6 * size, 1.2 * size], [0, 0.5 * size, 0], { top: 0.7 }),
    block('ball', sky, [0.7 * size, 0.7 * size, 0.3 * size], [0, 4 * size, 0.78 * size]),
    ...[0, 1, 2].map((i) => box(color, [0.16 * size, 1.9 * size, 1.1 * size], [0, size, 1.15 * size], { top: 0.6 }).rotateY((i * Math.PI * 2) / 3 + Math.PI / 3)),
  ]);

/** Somebody was here first, and left a flag. */
const flag = (x: number, z: number, color: number): BufferGeometry[] =>
  at(x, z, [box(STEEL, [0.1, 2.6, 0.1], [0, 1.3, 0]), box(color, [1.2, 0.72, 0.06], [0.62, 2.2, 0]), block('ball', cream, [0.34, 0.34, 0.1], [0.6, 2.2, 0.02]), block('ball', DUST, [0.8, 0.3, 0.8], [0, 0.04, 0])]);

const panels = (x: number, z: number, turn: number): BufferGeometry[] =>
  at(x, z, [
    box(STEEL, [0.14, 1.2, 0.14], [0, 0.6, 0]),
    ...[-1.15, 1.15].flatMap((a) => [box(0x3f5fae, [2, 0.1, 1.4], [a, 1.4, 0], { turn: [0.6, 0, 0] }), box(WHITE, [2, 0.13, 0.07], [a, 1.4, 0], { turn: [0.6, 0, 0] }), box(WHITE, [0.07, 0.13, 1.4], [a, 1.4, 0], { turn: [0.6, 0, 0] })]),
  ], turn);

/** A ball of mirrors on three legs, because no party is complete without one. */
const MIRRORS: [x: number, z: number][] = [[-7.4, -25.6], [7.2, -8.4]];
const mirror = (x: number, z: number): BufferGeometry[] =>
  at(x, z, [...[0, 1, 2].map((i) => box(STEEL, [0.1, 1.5, 0.1], [0, 0.7, 0.34], { turn: [-0.45, 0, 0] }).rotateY((i * Math.PI * 2) / 3)), block('ball', silver, [1.3, 1.3, 1.3], [0, 1.9, 0])]);

/** A lamp that marks the way. */
const BEACONS: [x: number, z: number][] = [[-5.6, -2], [5.6, -14], [-5.6, -32], [5.6, -44]];
const beacon = (x: number, z: number): BufferGeometry[] => at(x, z, [block('can', DARK, [0.6, 0.5, 0.6], [0, 0.25, 0], { top: 0.7 }), box(STEEL, [0.14, 1, 0.14], [0, 0.9, 0])]);

function craters(): { things: BufferGeometry; shine: BufferGeometry } {
  const things = join([
    ...kerbs(0xb9bcd6),
    ...BEACONS.flatMap(([x, z]) => beacon(x, z)),
    ...MIRRORS.flatMap(([x, z]) => mirror(x, z)),
    ...TENTS.flatMap((place) => tent(...place)),
    ...crater(-7.4, -6, 3), ...crater(8.4, -20.6, 3.8), ...crater(-8.6, -33.6, 4.4), ...crater(8, -43.6, 3), ...crater(-17, -25, 6), ...crater(19, -40, 7), ...crater(-20, -6, 5),
    ...rocks(-6.2, -18, 0.8), ...rocks(6.4, -26.6, 0.9), ...rocks(-12.6, -46.4, 1.5), ...rocks(13.4, -13.6, 1.6), ...rocks(6, -2.4, 0.6), ...rocks(-5.9, -46.4, 0.7), ...rocks(16, -27, 2),
    ...dish(-11.6, -21.6, 0.9), ...dish(12.6, -43.6, -0.7),
    ...buggy(-7, -38.6, orange, 0.5), ...buggy(7.6, -16, sky, -0.3),
    ...rocket(13.4, -5, 1.15, 0xc9743a), ...rocket(-21, -15, 1.5, 0x7a5aa8), ...rocket(21, -22, 1.3, 0x4a7ab0),
    ...flag(-6.4, -28.6, gold), ...flag(6.6, -39, sky), ...panels(10.8, -24, -0.3), ...panels(-10.6, -2.6, 0.4),
  ], 4);
  const shine = mergeGeometries([
    ...BEACONS.map(([x, z]) => block('ball', GLASS, [0.46, 0.46, 0.46], [x, 1.55, z])),
    // Round windows, and light in the tunnels.
    ...TENTS.flatMap(([x, z]) => {
      const side = x < 0 ? 1 : -1;
      return [box(GLASS, [0.1, 0.9, 0.8], [x + side * 4.18, 0.7, z]), ...[-0.9, 0.9].map((turn) => block('ball', GLASS, [0.5, 0.9, 0.9], [side * 2.55, 1.5, 0]).rotateY(turn).translate(x, 0, z))];
    }),
    ...MIRRORS.flatMap(([x, z], k) => [0, 1, 2, 3, 4, 5].map((i) => box([0xff9ac8, 0x9fd8ff, 0xffe9a8][(i + k) % 3], [0.2, 0.2, 0.06], [((i % 3) - 1) * 0.34, 1.75 + Math.floor(i / 3) * 0.36, 0.58 - Math.abs((i % 3) - 1) * 0.1]).translate(x, 0, z))),
  ]);
  return { things: mergeGeometries([things, ...lane(0x8a8fb4, 0x787da4, 0xe2e5f8), ...stripes(DUST, DUST_DARK)]), shine };
}

/** Mountains without any air in front of them, the stars, and where everybody came from. */
function space(): BufferGeometry {
  const blocks: BufferGeometry[] = [];
  for (let i = -9; i <= 9; i++) {
    const x = i * 13 + 4 * Math.sin(i * 5);
    const height = 9 + 5 * Math.sin(i * 2.7);
    blocks.push(block('cone', i % 2 ? 0x6570ae : 0x5b66a4, [24, height * 1.5, 6], [x, height * 0.75 - 1, 0]));
  }
  for (let i = 0; i < 46; i++) {
    const size = 0.34 + 0.3 * ((i * 0.37) % 1);
    blocks.push(box(i % 5 ? 0xeef1ff : 0xffe2a0, [size, size, 0.1], [(((i * 0.618) % 1) - 0.5) * 190, 15 + ((i * 0.755) % 1) * 34, -5]));
  }
  const earth = [
    block('ball', 0x4f8fe0, [15, 15, 2], [0, 0, 0]),
    block('ball', 0x5fb886, [6, 5, 2], [-2.6, 2.4, 0.5]), block('ball', 0x5fb886, [4, 6, 2], [2.6, -2.2, 0.5]), block('ball', 0x5fb886, [3, 2, 2], [-3.4, -3.4, 0.4]),
    block('ball', 0xf2f6ff, [7, 1.3, 2], [1.6, 3.6, 0.7]), block('ball', 0xf2f6ff, [8, 1.2, 2], [-1.6, -0.6, 0.7]), block('ball', 0xf2f6ff, [5, 1, 2], [1.4, -5, 0.6]),
  ];
  return mergeGeometries([...blocks, ...earth.map((part) => part.translate(-16.5, 9, -3))]);
}

function base(): Front {
  const [wide, high] = DOOR;
  const dome = (x: number, size: number, z = -3) => [
    block('ball', SHELL, [size, size * 1.1, size * 0.8], [x, 0, z]),
    block('ring', WHITE, [size * 1.04, 0.7, size * 0.84], [x, 0.4, z]),
    // Ribs that run over it.
    ...[-0.42, 0, 0.42].map((lean) => block('ring', STEEL, [size * 1.02, 0.34, size * 1.12], [0, 0, 0], { turn: [Math.PI / 2, lean * 1.6, 0] }).translate(x, 0, z + 0.4)),
  ];
  const windows = [-13.6, -10.4, 10.4, 13.6];
  const walls = join([
    ...dome(0, 21, -5), ...dome(-14, 12), ...dome(14, 12),
    // The lock: a thick collar around the door.
    box(SHELL, [9.6, 6.4, 3.4], [0, 3.2, -1.7]),
    box(WHITE, [10.2, 0.5, 3.8], [0, 6.5, -1.6]),
    ...[-4.9, 4.9].map((x) => block('can', STEEL, [0.9, 6.6, 0.9], [x, 3.3, 0.1])),
    box(WHITE, [wide + 0.9, high + 0.6, 0.5], [0, high / 2 + 0.2, 0]),
    ...[-3, 3].flatMap((x) => [0, 1, 2, 3].map((i) => box(i % 2 ? gold : 0x2c3160, [0.5, 0.66, 0.2], [x, 0.9 + i * 0.72, 0.12], { turn: [0, 0, 0.5] }))),
    box(0x767ca6, [12, 0.16, 5], [0, 0.08, 2]), box(0x8a90b8, [10.6, 0.24, 4], [0, 0.12, 1.5]),
    // What listens for anyone who was not invited.
    box(STEEL, [0.3, 5, 0.3], [-6.4, 10.5, -4]), block('can', WHITE, [5, 0.9, 5], [-6.4, 13.4, -3.6], { top: 0.4, turn: [-2, 0, 0] }),
    box(STEEL, [0.24, 6, 0.24], [5.6, 12.4, -4]), box(STEEL, [1.8, 0.16, 0.16], [5.6, 13.6, -4]), box(STEEL, [1.1, 0.16, 0.16], [5.6, 14.6, -4]),
    // How everybody else got here.
    ...rocket(-22, -3, 1.9, 0xc9743a), ...rocket(23, -4, 2.2, 0x7a5aa8),
    ...flag(-7.4, 3.4, gold), ...flag(6.6, 3.4, pink),
  ], 8);
  const lights = mergeGeometries([
    glowBehindDoor(0xfff0c0),
    ...windows.map((x) => block('ball', GLASS, [1.5, 1.5, 0.6], [x, 2.6, 2.1 - Math.abs(Math.abs(x) - 12) * 0.2])),
    ...[-6.6, -3.3, 0, 3.3, 6.6].map((x) => block('ball', GLASS, [1.5, 1.2, 0.6], [x, 8.4 - Math.abs(x) * 0.12, 1.4 - Math.abs(x) * 0.28])),
    block('ball', 0xff9d5a, [0.6, 0.6, 0.6], [5.6, 15.6, -4]),
    // Arrows to the door, which is as far as anyone can go.
    ...[-1, 1].flatMap((side) => [0, 1].flatMap((i) => [0.5, -0.5].map((lean) => box(0x9fd8ff, [0.9, 0.18, 0.16], [side * (2.6 + i * 0.9), 5.6 + lean * 0.5, 0.2], { turn: [0, 0, side * lean * 1.6] })))),
  ]);
  return { walls, lights, door: join(doorHalf(0xc77a3a, 0xe09a55)) };
}

export const moonbase: Place = {
  sky: ['#070a26', '#161d55', '#38468f', '#7884bf'],
  haze: 0x7884bf,
  sun: { color: 0xfff4e0, strength: 2.5, from: [-7, 10, 8] },
  shade: { above: 0xbfc8ff, below: 0x6a6da6, strength: 1.8 },
  posts: 0x59608f,
  bulbs: [0x9fd8ff, 0xffe2a0, 0xffa0cc, 0xc9b4ff],
  stretch: craters,
  far: space,
  front: base,
  dancers: [
    [-5.9, -12], [-6.6, -14.4], [-6.2, -24], [-8.8, -27.2], [-7.4, -41.8], [-9.2, -43.4],
    [8.4, -6.6], [8.6, -9.8], [6.2, -11.4], [6.4, -31.6], [6.8, -34.4], [8.6, -40.4],
  ],
  fires: [],
};
