/** People, built from boxes. Each box knows which limb it is and where it hangs, so the shader can swing it. */
import { BoxGeometry, BufferAttribute, type BufferGeometry, Color } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BossKind, GuardKind } from '../sim/rules.ts';

/** Even numbers are on the left. The shader in `render/figures.ts` counts on this order. */
export const LIMBS = { body: 0, head: 1, leftArm: 2, rightArm: 3, leftLeg: 4, rightLeg: 5 } as const;

type Three = [x: number, y: number, z: number];

interface Part {
  limb: keyof typeof LIMBS;
  size: Three;
  middle: Three;
  /** The point it turns around. */
  joint: Three;
  color: number;
  /** Cloth takes on the colour of each person. */
  cloth?: boolean;
}

function build(parts: Part[]): BufferGeometry {
  const color = new Color();
  const boxes = parts.map((part) => {
    const box = new BoxGeometry(...part.size).translate(...part.middle);
    box.deleteAttribute('uv');
    const corners = box.getAttribute('position').count;
    const fill = (name: string, values: number[]) =>
      box.setAttribute(name, new BufferAttribute(new Float32Array(Array.from({ length: corners }, () => values).flat()), values.length));
    fill('color', color.setHex(part.color).toArray());
    fill('joint', part.joint);
    // The limb, and whether it is cloth.
    fill('part', [LIMBS[part.limb], part.cloth ? 1 : 0]);
    return box;
  });
  return mergeGeometries(boxes);
}

const SKIN = 0xf2b98f;

/** A member of the crew, a metre tall and looking up the lane. */
export function crewFigure(): BufferGeometry {
  const arm = { size: [0.1, 0.34, 0.11] as Three, color: SKIN };
  const leg = { size: [0.13, 0.32, 0.14] as Three, color: 0x3b3564 };
  return build([
    { limb: 'body', size: [0.32, 0.38, 0.21], middle: [0, 0.5, 0], joint: [0, 0.5, 0], color: 0xffffff, cloth: true },
    { limb: 'head', size: [0.25, 0.25, 0.24], middle: [0, 0.83, 0], joint: [0, 0.83, 0], color: SKIN },
    // Seen from behind and above, the party hat is most of what there is to see, so it carries the colour.
    { limb: 'head', size: [0.27, 0.12, 0.26], middle: [0, 0.96, 0], joint: [0, 0.83, 0], color: 0xffffff, cloth: true },
    { limb: 'head', size: [0.13, 0.15, 0.13], middle: [0, 1.08, 0], joint: [0, 0.83, 0], color: 0xffffff, cloth: true },
    { limb: 'leftArm', ...arm, middle: [-0.21, 0.52, 0], joint: [-0.21, 0.67, 0] },
    { limb: 'rightArm', ...arm, middle: [0.21, 0.52, 0], joint: [0.21, 0.67, 0] },
    { limb: 'leftLeg', ...leg, middle: [-0.08, 0.16, 0], joint: [-0.08, 0.31, 0] },
    { limb: 'rightLeg', ...leg, middle: [0.08, 0.16, 0], joint: [0.08, 0.31, 0] },
  ]);
}

/** What the guards have in common: bigger than the crew, and looking down the lane. */
function guard(coat: number, trousers: number, extras: Part[], skin = 0xd99a72): BufferGeometry {
  const arm = { size: [0.15, 0.52, 0.17] as Three, color: coat };
  const leg = { size: [0.2, 0.42, 0.2] as Three, color: trousers };
  return build([
    { limb: 'body', size: [0.52, 0.56, 0.3], middle: [0, 0.68, 0], joint: [0, 0.68, 0], color: coat },
    { limb: 'head', size: [0.29, 0.29, 0.28], middle: [0, 1.12, 0], joint: [0, 1.12, 0], color: skin },
    { limb: 'leftArm', ...arm, middle: [-0.34, 0.68, 0], joint: [-0.34, 0.9, 0] },
    { limb: 'rightArm', ...arm, middle: [0.34, 0.68, 0], joint: [0.34, 0.9, 0] },
    { limb: 'leftLeg', ...leg, middle: [-0.13, 0.21, 0], joint: [-0.13, 0.4, 0] },
    { limb: 'rightLeg', ...leg, middle: [0.13, 0.21, 0], joint: [0.13, 0.4, 0] },
    ...extras,
  ]);
}

/** Something worn or carried, which moves with the limb it is on. */
const on = (limb: Part['limb'], size: Three, middle: Three, color: number): Part => {
  const joints: Record<Part['limb'], Three> = {
    body: [0, 0.68, 0],
    head: [0, 1.12, 0],
    leftArm: [-0.34, 0.9, 0],
    rightArm: [0.34, 0.9, 0],
    leftLeg: [-0.13, 0.4, 0],
    rightLeg: [0.13, 0.4, 0],
  };
  return { limb, size, middle, joint: joints[limb], color };
};

const SHIRT = 0xfff6e0;
const GOLD = 0xffc93c;
const SILVER = 0xdfe6f2;
const BLACK = 0x15111f;

