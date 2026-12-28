/** The third world: a harbour in the morning. The lane is the pier, with boats on both sides, and the yacht lies at the end of it. */
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LANE_WIDTH } from '../sim/rules.ts';
import { at, DOOR, doorHalf, flat, type Front, glowBehindDoor, kerbs, lane, type Place, STRETCH, stripes } from './scenery.ts';
import { block, box, join } from './shapes.ts';
import { COLORS } from './style.ts';

const { gold, orange, pink, mint, sky, cream, night, siren } = COLORS;
const PLANK = 0xa98a78;
const PLANK_DARK = 0x8d7164;
const NAVY = 0x2f4a80;
const WHITE = 0xf2efe8;
const SEA = -0.55;

const pile = (x: number, z: number): BufferGeometry[] =>
  at(x, z, [block('can', 0x6f5648, [0.44, 1.5, 0.44], [0, 0.05, 0]), block('can', WHITE, [0.48, 0.16, 0.48], [0, 0.72, 0])]);

/** A wooden deck on the water, level with the pier, for people to dance on. */
const raft = (x: number, z: number, width: number, length: number): BufferGeometry[] =>
  at(x, z, [
    box(PLANK, [width, 0.2, length], [0, -0.1, 0]),
    ...Array.from({ length: Math.floor(length / 0.9) }, (_, i) => box(PLANK_DARK, [width, 0.03, 0.08], [0, 0.01, -length / 2 + (i + 0.5) * 0.9])),
    ...[-1, 1].flatMap((a) => [-1, 1].map((b) => block('can', sky, [0.5, 0.9, 0.5], [(a * width) / 2.2, -0.4, (b * length) / 2.2]))),
  ]);

/** A sailing boat with its bow to the pier or away from it. */
const sailer = (x: number, z: number, size: number, color: number, turn: number): BufferGeometry[] =>
  at(x, z, [
    box(color, [1.7 * size, 0.8 * size, 4.6 * size], [0, SEA + 0.35 * size, 0], { top: 1.18 }),
    box(WHITE, [1.9 * size, 0.12 * size, 5 * size], [0, SEA + 0.8 * size, 0]),
    box(WHITE, [1 * size, 0.5 * size, 1.7 * size], [0, SEA + 1.05 * size, 0.6 * size], { top: 0.8 }),
    box(0x9a7a62, [0.12 * size, 6.6 * size, 0.12 * size], [0, SEA + 4 * size, -0.5 * size]),
    box(0x9a7a62, [0.1 * size, 0.1 * size, 2.6 * size], [0, SEA + 1.7 * size, 0.8 * size]),
    // Two sails, narrower the higher they are.
    ...[0, 1, 2, 3].map((i) => box(i % 2 ? color : WHITE, [0.07 * size, 1.12 * size, (2.4 - i * 0.58) * size], [0, SEA + (2.4 + i * 1.12) * size, (0.85 - i * 0.29) * size])),
    block('cone', orange, [0.5 * size, 0.36 * size, 0.5 * size], [0, SEA + 7.4 * size, -0.5 * size], { turn: [0, 0, Math.PI / 2] }),
  ], turn);

const speedboat = (x: number, z: number, color: number, turn: number): BufferGeometry[] =>
  at(x, z, [
    box(WHITE, [1.8, 0.8, 4], [0, SEA + 0.35, 0], { top: 1.15 }),
    box(color, [2.02, 0.16, 4.3], [0, SEA + 0.72, 0]),
    box(0x7fa8c8, [1.5, 0.5, 0.12], [0, SEA + 1.1, -0.5], { turn: [0.5, 0, 0] }),
    ...[0.2, 1.1].map((b) => box(color, [1.3, 0.4, 0.5], [0, SEA + 0.95, b])),
    box(night, [0.5, 0.8, 0.5], [0, SEA + 0.8, 2.1]),
  ], turn);

const parasol = (x: number, z: number, color: number): BufferGeometry[] =>
  at(x, z, [box(WHITE, [0.1, 2.5, 0.1], [0, 1.25, 0]), block('cone', color, [2.8, 0.7, 2.8], [0, 2.65, 0]), block('ball', cream, [0.18, 0.18, 0.18], [0, 3.02, 0])]);

const lounger = (x: number, z: number, color: number, turn: number): BufferGeometry[] =>
  at(x, z, [box(WHITE, [0.7, 0.12, 1.5], [0, 0.34, 0]), box(color, [0.62, 0.12, 1.4], [0, 0.44, 0]), box(color, [0.62, 0.8, 0.14], [0, 0.72, 0.72], { turn: [0.5, 0, 0] }), box(WHITE, [0.6, 0.3, 0.1], [0, 0.15, -0.5])], turn);

