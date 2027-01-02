/** Hazards, crates, trampolines and what the crew throws. */
import { type BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute } from 'three';
import { CRATE_RADIUS, LIGHT_HALF_WIDTH, SPEAKER_RADIUS, TOWER_RADIUS, TRAMPOLINE_RADIUS, type WeaponName } from '../sim/rules.ts';
import type { ThingKind } from '../sim/state.ts';
import { block, box, join, type Three } from './shapes.ts';
import { COLORS } from './style.ts';

const { gold, orange, pink, mint, sky, cream, night, siren, silver } = COLORS;
const FRONT: { turn: Three } = { turn: [Math.PI / 2, 0, 0] };

export const THING_SHAPES: Record<ThingKind, () => BufferGeometry> = {
  /** A present that somebody left on the driveway. */
  crate: () => {
    const size = CRATE_RADIUS * 2;
    return join([
      box(0xc98a4b, [size, size * 0.8, size], [0, size * 0.4, 0]),
      box(0xdd9d5b, [size + 0.12, size * 0.24, size + 0.12], [0, size * 0.86, 0]),
      box(gold, [0.24, size, size + 0.16], [0, size / 2, 0]),
      box(gold, [size + 0.16, size, 0.24], [0, size / 2, 0]),
      box(gold, [0.42, 0.16, 0.2], [-0.2, size + 0.08, 0], { turn: [0, 0, 0.5] }),
      box(gold, [0.42, 0.16, 0.2], [0.2, size + 0.08, 0], { turn: [0, 0, -0.5] }),
    ]);
  },
  /** Two cones in a tall black box, on wheels. */
  speaker: () => {
    const width = SPEAKER_RADIUS * 2;
    const cone = (color: number, size: number, y: number, z: number) => block('can', color, [size, 0.1, size], [0, y, z], FRONT);
    return join([
      box(0x2a2340, [width, 2, 1.1], [0, 1.14, 0]),
      cone(pink, 1.06, 0.78, 0.56),
      cone(night, 0.62, 0.78, 0.6),
      cone(mint, 0.64, 1.64, 0.56),
      cone(night, 0.32, 1.64, 0.6),
      box(gold, [width * 0.94, 0.16, 1], [0, 0.1, 0]),
    ]);
  },
  /** Trays of glasses, each smaller than the one below. */
  tower: () =>
    join(
      [0, 1, 2, 3].flatMap((i) => {
        const width = TOWER_RADIUS * 2 * (1 - i * 0.22);
        return [
          block('can', 0xffdf86, [width * 0.86, 0.44, width * 0.86], [0, 0.3 + i * 0.52, 0], { top: 1.16 }),
          block('can', cream, [width + 0.1, 0.08, width + 0.1], [0, 0.54 + i * 0.52, 0]),
        ];
      }),
    ),
  sprinkler: () =>
    join([block('can', 0x3f73a0, [0.5, 0.3, 0.5], [0, 0.15, 0], { top: 0.8 }), box(silver, [0.74, 0.12, 0.14], [0, 0.36, 0]), block('ball', gold, [0.2, 0.2, 0.2], [0, 0.46, 0])], 0.4),
  /** Three arrows on a dark mat say which way it throws. */
  trampoline: () => {
    const width = TRAMPOLINE_RADIUS * 2;
    const arrow = (z: number) => [-1, 1].map((side) => box(gold, [0.82, 0.05, 0.2], [side * 0.28, 0.47, z], { turn: [0, side * 0.62, 0] }));
    return join([
      ...[0, 1, 2, 3, 4, 5].map((i) => box(silver, [0.13, 0.4, 0.13], [width * 0.44, 0.2, 0]).rotateY((i * Math.PI) / 3)),
      block('can', sky, [width, 0.2, width], [0, 0.34, 0]),
      block('can', cream, [width * 0.84, 0.22, width * 0.84], [0, 0.34, 0]),
      block('can', 0x2c2752, [width * 0.78, 0.24, width * 0.78], [0, 0.34, 0]),
      ...[0.62, 0.14, -0.34].flatMap(arrow),
    ], 0.3);
  },
};