/** Each kind can be told apart by its outline alone. */
export const GUARD_FIGURES: Record<GuardKind, () => BufferGeometry> = {
  bouncer: () => guard(0x2b2540, 0x1d1830, [on('body', [0.14, 0.4, 0.02], [0, 0.74, 0.155], SHIRT)]),
  /** On roller skates, with a helmet. */
  runner: () =>
    guard(0xd62f4b, 0x7c1530, [
      on('body', [0.53, 0.1, 0.31], [0, 0.72, 0], SHIRT),
      on('head', [0.35, 0.16, 0.36], [0, 1.27, -0.01], SHIRT),
      on('leftLeg', [0.2, 0.1, 0.44], [-0.13, 0.03, 0.04], GOLD),
      on('rightLeg', [0.2, 0.1, 0.44], [0.13, 0.03, 0.04], GOLD),
    ]),
  /** With a top hat, behind a silver tray. */
  doorman: () =>
    guard(0x5b2a86, 0x2e1547, [
      on('head', [0.4, 0.05, 0.4], [0, 1.28, 0], BLACK),
      on('head', [0.27, 0.3, 0.27], [0, 1.44, 0], BLACK),
      on('body', [0.86, 0.72, 0.06], [0, 0.74, 0.36], SILVER),
      on('body', [0.62, 0.48, 0.03], [0, 0.74, 0.4], 0xa9b6cc),
    ]),
  /** A donkey of paper stripes, on balloons that show over the heads of the others: it is the one to aim at. */
  pinata: () => {
    const stripes = [0xff4fa3, 0xffd23f, 0x34d1c4, 0xff7a3d, 0x7a5cff];
    const leg = { size: [0.16, 0.4, 0.16] as Three, color: 0xff4fa3 };
    return build([
      ...stripes.map((color, i): Part => ({ limb: 'body', size: [0.56, 0.52, 0.2], middle: [0, 0.66, 0.4 - i * 0.2], joint: [0, 0.66, 0], color })),
      { limb: 'head', size: [0.3, 0.52, 0.26], middle: [0, 1.08, 0.5], joint: [0, 0.9, 0.4], color: 0x34d1c4 },
      { limb: 'head', size: [0.26, 0.22, 0.34], middle: [0, 1.28, 0.68], joint: [0, 0.9, 0.4], color: 0xffd23f },
      { limb: 'head', size: [0.08, 0.26, 0.08], middle: [-0.12, 1.5, 0.5], joint: [0, 0.9, 0.4], color: 0xff4fa3 },
      { limb: 'head', size: [0.08, 0.26, 0.08], middle: [0.12, 1.5, 0.5], joint: [0, 0.9, 0.4], color: 0xff4fa3 },
      { limb: 'leftArm', ...leg, middle: [-0.18, 0.2, 0.36], joint: [-0.18, 0.4, 0.36] },
      { limb: 'rightArm', ...leg, middle: [0.18, 0.2, 0.36], joint: [0.18, 0.4, 0.36] },
      { limb: 'leftLeg', ...leg, middle: [-0.18, 0.2, -0.36], joint: [-0.18, 0.4, -0.36] },
      { limb: 'rightLeg', ...leg, middle: [0.18, 0.2, -0.36], joint: [0.18, 0.4, -0.36] },
      on('body', [0.04, 1.1, 0.04], [0, 1.45, -0.1], SHIRT),
      on('body', [0.52, 0.6, 0.52], [-0.3, 2.2, -0.1], 0xff4fa3),
      on('body', [0.52, 0.6, 0.52], [0.3, 2.3, -0.1], 0xffd23f),
      on('body', [0.5, 0.58, 0.5], [0, 2.72, -0.1], 0x34d1c4),
    ]);
  },
  /** Behind a camera as big as a head. */
  photographer: () =>
    guard(0xc9a56b, 0x5a4630, [
      on('body', [0.54, 0.34, 0.32], [0, 0.72, 0], 0x7d6238),
      on('head', [0.5, 0.36, 0.26], [0, 1.14, 0.24], BLACK),
      on('head', [0.24, 0.24, 0.16], [0, 1.14, 0.42], SILVER),
      on('head', [0.2, 0.16, 0.12], [0, 1.4, 0.24], SHIRT),
    ]),
};

export const BOSS_FIGURES: Record<BossKind, () => BufferGeometry> = {
  /** A loud shirt, an apron, and the barbecue tongs. */
  dad: () =>
    guard(0xf0803c, 0x4d6a8f, [
      on('body', [0.62, 0.4, 0.42], [0, 0.6, 0.04], 0xf0803c),
      on('body', [0.46, 0.62, 0.04], [0, 0.6, 0.26], SHIRT),
      on('body', [0.2, 0.12, 0.02], [0, 0.66, 0.29], 0xd62f4b),
      on('head', [0.31, 0.08, 0.3], [0, 1.25, -0.01], 0x6b4a2f),
      on('head', [0.2, 0.06, 0.04], [0, 1.05, 0.15], 0x6b4a2f),
      on('rightArm', [0.05, 0.6, 0.05], [0.3, 0.24, 0.02], SILVER),
      on('rightArm', [0.05, 0.6, 0.05], [0.4, 0.24, 0.02], SILVER),
    ], 0xe8987a),
  /** Shoulders, sunglasses and an earpiece. */
  security: () =>
    guard(0x17142a, 0x0e0c1a, [
      on('body', [0.78, 0.26, 0.36], [0, 0.88, 0], 0x17142a),
      on('body', [0.16, 0.42, 0.03], [0, 0.74, 0.17], SHIRT),
      on('body', [0.07, 0.36, 0.03], [0, 0.72, 0.19], 0xd62f4b),
      on('head', [0.31, 0.09, 0.06], [0, 1.16, 0.13], BLACK),
      on('head', [0.05, 0.12, 0.05], [0.17, 1.1, 0], SHIRT),
      on('leftArm', [0.18, 0.12, 0.2], [-0.34, 0.44, 0], 0xd99a72),
      on('rightArm', [0.18, 0.12, 0.2], [0.34, 0.44, 0], 0xd99a72),
    ]),
};