const lifebelt = (x: number, z: number): BufferGeometry[] =>
  at(x, z, [box(PLANK_DARK, [0.12, 1.3, 0.12], [0, 0.65, 0]), block('ring', orange, [0.8, 0.18, 0.8], [0, 1.1, 0.12], { turn: [Math.PI / 2, 0, 0] })]);

const buoy = (x: number, z: number, color: number): BufferGeometry[] =>
  at(x, z, [block('ball', color, [1, 0.8, 1], [0, SEA + 0.15, 0]), block('cone', color, [0.6, 1, 0.6], [0, SEA + 0.8, 0]), block('ball', cream, [0.24, 0.24, 0.24], [0, SEA + 1.35, 0])]);

const chest = (x: number, z: number): BufferGeometry[] => at(x, z, [box(0x4d8fb8, [0.9, 0.5, 0.6], [0, 0.25, 0]), box(WHITE, [0.94, 0.14, 0.64], [0, 0.56, 0])]);

function harbour(): BufferGeometry {
  const things = join([
    ...kerbs(0xd8c6b0),
    ...Array.from({ length: 8 }, (_, i) => [...pile(-4.5, -i * 6 - 3), ...pile(4.5, -i * 6 - 3)]).flat(),
    ...raft(-8.6, -19, 7.4, 11), ...raft(8.8, -39, 7.8, 12), ...raft(8.2, -6, 6.6, 7),
    ...parasol(-10.6, -16, orange), ...parasol(10.8, -42, sky), ...parasol(9.6, -7.4, 0xe8b04a),
    ...lounger(-10.4, -22.4, mint, 0.4), ...lounger(10.6, -36, gold, -0.5), ...lounger(7.2, -4.6, sky, 0.2),
    ...lifebelt(-5.1, -13.6), ...lifebelt(5.1, -33), ...chest(-5.8, -23.4), ...chest(6, -44), ...chest(6, -9),
    ...sailer(-9.4, -5.4, 1, NAVY, 0.25), ...sailer(-10.4, -33, 1.25, 0x2f8f9a, -0.2), ...sailer(10.6, -19, 1.2, 0xc9743a, 0.2), ...sailer(-22, -20, 1.9, 0x7a5aa8, 1.1), ...sailer(24, -32, 2.1, NAVY, -0.9), ...sailer(21, -3, 1.7, 0x2f8f9a, 0.6),
    ...speedboat(-7.6, -42.6, sky, 0.12), ...speedboat(7.8, -26.8, orange, -0.15), ...speedboat(-17, -46, gold, 1.2),
    ...buoy(-14.4, -12, orange), ...buoy(15, -28, gold), ...buoy(-15.6, -39, gold), ...buoy(15.6, -12.6, orange),
  ], 4);
  // Deep water, with a lighter band of it along the pier.
  const water = [...stripes(0x3a8fb6, 0x4299bd, SEA), ...[-1, 1].map((side) => flat(0x55a9c6, 1.6, STRETCH, side * (LANE_WIDTH / 2 + 0.9), SEA + 0.01, -STRETCH / 2))];
  return mergeGeometries([things, ...lane(0x9c8378, 0x86706a, 0xdccbb8), ...water]);
}

/** Islands and a lighthouse on the horizon. */
function islands(): BufferGeometry {
  const hills = 0x8fb0c8;
  const blocks: BufferGeometry[] = [];
  for (let i = -5; i <= 5; i++) {
    const x = i * 24 + 7 * Math.sin(i * 5);
    const height = 8 + 5 * Math.sin(i * 2.7);
    blocks.push(block('ball', hills, [30, height * 1.8, 6], [x, 0, 0]), block('ball', 0x9dbcd0, [18, height * 1.3, 6], [x + 11, 0, 1]));
  }
  return mergeGeometries([...blocks, box(0xe9eef0, [2.4, 13, 2.4], [-31, 11, 2], { top: 0.7 }), box(0xd98a7a, [2.6, 2.4, 2.6], [-31, 12, 2], { top: 0.9 }), block('cone', 0xd98a7a, [3, 2.4, 3], [-31, 18.6, 2])]);
}

