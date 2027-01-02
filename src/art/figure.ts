/**
 * The character kit. A person is a plan, which says how big the limbs are and where they hang, and a list of parts. Every
 * part knows which limb it is on, so the shader can swing it. `docs/STYLE.md` has the rules.
 */
import type { BufferGeometry } from 'three';
import type { BossKind, GuardKind } from '../sim/rules.ts';
import { block, fill, join, type Look, type ShapeName, type Three } from './shapes.ts';
import { COLORS } from './style.ts';

/** Even numbers are on the left. The shader in `render/figures.ts` counts on this order. */
export const LIMBS = { body: 0, head: 1, leftArm: 2, rightArm: 3, leftLeg: 4, rightLeg: 5 } as const;
export type Limb = keyof typeof LIMBS;

/** Cloth and skin take on the colours of each person. The shader counts on these numbers. */
const PAINTS = { cloth: 1, skin: 2 } as const;
type Paint = number | keyof typeof PAINTS;

/** The point each limb turns around. */
type Plan = Record<Limb, Three>;

interface Part {
  limb: Limb;
  shape: ShapeName;
  paint: Paint;
  size: Three;
  middle: Three;
  look?: Look;
}

const on = (limb: Limb, paint: Paint, size: Three, middle: Three, look?: Look, shape: ShapeName = 'box'): Part => ({ limb, shape, paint, size, middle, look });

/** The same on both sides. */
const pair = (limb: 'Arm' | 'Leg', paint: Paint, size: Three, [x, y, z]: Three, look?: Look): Part[] => [
  on(`left${limb}`, paint, size, [-x, y, z], look),
  on(`right${limb}`, paint, size, [x, y, z], look),
];

function build(plan: Plan, parts: Part[]): BufferGeometry {
  return join(
    parts.map(({ limb, shape, paint, size, middle, look }) => {
      const made = block(shape, typeof paint === 'number' ? paint : 0xffffff, size, middle, look);
      fill(made, 'joint', plan[limb]);
      return fill(made, 'part', [LIMBS[limb], typeof paint === 'number' ? 0 : PAINTS[paint]]);
    }),
  );
}

const { gold, orange, pink, mint, sky, cream, suit, night, siren, velvet, khaki, silver } = COLORS;
const JEANS = 0x4a5a96;
const HAIR = 0x4a2f22;

// ---- The crew: a metre tall, big heads, looking up the lane. The camera sees their backs, which are at +z.

const CREW: Plan = {
  body: [0, 0.4, 0],
  head: [0, 0.62, 0],
  leftArm: [-0.22, 0.56, 0],
  rightArm: [0.22, 0.56, 0],
  leftLeg: [-0.09, 0.27, 0],
  rightLeg: [0.09, 0.27, 0],
};

interface Wear {
  body?: Paint;
  arms?: Paint;
  legs?: Paint;
  head?: Paint;
}

const member = ({ body = 'cloth', arms = 'skin', legs = JEANS, head = 'skin' }: Wear, extras: Part[]): BufferGeometry =>
  build(CREW, [
    on('body', body, [0.36, 0.38, 0.26], [0, 0.43, 0], { top: 0.84 }),
    on('head', head, [0.36, 0.34, 0.34], [0, 0.78, 0]),
    ...pair('Arm', arms, [0.11, 0.3, 0.12], [0.23, 0.44, 0]),
    ...pair('Leg', legs, [0.14, 0.28, 0.16], [0.09, 0.14, 0]),
    ...extras,
  ]);

export type Costume = 'hat' | 'banana' | 'shark' | 'cone' | 'robot' | 'duck';

