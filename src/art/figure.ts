/** People, built from boxes. Each box knows which limb it is and where it hangs, so the shader can swing it. */
import { BoxGeometry, BufferAttribute, type BufferGeometry, Color } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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

/** A guard, bigger and in a dark suit, looking down the lane. */
export function guardFigure(): BufferGeometry {
  const arm = { size: [0.15, 0.52, 0.17] as Three, color: 0x2b2540 };
  const leg = { size: [0.2, 0.42, 0.2] as Three, color: 0x1d1830 };
  return build([
    { limb: 'body', size: [0.52, 0.56, 0.3], middle: [0, 0.68, 0], joint: [0, 0.68, 0], color: 0x2b2540 },
    { limb: 'body', size: [0.14, 0.4, 0.02], middle: [0, 0.74, 0.155], joint: [0, 0.68, 0], color: 0xfff6e0 },
    { limb: 'head', size: [0.29, 0.29, 0.28], middle: [0, 1.12, 0], joint: [0, 1.12, 0], color: 0xd99a72 },
    { limb: 'leftArm', ...arm, middle: [-0.34, 0.68, 0], joint: [-0.34, 0.9, 0] },
    { limb: 'rightArm', ...arm, middle: [0.34, 0.68, 0], joint: [0.34, 0.9, 0] },
    { limb: 'leftLeg', ...leg, middle: [-0.13, 0.21, 0], joint: [-0.13, 0.4, 0] },
    { limb: 'rightLeg', ...leg, middle: [0.13, 0.21, 0], joint: [0.13, 0.4, 0] },
  ]);
}