/** The yacht, side on, with its boarding door open to the pier. */
function yacht(): Front {
  const [wide, high] = DOOR;
  const deck = (y: number, width: number, height: number, z = -1.6) => [box(WHITE, [width, height, 3.4], [0, y + height / 2, z], { top: 0.96 }), box(0xd9d3c8, [width + 1, 0.24, 4], [0, y + height, z])];
  const portholes = [-14, -11.4, -8.8, -6.2, 6.2, 8.8, 11.4, 14];
  const walls = join([
    // A dark hull, so that a captain in white can be seen in front of it.
    box(NAVY, [35, 6.2, 2], [0, 2.6, -1], { top: 1.08 }),
    box(gold, [37.9, 0.26, 2.3], [0, 5.5, -1]),
    box(siren, [34.4, 0.7, 1.9], [0, -0.2, -0.94]),
    ...portholes.map((x) => block('can', WHITE, [1.5, 0.3, 1.5], [x, 3.4, 0.1], { turn: [Math.PI / 2, 0, 0] })),
    ...deck(5.7, 27, 2.6), ...deck(8.4, 19, 2.3), ...deck(10.8, 10, 1.9),
    // Railings, a funnel, a mast and little boats.
    ...Array.from({ length: 19 }, (_, i) => box(WHITE, [0.1, 0.9, 0.1], [(i - 9) * 1.95, 6.2, 0.2])),
    box(WHITE, [36, 0.1, 0.12], [0, 6.6, 0.2]),
    block('can', NAVY, [2.4, 3.4, 2.4], [-3, 14, -1.8]), block('can', gold, [2.5, 0.7, 2.5], [-3, 14.6, -1.8]),
    box(WHITE, [0.2, 5, 0.2], [2.6, 15, -1.6]), box(WHITE, [2.2, 0.16, 0.16], [2.6, 16, -1.6]),
    ...[-11.6, 11.6].map((x) => box(orange, [3.6, 0.9, 1.1], [x, 9, -0.2], { top: 1.15 })),
    ...Array.from({ length: 16 }, (_, i) => block('cone', [gold, pink, mint, sky, orange][i % 5], [0.6, 0.7, 0.1], [(i - 7.5) * 1.9, 12.4 + 3.6 * (1 - Math.abs(i - 7.5) / 7.5) - 5, 0.4], { turn: [Math.PI, 0, 0] })),
    // The way in: a landing, a frame and a ramp with a rope on both sides.
    box(PLANK, [9, 0.22, 4.4], [0, 0.11, 1.8]),
    box(WHITE, [wide + 0.7, high + 0.5, 0.5], [0, high / 2 + 0.2, 0]),
    ...[-2.6, 2.6].flatMap((x) => [1, 2.4, 3.8].map((z) => block('can', gold, [0.16, 1, 0.16], [x, 0.7, z]))),
    ...[-2.6, 2.6].map((x) => box(0x4d6fb0, [0.12, 0.14, 2.8], [x, 1.05, 2.4])),
    ...parasol(-6.6, 2.8, orange), ...parasol(6.6, 2.8, sky),
  ], 6);
  const lights = mergeGeometries([
    glowBehindDoor(0xfff3cf),
    ...portholes.map((x) => block('can', 0xffe6a0, [1.05, 0.34, 1.05], [x, 3.4, 0.14], { turn: [Math.PI / 2, 0, 0] })),
    ...Array.from({ length: 10 }, (_, i) => box(0x9fd4ee, [1.9, 1.1, 0.2], [(i - 4.5) * 2.5, 7.1, 0.16])),
    ...Array.from({ length: 7 }, (_, i) => box(0x9fd4ee, [1.9, 1, 0.2], [(i - 3) * 2.4, 9.6, 0.16])),
    box(0x9fd4ee, [8, 0.9, 0.2], [0, 11.9, 0.16]),
  ]);
  return { walls, lights, door: join(doorHalf(0xb9743f, 0xd9975a)) };
}

export const marina: Place = {
  sky: ['#4a8fd6', '#7db8e8', '#bfe0f0', '#d9e6ea'],
  haze: 0xd9e6ea,
  sun: { color: 0xfff0d0, strength: 2.6, from: [-6, 12, 8] },
  shade: { above: 0xe2f0ff, below: 0x8fa8b0, strength: 1.8 },
  posts: 0x8a6f60,
  bulbs: [gold, 0xff8a5a, 0x7fd8f0, cream],
  stretch: () => ({ things: harbour(), shine: null }),
  far: islands,
  front: yacht,
  dancers: [
    [-7.2, -15.6], [-8.6, -17.6], [-7, -20], [-9.2, -20.4], [-7.6, -23.2],
    [7.4, -35], [8.8, -37.4], [7.2, -39.4], [9.4, -40.4], [7.8, -43], [7.2, -7.4], [8.8, -4.6],
  ],
  fires: [],
};