/** Bad costumes, told apart from behind and above. */
export const COSTUMES: Record<Costume, () => BufferGeometry> = {
  /** Came as himself, with a party hat. */
  hat: () =>
    member({}, [
      on('head', HAIR, [0.38, 0.2, 0.37], [0, 0.87, 0.015]),
      on('head', 'cloth', [0.3, 0.36, 0.3], [0, 1.12, 0], undefined, 'cone'),
      on('head', cream, [0.12, 0.12, 0.12], [0, 1.31, 0], undefined, 'ball'),
    ]),
  banana: () =>
    member({ body: gold, arms: gold, head: gold }, [
      on('body', gold, [0.44, 0.5, 0.38], [0, 0.46, 0]),
      on('head', gold, [0.42, 0.52, 0.38], [0, 0.88, 0.02], { top: 0.5 }),
      on('head', 0xe0a81c, [0.06, 0.5, 0.05], [0, 0.88, 0.19], { turn: [-0.18, 0, 0] }),
      on('head', 0x6b4a2f, [0.13, 0.15, 0.13], [0, 1.19, 0.02]),
      on('head', 'skin', [0.26, 0.2, 0.04], [0, 0.78, -0.2]),
    ]),
  shark: () => {
    const grey = 0x7f9bd1;
    return member({ body: grey, arms: grey, head: grey, legs: 0x6884b8 }, [
      on('head', grey, [0.46, 0.44, 0.46], [0, 0.84, -0.02]),
      on('head', cream, [0.36, 0.08, 0.05], [0, 0.98, -0.25]),
      on('head', 0x5b74a8, [0.08, 0.34, 0.26], [0, 1.1, 0.12], { top: 0.45, turn: [0.5, 0, 0] }),
      on('body', 0x6884b8, [0.12, 0.12, 0.34], [0, 0.34, 0.26]),
      on('body', 0x5b74a8, [0.07, 0.34, 0.12], [0, 0.4, 0.44], { turn: [-0.3, 0, 0] }),
    ]);
  },
  /** Took the first thing he found on the way. */
  cone: () =>
    member({}, [
      on('head', 0xd9561c, [0.54, 0.07, 0.54], [0, 0.88, 0]),
      on('head', 0xff7a2e, [0.42, 0.6, 0.42], [0, 1.18, 0], undefined, 'cone'),
      on('head', cream, [0.31, 0.15, 0.31], [0, 1.13, 0], { top: 0.68 }, 'can'),
    ]),
  robot: () => {
    const card = 0xc7d0e0;
    return member({ body: card, arms: 0x98a4bb, legs: 0x98a4bb, head: card }, [
      on('body', card, [0.46, 0.4, 0.38], [0, 0.45, 0]),
      on('head', card, [0.44, 0.36, 0.4], [0, 0.83, 0]),
      on('body', siren, [0.09, 0.09, 0.05], [-0.1, 0.5, 0.2]),
      on('body', mint, [0.09, 0.09, 0.05], [0.1, 0.5, 0.2]),
      on('body', gold, [0.28, 0.07, 0.05], [0, 0.36, 0.2]),
      on('head', 0x7d8aa3, [0.05, 0.2, 0.05], [0, 1.08, 0]),
      on('head', siren, [0.14, 0.14, 0.14], [0, 1.22, 0], undefined, 'ball'),
    ]);
  },
  /** Thought it was a pool party. */
  duck: () =>
    member({ body: 'skin', legs: 'cloth' }, [
      on('head', 'cloth', [0.38, 0.2, 0.36], [0, 0.88, 0]),
      on('head', orange, [0.06, 0.42, 0.06], [0.24, 0.95, 0]),
      on('body', gold, [0.76, 0.2, 0.72], [0, 0.42, 0], undefined, 'ring'),
      on('body', gold, [0.24, 0.24, 0.24], [0, 0.62, -0.36], undefined, 'ball'),
      on('body', orange, [0.12, 0.07, 0.14], [0, 0.6, -0.5]),
    ]),
};

/** Somebody who was invited, dancing on the lawn with a drink. */
export function guestFigure(): BufferGeometry {
  return member({ legs: 0x6a5a86 }, [
    on('head', HAIR, [0.39, 0.22, 0.37], [0, 0.88, 0.01]),
    on('rightArm', siren, [0.12, 0.14, 0.12], [0.23, 0.25, -0.02]),
  ]);
}

// ---- Security: half as tall again, broad shoulders, small heads, looking down the lane at the camera.

