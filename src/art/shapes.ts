/** The toy blocks everything is made of: soft boxes, balls, cans, cones and rings, each in one colour. */
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FEET, TOP } from './style.ts';

export type Three = [x: number, y: number, z: number];

export interface Look {
  /** How wide the top is next to the bottom. */
  top?: number;
  /** Radians around each axis, before it is put in its place. */
  turn?: Three;
}

/** Boxes thinner than this stay sharp. Nobody can see the difference, and they take a quarter of the triangles. */
const THIN = 0.13;

/**
 * A box with rounded edges. Every corner has three points, one for each side, a little way in from the edge, and the
 * light runs smoothly from one to the next. That makes 24 points, the same as a sharp box.
 */
export function softBox([width, height, depth]: Three, top = 1): BufferGeometry {
  const half: Three = [width / 2, height / 2, depth / 2];
  const thinnest = Math.min(width, height, depth);
  const round = thinnest < THIN ? 0 : Math.min(0.09, thinnest * 0.24);
  const points: number[] = [];
  const normals: number[] = [];
  const signs = (corner: number): Three => [corner & 1 ? 1 : -1, corner & 2 ? 1 : -1, corner & 4 ? 1 : -1];
  for (let corner = 0; corner < 8; corner++) {
    const sign = signs(corner);
    for (let side = 0; side < 3; side++) {
      const point = half.map((size, axis) => sign[axis] * (axis === side ? size : size - round));
      const narrow = 1 + (top - 1) * (point[1] / height + 0.5);
      points.push(point[0] * narrow, point[1], point[2] * narrow);
      normals.push(...sign.map((s, axis) => (axis === side ? s : 0)));
    }
  }
  const at = (corner: number, side: number) => corner * 3 + side;
  const triangles: number[] = [];
  /** Turns a triangle around if it would face inwards. */
  const triangle = (a: number, b: number, c: number) => {
    const p = [a, b, c].map((i) => points.slice(i * 3, i * 3 + 3));
    const u = p[1].map((v, i) => v - p[0][i]);
    const v = p[2].map((w, i) => w - p[0][i]);
    const out = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const facing = out.reduce((sum, o, i) => sum + o * (normals[a * 3 + i] + normals[b * 3 + i] + normals[c * 3 + i]), 0);
    if (facing > 0) triangles.push(a, b, c);
    else triangles.push(a, c, b);
  };
  const square = (a: number, b: number, c: number, d: number) => {
    triangle(a, b, c);
    triangle(a, c, d);
  };
  for (let side = 0; side < 3; side++) {
    const [u, v] = [0, 1, 2].filter((axis) => axis !== side).map((axis) => 1 << axis);
    for (const far of [0, 1 << side]) square(at(far, side), at(far | u, side), at(far | u | v, side), at(far | v, side));
    if (!round) continue;
    // The rounded edges that run along this axis, between the other two sides.
    const [first, second] = [0, 1, 2].filter((axis) => axis !== side);
    const along = 1 << side;
    for (const edge of [0, u, v, u | v]) square(at(edge, first), at(edge | along, first), at(edge | along, second), at(edge, second));
  }
  if (round) for (let corner = 0; corner < 8; corner++) triangle(at(corner, 0), at(corner, 1), at(corner, 2));
  return solid(points, normals, triangles);
}

function solid(points: number[], normals: number[], triangles: number[]): BufferGeometry {
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  shape.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  shape.setIndex(triangles);
  return shape;
}

export type ShapeName = 'box' | 'ball' | 'can' | 'cone' | 'ring';

/** A shape of this size around 0, 0, 0. `top` narrows boxes and cans. */
export function shapeOf(name: ShapeName, size: Three, { top = 1, turn }: Look = {}): BufferGeometry {
  let shape: BufferGeometry;
  if (name === 'box') {
    shape = softBox(size, top);
  } else {
    if (name === 'ball') shape = new SphereGeometry(0.5, 9, 7);
    else if (name === 'ring') shape = new TorusGeometry(0.36, 0.14, 6, 12).rotateX(Math.PI / 2);
    else shape = new CylinderGeometry(name === 'cone' ? 0.04 : top / 2, 0.5, 1, 9);
    shape.deleteAttribute('uv');
    // A ring is as high as it is thick.
    shape.scale(size[0], name === 'ring' ? size[1] / 0.28 : size[1], size[2]);
  }
  if (turn) shape.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]);
  return shape;
}

export function fill(shape: BufferGeometry, name: string, values: number[]): BufferGeometry {
  const corners = shape.getAttribute('position').count;
  const all = new Float32Array(corners * values.length);
  for (let i = 0; i < all.length; i++) all[i] = values[i % values.length];
  return shape.setAttribute(name, new BufferAttribute(all, values.length));
}

/** One block of a thing or a piece of scenery. */
export const block = (name: ShapeName, color: number, size: Three, middle: Three, look?: Look): BufferGeometry =>
  fill(shapeOf(name, size, look).translate(...middle), 'color', new Color(color).toArray());

export const box = (color: number, size: Three, middle: Three, look?: Look): BufferGeometry => block('box', color, size, middle, look);

/** Joins blocks, and paints the lower ones darker. `height` is where the paint is lightest. */
export function join(blocks: BufferGeometry[], height?: number): BufferGeometry {
  const whole = mergeGeometries(blocks);
  const points = whole.getAttribute('position');
  const color = whole.getAttribute('color');
  let tallest = height ?? 0;
  if (height === undefined) for (let i = 0; i < points.count; i++) tallest = Math.max(tallest, points.getY(i));
  for (let i = 0; i < points.count; i++) {
    const up = Math.min(1, Math.max(0, points.getY(i) / tallest));
    const light = FEET + (TOP - FEET) * Math.sqrt(up);
    color.setXYZ(i, color.getX(i) * light, color.getY(i) * light, color.getZ(i) * light);
  }
  return whole;
}
