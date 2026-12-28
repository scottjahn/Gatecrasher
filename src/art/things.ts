/** Hazards, crates and what the crew throws, built from simple shapes. */
import { BoxGeometry, BufferAttribute, type BufferGeometry, Color, CylinderGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CRATE_RADIUS, SPEAKER_RADIUS, TOWER_RADIUS, type WeaponName } from '../sim/rules.ts';
import type { ThingKind } from '../sim/state.ts';

function painted(shape: BufferGeometry, color: number): BufferGeometry {
  shape.deleteAttribute('uv');
  const values = new Color(color).toArray();
  const corners = shape.getAttribute('position').count;
  shape.setAttribute('color', new BufferAttribute(new Float32Array(Array.from({ length: corners }, () => values).flat()), 3));
  return shape;
}

const box = (width: number, height: number, depth: number, x: number, y: number, z: number, color: number) =>
  painted(new BoxGeometry(width, height, depth).translate(x, y, z), color);

export const THING_SHAPES: Record<ThingKind, () => BufferGeometry> = {
  /** A box of wood with a ribbon around it. */
  crate: () => {
    const size = CRATE_RADIUS * 2;
    return mergeGeometries([
      box(size, size, size, 0, size / 2, 0, 0xb5793f),
      box(size + 0.04, size + 0.04, 0.2, 0, size / 2, 0, 0xffd23f),
      box(0.2, size + 0.04, size + 0.04, 0, size / 2, 0, 0xffd23f),
    ]);
  },
  /** Two cones in a tall black box, on wheels. */
  speaker: () => {
    const width = SPEAKER_RADIUS * 2;
    const cone = (radius: number, y: number, z: number, color: number) =>
      painted(new CylinderGeometry(radius, radius, 0.08, 14).rotateX(Math.PI / 2).translate(0, y, z), color);
    return mergeGeometries([
      box(width, 2, 1.1, 0, 1.12, 0, 0x211b33),
      cone(0.52, 0.8, 0.56, 0xff5d8f),
      cone(0.3, 0.8, 0.6, 0x211b33),
      cone(0.32, 1.62, 0.56, 0x4de1c1),
      cone(0.16, 1.62, 0.6, 0x211b33),
      box(width * 0.9, 0.14, 1, 0, 0.07, 0, 0xffd23f),
    ]);
  },
  /** Trays of glasses, each smaller than the one below. */
  tower: () => {
    const levels = [0, 1, 2, 3].map((i) => {
      const width = TOWER_RADIUS * 2 * (1 - i * 0.22);
      return [
        painted(new CylinderGeometry(width / 2, width * 0.42, 0.42, 12).translate(0, 0.3 + i * 0.52, 0), 0xffe08a),
        painted(new CylinderGeometry(width / 2 + 0.04, width / 2 + 0.04, 0.07, 12).translate(0, 0.54 + i * 0.52, 0), 0xfff6e0),
      ];
    });
    return mergeGeometries(levels.flat());
  },
  sprinkler: () =>
    mergeGeometries([
      painted(new CylinderGeometry(0.2, 0.26, 0.3, 10).translate(0, 0.15, 0), 0x3d6b8f),
      box(0.7, 0.08, 0.1, 0, 0.34, 0, 0xdfe6f2),
    ]),
};

/** Jets of water from the middle outwards, one metre long and then stretched to the size of the wet patch. */
export function sprayShape(): BufferGeometry {
  const jets = Array.from({ length: 6 }, (_, i) =>
    [0.25, 0.55, 0.85].map((away, k) =>
      painted(new BoxGeometry(0.26, 0.05, 0.05).translate(away, [0.42, 0.56, 0.3][k], 0).rotateY((i * Math.PI) / 3), k === 1 ? 0xffffff : 0x9fd8ff),
    ),
  );
  return mergeGeometries(jets.flat());
}

export const SHOT_SHAPES: Record<WeaponName, () => BufferGeometry> = {
  confetti: () => box(0.14, 0.14, 0.5, 0, 0, 0, 0xfff6e0),
  popper: () => mergeGeometries([box(0.18, 0.05, 0.18, 0, 0, 0, 0xff7ab8), box(0.05, 0.18, 0.18, 0, 0, 0.12, 0x7dffde)]),
  cake: () =>
    mergeGeometries([
      painted(new CylinderGeometry(0.24, 0.24, 0.2, 10), 0xfff0dc),
      painted(new CylinderGeometry(0.25, 0.25, 0.07, 10), 0xff5d8f),
      box(0.1, 0.1, 0.1, 0, 0.15, 0, 0xd62f4b),
    ]),
  laser: () => mergeGeometries([box(0.05, 0.05, 2.6, 0, 0, 0, 0xffffff), box(0.13, 0.03, 2.4, 0, 0, 0, 0x37f3ff)]),
};