const GUARD: Plan = {
  body: [0, 0.7, 0],
  head: [0, 1.02, 0],
  leftArm: [-0.38, 0.92, 0],
  rightArm: [0.38, 0.92, 0],
  leftLeg: [-0.14, 0.42, 0],
  rightLeg: [0.14, 0.42, 0],
};

const guard = (coat: Paint, trousers: Paint, extras: Part[], hands: Paint = 'skin'): BufferGeometry =>
  build(GUARD, [
    on('body', coat, [0.5, 0.6, 0.34], [0, 0.7, 0], { top: 1.28 }),
    on('head', 'skin', [0.29, 0.3, 0.29], [0, 1.16, 0]),
    ...pair('Arm', coat, [0.18, 0.46, 0.2], [0.39, 0.74, 0]),
    ...pair('Arm', hands, [0.17, 0.14, 0.19], [0.39, 0.46, 0]),
    ...pair('Leg', trousers, [0.21, 0.43, 0.23], [0.14, 0.22, 0]),
    ...extras,
  ]);

export const GUARD_FIGURES: Record<GuardKind, () => BufferGeometry> = {
  /** Sunglasses at sunset. */
  bouncer: () =>
    guard(suit, 0x2a3260, [
      on('body', cream, [0.2, 0.42, 0.04], [0, 0.78, 0.19], { top: 1.5 }),
      on('body', night, [0.07, 0.3, 0.04], [0, 0.78, 0.215]),
      on('head', night, [0.31, 0.1, 0.08], [0, 1.2, 0.13]),
      ...pair('Leg', night, [0.22, 0.09, 0.28], [0.14, 0.045, 0.03]),
    ]),
  /** On roller skates, with a helmet. */
  runner: () =>
    guard(siren, 0xa31f3b, [
      on('body', cream, [0.56, 0.1, 0.37], [0, 0.76, 0]),
      on('head', cream, [0.37, 0.2, 0.39], [0, 1.31, -0.01]),
      on('head', siren, [0.1, 0.21, 0.4], [0, 1.32, 0]),
      ...pair('Leg', gold, [0.21, 0.13, 0.46], [0.14, 0.07, 0.04]),
    ]),
  /** With a top hat, behind a silver tray. */
  doorman: () =>
    guard(velvet, 0x45206b, [
      on('head', night, [0.44, 0.06, 0.44], [0, 1.31, 0], undefined, 'can'),
      on('head', night, [0.3, 0.32, 0.3], [0, 1.48, 0], undefined, 'can'),
      on('head', gold, [0.32, 0.07, 0.32], [0, 1.37, 0], undefined, 'can'),
      on('body', silver, [0.94, 0.07, 0.94], [0, 0.72, 0.4], { turn: [Math.PI / 2, 0, 0] }, 'can'),
      on('body', 0xaab7cd, [0.7, 0.05, 0.7], [0, 0.72, 0.43], { turn: [Math.PI / 2, 0, 0] }, 'can'),
    ], cream),
  /** A donkey of paper stripes, on balloons that show over the heads of the others: it is the one to aim at. */
  pinata: () => {
    const plan: Plan = { ...GUARD, body: [0, 0.66, 0], head: [0, 0.9, 0.4], leftArm: [-0.18, 0.42, 0.34], rightArm: [0.18, 0.42, 0.34], leftLeg: [-0.18, 0.42, -0.34], rightLeg: [0.18, 0.42, -0.34] };
    const stripes = [pink, gold, mint, orange, sky];
    return build(plan, [
      ...stripes.map((color, i) => on('body', color, [0.58, 0.54, 0.23], [0, 0.68, 0.4 - i * 0.2])),
      on('head', mint, [0.3, 0.52, 0.28], [0, 1.08, 0.48]),
      on('head', gold, [0.28, 0.24, 0.38], [0, 1.28, 0.66]),
      on('head', pink, [0.09, 0.28, 0.09], [-0.12, 1.5, 0.48]),
      on('head', pink, [0.09, 0.28, 0.09], [0.12, 1.5, 0.48]),
      ...pair('Arm', pink, [0.17, 0.42, 0.17], [0.18, 0.21, 0.34]),
      ...pair('Leg', sky, [0.17, 0.42, 0.17], [0.18, 0.21, -0.34]),
      on('body', cream, [0.04, 1.1, 0.04], [0, 1.45, -0.1]),
      on('body', pink, [0.58, 0.68, 0.58], [-0.3, 2.2, -0.1], undefined, 'ball'),
      on('body', gold, [0.58, 0.68, 0.58], [0.3, 2.3, -0.1], undefined, 'ball'),
      on('body', mint, [0.56, 0.66, 0.56], [0, 2.74, -0.1], undefined, 'ball'),
    ]);
  },
  /** Behind a camera as big as a head. */
  photographer: () =>
    guard(khaki, 0x6d5535, [
      on('body', 0x8f7143, [0.6, 0.36, 0.38], [0, 0.72, 0]),
      on('head', siren, [0.38, 0.1, 0.38], [0.03, 1.33, -0.02], undefined, 'can'),
      on('head', night, [0.52, 0.36, 0.28], [0, 1.16, 0.26]),
      on('head', silver, [0.27, 0.18, 0.27], [0, 1.16, 0.46], { turn: [Math.PI / 2, 0, 0] }, 'can'),
      on('head', cream, [0.22, 0.17, 0.14], [0, 1.43, 0.26]),
    ]),
  /** Not security: in the colours of the party, in a ball gown, with a golden mask and feathers. */
  guest: () =>
    guard('cloth', 'cloth', [
      on('body', 'cloth', [0.84, 0.62, 0.74], [0, 0.32, 0], { top: 0.5 }),
      on('body', cream, [0.86, 0.09, 0.76], [0, 0.06, 0]),
      on('body', cream, [0.5, 0.1, 0.4], [0, 0.95, 0.02]),
      on('head', cream, [0.4, 0.36, 0.34], [0, 1.31, -0.05], undefined, 'ball'),
      on('head', gold, [0.35, 0.13, 0.08], [0, 1.19, 0.14]),
      on('head', gold, [0.14, 0.12, 0.06], [-0.17, 1.27, 0.13], { turn: [0, 0, 0.6] }),
      on('head', gold, [0.14, 0.12, 0.06], [0.17, 1.27, 0.13], { turn: [0, 0, -0.6] }),
      on('head', night, [0.06, 0.05, 0.04], [-0.075, 1.19, 0.17]),
      on('head', night, [0.06, 0.05, 0.04], [0.075, 1.19, 0.17]),
      ...[-0.5, 0, 0.5].map((lean, i) => on('head', [pink, gold, mint][i], [0.12, 0.42, 0.07], [-lean * 0.34, 1.62 - Math.abs(lean) * 0.1, -0.02], { turn: [0, 0, lean] })),
    ], cream),
};