/** Jets of water from the middle outwards, one metre long and then stretched to the size of the wet patch. */
export function sprayShape(): BufferGeometry {
  const jets = Array.from({ length: 6 }, (_, i) =>
    [0.25, 0.55, 0.85].map((away, k) => box(k === 1 ? 0xffffff : 0x9fd8ff, [0.26, 0.05, 0.05], [away, [0.42, 0.56, 0.3][k], 0]).rotateY((i * Math.PI) / 3)),
  );
  return join(jets.flat(), 0.2);
}

/** A beam of light from high up in front down to the lane. It is added to what is behind it, twice, as it has two walls: so it is very dark. */
export function beamShape(): BufferGeometry {
  const beam = new CylinderGeometry(0.1, LIGHT_HALF_WIDTH, 13, 16, 1, true).translate(0, 6.5, 0);
  beam.deleteAttribute('uv');
  const points = beam.getAttribute('position');
  const colors: number[] = [];
  const color = new Color(0xffe9a0);
  for (let i = 0; i < points.count; i++) {
    const up = points.getY(i) / 13;
    // Leans up the lane, away from the camera.
    points.setZ(i, points.getZ(i) * 1.3 - up * 11);
    colors.push(...color.toArray().map((part) => part * (0.012 + 0.03 * up)));
  }
  return beam.setAttribute('color', new Float32BufferAttribute(colors, 3));
}

/** A streak of wind. */
export const streakShape = (): BufferGeometry => box(0xffffff, [1.9, 0.035, 0.035], [0, 0, 0]);

/** Smoke from the barbecue, in puffs that grow and shrink. */
export const puffShape = (): BufferGeometry => block('ball', 0xe9d3dc, [1, 1, 1], [0, 0, 0]);

const BRIGHT = 0.01;
export const SHOT_SHAPES: Record<WeaponName, () => BufferGeometry> = {
  confetti: () => join([box(cream, [0.15, 0.15, 0.3], [0, 0, -0.1]), box(gold, [0.12, 0.12, 0.2], [0, 0, 0.16])], BRIGHT),
  popper: () => join([box(0xff7ab8, [0.2, 0.06, 0.2], [0, 0, 0]), box(0x7dffde, [0.06, 0.2, 0.2], [0, 0, 0.12])], BRIGHT),
  cake: () =>
    join([
      block('can', 0xfff0dc, [0.52, 0.22, 0.52], [0, 0, 0]),
      block('can', pink, [0.55, 0.08, 0.55], [0, 0, 0]),
      block('ball', siren, [0.15, 0.15, 0.15], [0, 0.17, 0]),
    ], BRIGHT),
  laser: () => join([box(0xffffff, [0.06, 0.06, 2.6], [0, 0, 0]), box(0x37f3ff, [0.15, 0.04, 2.4], [0, 0, 0])], BRIGHT),
};

/**
 * The balloon arch of a gate, `width` by `height`, without its sign. It is painted in shades of white, and takes on the
 * colour of what the gate does. On top is an arrow that points up for a good one and down for a bad one, so that nobody has
 * to tell the colours apart.
 */
export function archShape(width: number, height: number, points: 'up' | 'down' | null = null): BufferGeometry {
  const light = 0xffffff;
  const dark = 0xb9b9b9;
  const balloon = (i: number, x: number, y: number, size: number) => block('ball', i % 2 ? dark : light, [size, size * 1.12, size], [x, y, 0.02]);
  const up = [0, 1, 2, 3, 4].flatMap((i) => [-1, 1].map((side) => balloon(i, (side * width) / 2, 0.3 + i * (height / 4.6), i % 2 ? 0.5 : 0.62)));
  const over = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
    const along = (i + 0.5) / 8;
    return balloon(i, (along - 0.5) * width, height + 0.06 + 0.3 * Math.sin(Math.PI * along), i % 2 ? 0.52 : 0.64);
  });
  const arrow = points ? [block('cone', light, [1.05, 0.62, 0.4], [0, 0.24, 0]), box(light, [0.4, 0.5, 0.24], [0, -0.28, 0])] : [];
  return join([...up, ...over, ...arrow.map((part) => part.rotateZ(points === 'down' ? Math.PI : 0).translate(0, height + 1.14, 0.02))], 0.4);
}

export const PARTY_COLORS = [gold, pink, mint, sky, orange];