/** Everybody has a loud colour, and from the DJ on each of them brings something that shows from afar. */
export const BOSS_FIGURES: Record<BossKind, () => BufferGeometry> = {
  /** A loud shirt over a big belly, an apron with a heart, a chef's hat, socks in sandals, and the barbecue tongs. */
  dad: () => {
    const flower = (limb: Limb, x: number, y: number, z: number, color: number) => on(limb, color, [0.12, 0.12, 0.05], [x, y, z], { turn: [0, 0, 0.7] });
    return guard(orange, 0x8b9a63, [
      on('body', orange, [0.74, 0.5, 0.56], [0, 0.66, 0.05], { top: 0.86 }),
      on('body', cream, [0.52, 0.62, 0.08], [0, 0.66, 0.31], { top: 0.8 }),
      on('body', siren, [0.13, 0.13, 0.04], [-0.05, 0.74, 0.36], { turn: [0, 0, 0.78] }),
      on('body', siren, [0.13, 0.13, 0.04], [0.05, 0.74, 0.36], { turn: [0, 0, 0.78] }),
      on('body', siren, [0.13, 0.13, 0.04], [0, 0.68, 0.36], { turn: [0, 0, 0.78] }),
      flower('body', -0.31, 0.82, 0.22, gold),
      flower('body', 0.31, 0.62, 0.26, pink),
      flower('body', 0.3, 0.88, 0.18, cream),
      flower('body', -0.33, 0.58, 0.24, mint),
      flower('leftArm', -0.42, 0.8, 0.1, pink),
      flower('rightArm', 0.42, 0.78, 0.1, gold),
      on('head', 0x7a4a2c, [0.32, 0.12, 0.3], [0, 1.26, -0.02]),
      on('head', 0x7a4a2c, [0.24, 0.08, 0.08], [0, 1.1, 0.15]),
      on('head', cream, [0.08, 0.08, 0.04], [-0.07, 1.21, 0.15]),
      on('head', cream, [0.08, 0.08, 0.04], [0.07, 1.21, 0.15]),
      on('head', night, [0.045, 0.05, 0.04], [-0.06, 1.2, 0.17]),
      on('head', night, [0.045, 0.05, 0.04], [0.06, 1.2, 0.17]),
      on('head', 0x5a3520, [0.12, 0.045, 0.05], [-0.075, 1.275, 0.16], { turn: [0, 0, -0.45] }),
      on('head', 0x5a3520, [0.12, 0.045, 0.05], [0.075, 1.275, 0.16], { turn: [0, 0, 0.45] }),
      on('head', cream, [0.32, 0.16, 0.32], [0, 1.4, -0.02], undefined, 'can'),
      on('head', cream, [0.46, 0.28, 0.44], [0, 1.57, -0.02], undefined, 'ball'),
      ...pair('Leg', 'skin', [0.17, 0.2, 0.18], [0.14, 0.17, 0]),
      ...pair('Leg', cream, [0.18, 0.12, 0.2], [0.14, 0.1, 0]),
      ...pair('Leg', 0x7a4a2c, [0.22, 0.05, 0.32], [0.14, 0.025, 0.04]),
      on('rightArm', silver, [0.05, 0.62, 0.06], [0.36, 0.14, 0.04], { turn: [0, 0, -0.07] }),
      on('rightArm', silver, [0.05, 0.62, 0.06], [0.44, 0.14, 0.04], { turn: [0, 0, 0.07] }),
      on('rightArm', siren, [0.16, 0.12, 0.1], [0.4, 0.44, 0.04]),
    ]);
  },
  /** Shoulders, sunglasses and an earpiece. */
  security: () =>
    guard(night, 0x12101f, [
      on('body', 0x262044, [0.88, 0.3, 0.42], [0, 0.88, 0]),
      on('body', cream, [0.2, 0.44, 0.05], [0, 0.78, 0.2], { top: 1.4 }),
      on('body', siren, [0.08, 0.36, 0.05], [0, 0.76, 0.225]),
      on('body', gold, [0.1, 0.1, 0.05], [-0.26, 0.9, 0.21]),
      on('head', night, [0.32, 0.1, 0.08], [0, 1.21, 0.13]),
      on('head', 0x5a5470, [0.31, 0.07, 0.3], [0, 1.31, 0]),
      on('head', cream, [0.06, 0.13, 0.07], [0.17, 1.15, 0]),
      ...pair('Leg', cream, [0.22, 0.05, 0.3], [0.14, 0.025, 0.03]),
    ]),
  /** Pink hair, headphones as big as saucers, and a record in either hand. */
  dj: () => {
    const blue = 0x2f6df0;
    const record = (limb: Limb, x: number): Part[] => [
      on(limb, 0x15111f, [0.52, 0.05, 0.52], [x, 0.36, 0.16], { turn: [Math.PI / 2, 0, 0] }, 'can'),
      on(limb, gold, [0.18, 0.06, 0.18], [x, 0.36, 0.17], { turn: [Math.PI / 2, 0, 0] }, 'can'),
    ];
    return guard(blue, 0x2a2350, [
      on('body', 0x1d4cc0, [0.7, 0.26, 0.42], [0, 0.86, 0]),
      on('body', gold, [0.09, 0.5, 0.05], [-0.13, 0.72, 0.2], { turn: [0, 0, 0.25] }),
      on('body', gold, [0.09, 0.5, 0.05], [0.13, 0.72, 0.2], { turn: [0, 0, -0.25] }),
      on('body', cream, [0.2, 0.46, 0.04], [0, 0.76, 0.185]),
      on('head', pink, [0.32, 0.26, 0.34], [0, 1.4, 0.02], { top: 1.35 }),
      on('head', pink, [0.26, 0.2, 0.2], [0.04, 1.58, 0.12], { turn: [0, 0, 0.3] }),
      on('head', gold, [0.34, 0.09, 0.07], [0, 1.2, 0.14]),
      on('head', cream, [0.42, 0.07, 0.12], [0, 1.34, -0.04]),
      ...[-0.2, 0.2].flatMap((x) => [
        on('head', cream, [0.26, 0.12, 0.26], [x, 1.18, 0], { turn: [0, 0, Math.PI / 2] }, 'can'),
        on('head', siren, [0.18, 0.16, 0.18], [x, 1.18, 0], { turn: [0, 0, Math.PI / 2] }, 'can'),
      ]),
      ...record('leftArm', -0.42),
      ...record('rightArm', 0.42),
      ...pair('Leg', gold, [0.24, 0.12, 0.34], [0.14, 0.06, 0.04]),
    ]);
  },
  /** In white from cap to shoes, with a beard to be proud of and a telescope. */
  captain: () => {
    const navy = 0x22356e;
    return guard(0xf2f0ea, 0xe2ded6, [
      on('body', 0xf2f0ea, [0.68, 0.46, 0.5], [0, 0.64, 0.02], { top: 0.95 }),
      ...[0.56, 0.7, 0.84].flatMap((y) => [-0.1, 0.1].map((x) => on('body', gold, [0.07, 0.07, 0.05], [x, y, 0.27]))),
      on('body', navy, [0.7, 0.09, 0.52], [0, 0.46, 0.02]),
      ...pair('Arm', gold, [0.24, 0.07, 0.26], [0.39, 0.98, 0]),
      ...pair('Arm', navy, [0.2, 0.07, 0.22], [0.39, 0.55, 0]),
      on('head', cream, [0.34, 0.26, 0.2], [0, 1.03, 0.09], { top: 1.2 }),
      on('head', cream, [0.2, 0.06, 0.08], [0, 1.15, 0.17]),
      on('head', night, [0.045, 0.05, 0.04], [-0.07, 1.23, 0.15]),
      on('head', night, [0.045, 0.05, 0.04], [0.07, 1.23, 0.15]),
      on('head', navy, [0.36, 0.1, 0.36], [0, 1.33, 0], undefined, 'can'),
      on('head', night, [0.3, 0.04, 0.16], [0, 1.3, 0.2]),
      on('head', 0xf6f4ee, [0.5, 0.14, 0.5], [0, 1.44, 0], undefined, 'can'),
      on('head', gold, [0.12, 0.12, 0.05], [0, 1.36, 0.19]),
      on('rightArm', gold, [0.13, 0.34, 0.13], [0.4, 0.3, 0.1], undefined, 'can'),
      on('rightArm', navy, [0.18, 0.2, 0.18], [0.4, 0.08, 0.1], undefined, 'can'),
      ...pair('Leg', navy, [0.23, 0.09, 0.32], [0.14, 0.045, 0.03]),
    ]);
  },
  /** Whose party it is: tails, a cape, a hat as tall as his head, a moustache, and a cane. */
  host: () =>
    guard(0x3a2150, 0x241534, [
      on('body', siren, [1.02, 0.94, 0.08], [0, 0.62, -0.24], { top: 0.62 }),
      on('body', gold, [1.0, 0.09, 0.1], [0, 0.18, -0.235]),
      on('body', cream, [0.26, 0.5, 0.05], [0, 0.78, 0.2], { top: 1.4 }),
      on('body', gold, [0.3, 0.3, 0.05], [0, 0.62, 0.21]),
      on('body', siren, [0.26, 0.1, 0.06], [0, 0.99, 0.21]),
      ...pair('Arm', cream, [0.2, 0.06, 0.22], [0.39, 0.54, 0]),
      on('head', night, [0.16, 0.05, 0.06], [-0.09, 1.1, 0.16], { turn: [0, 0, 0.35] }),
      on('head', night, [0.16, 0.05, 0.06], [0.09, 1.1, 0.16], { turn: [0, 0, -0.35] }),
      on('head', gold, [0.12, 0.12, 0.04], [0.07, 1.21, 0.155]),
      on('head', night, [0.05, 0.05, 0.05], [0.07, 1.21, 0.165]),
      on('head', night, [0.05, 0.05, 0.05], [-0.07, 1.21, 0.15]),
      on('head', 0x241534, [0.54, 0.06, 0.54], [0, 1.32, 0], undefined, 'can'),
      on('head', 0x241534, [0.36, 0.52, 0.36], [0, 1.58, 0], { top: 1.14 }, 'can'),
      on('head', gold, [0.38, 0.1, 0.38], [0, 1.4, 0], undefined, 'can'),
      on('rightArm', night, [0.06, 0.8, 0.06], [0.42, 0.1, 0.12]),
      on('rightArm', gold, [0.16, 0.16, 0.16], [0.42, 0.5, 0.12], undefined, 'ball'),
      ...pair('Leg', gold, [0.23, 0.05, 0.3], [0.14, 0.025, 0.03]),
    ], cream),
  /** A helmet with a golden visor, all his air on his back, and a golf club, because somebody once played golf up there. */
  astronaut: () => {
    const white = 0xe9edf7;
    const shade = 0xaab4cc;
    return guard(white, 0xd5dbe9, [
      on('body', white, [0.74, 0.52, 0.54], [0, 0.66, 0.02], { top: 0.94 }),
      on('body', shade, [0.64, 0.7, 0.28], [0, 0.8, -0.36]),
      ...[-0.16, 0.16].map((x) => on('body', orange, [0.2, 0.5, 0.2], [x, 0.82, -0.52], undefined, 'can')),
      on('body', 0x46528a, [0.4, 0.26, 0.08], [0, 0.72, 0.3]),
      on('body', siren, [0.09, 0.09, 0.05], [-0.11, 0.76, 0.35]),
      on('body', gold, [0.09, 0.09, 0.05], [0, 0.76, 0.35]),
      on('body', mint, [0.09, 0.09, 0.05], [0.11, 0.76, 0.35]),
      on('body', shade, [0.72, 0.08, 0.56], [0, 0.45, 0.02]),
      ...pair('Arm', white, [0.25, 0.42, 0.27], [0.4, 0.78, 0]),
      ...pair('Arm', orange, [0.27, 0.07, 0.29], [0.4, 0.86, 0]),
      ...pair('Arm', orange, [0.26, 0.07, 0.28], [0.4, 0.56, 0]),
      ...pair('Leg', white, [0.28, 0.3, 0.3], [0.15, 0.28, 0]),
      ...pair('Leg', orange, [0.29, 0.07, 0.31], [0.15, 0.3, 0]),
      ...pair('Leg', shade, [0.29, 0.13, 0.4], [0.15, 0.065, 0.04]),
      on('head', shade, [0.52, 0.12, 0.5], [0, 1, 0], undefined, 'can'),
      on('head', white, [0.66, 0.64, 0.62], [0, 1.26, 0], undefined, 'ball'),
      on('head', gold, [0.52, 0.42, 0.34], [0, 1.27, 0.19], undefined, 'ball'),
      on('head', cream, [0.14, 0.07, 0.04], [-0.1, 1.37, 0.33], { turn: [0, 0, 0.5] }),
      on('head', shade, [0.05, 0.26, 0.05], [0.2, 1.62, 0]),
      on('head', siren, [0.13, 0.13, 0.13], [0.2, 1.77, 0], undefined, 'ball'),
      on('rightArm', silver, [0.06, 0.46, 0.06], [0.42, 0.25, 0.16]),
      on('rightArm', gold, [0.13, 0.12, 0.3], [0.42, 0.06, 0.24]),
    ], orange);
  },
};
