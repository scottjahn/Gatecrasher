/** The place of one world: what slides past beside the lane, the sky over it, and the building at the end. */
import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type Object3D,
  Points,
  PointsMaterial,
  SphereGeometry,
  SRGBColorSpace,
} from 'three';
import { DOOR, type Place, STRETCH } from '../art/scenery.ts';
import { LANE_WIDTH } from '../sim/rules.ts';

/** Metres from behind the camera to where the haze hides the lane. */
const NEAR = 14;
const FAR = 120;
const POST_GAP = 6;
/** How far the two halves of the door swing open, in radians. */
const DOOR_OPENS = 1.9;

const painted = new MeshLambertMaterial({ vertexColors: true });
const shining = new MeshBasicMaterial({ vertexColors: true });

export class Scenery {
  readonly group = new Group();
  /** Everything that slides past and repeats. */
  private readonly lane = new Group();
  private readonly front = new Group();
  private readonly doors: Mesh[] = [];

  constructor(place: Place) {
    this.group.add(sky(place), this.lane, this.front);
    const { things, shine } = place.stretch();
    for (let start = STRETCH; start > -FAR; start -= STRETCH) {
      const part = new Mesh(things, painted);
      if (shine) part.add(new Mesh(shine, shining));
      part.position.z = start;
      this.lane.add(part);
    }
    this.lane.add(...lights(place));

    const { walls, lights: windows, door } = place.front();
    this.front.add(new Mesh(walls, painted), new Mesh(windows, shining));
    for (const side of [-1, 1]) {
      const half = new Mesh(door, painted);
      half.position.set((side * DOOR[0]) / 2, 0.22, 0.42);
      half.rotation.y = side < 0 ? 0 : Math.PI;
      this.doors.push(half);
      this.front.add(half);
    }
  }

  /** How far the door is open, from 0 to 1. */
  set door(open: number) {
    const [left, right] = this.doors;
    left.rotation.y = open * DOOR_OPENS;
    right.rotation.y = Math.PI - open * DOOR_OPENS;
  }

  /** `frontAt` is how far up the lane the building stands, and `sight` how far anyone can see. */
  draw(walked: number, frontAt: number, sight: number): void {
    // The crew stays at 0 and the lane slides past, so numbers stay small however long the run is.
    this.lane.position.z = walked % STRETCH;
    this.front.position.z = walked - frontAt;
    this.front.visible = frontAt - walked < sight;
  }
}

/** A wall of sky all around, with what stands on the horizon in front of it. */
function sky(place: Place): Group {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 256;
  const pen = canvas.getContext('2d')!;
  const colors = pen.createLinearGradient(0, 0, 0, 256);
  place.sky.forEach((color, i) => colors.addColorStop([0, 0.5, 0.74, 0.88][i], color));
  pen.fillStyle = colors;
  pen.fillRect(0, 0, 1, 256);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const wall = new Mesh(new CylinderGeometry(150, 150, 56, 32, 1, true), new MeshBasicMaterial({ map: texture, side: BackSide, fog: false, depthWrite: false }));
  wall.position.y = 21;
  // Drawn before everything else, because it is behind everything else.
  wall.renderOrder = -1;
  const horizon = new Mesh(place.far(), new MeshBasicMaterial({ vertexColors: true, fog: false }));
  horizon.position.set(0, -2, -142);
  const all = new Group();
  all.add(wall, horizon);
  return all;
}

/** Posts on both sides of the lane, and a string of coloured bulbs that hangs from one to the next. */
function lights({ posts: wood, bulbs: shades }: Place): Object3D[] {
  const sides = [-LANE_WIDTH / 2 - 0.75, LANE_WIDTH / 2 + 0.75];
  const place = new Matrix4();
  const color = new Color();
  const perGap = 4;
  const gap = POST_GAP / perGap;
  const rows = Math.ceil((NEAR + STRETCH + FAR) / gap);
  const posts = new InstancedMesh(new CylinderGeometry(0.07, 0.1, 2.7, 6), new MeshLambertMaterial({ color: wood }), Math.ceil(rows / perGap) * 2);
  const bulbs = new InstancedMesh(new SphereGeometry(0.13, 8, 6), new MeshBasicMaterial(), rows * 2);
  const glow: number[] = [];
  const colors: number[] = [];
  for (let row = 0; row < rows; row++) {
    const z = NEAR - row * gap;
    const along = (row % perGap) / perGap;
    const y = 2.7 - 2 * along * (1 - along);
    // The colours repeat with the lane, or they would jump each time it slides back.
    color.setHex(shades[row % shades.length]);
    sides.forEach((x, i) => {
      const n = row * 2 + i;
      bulbs.setMatrixAt(n, place.makeTranslation(x, y, z));
      bulbs.setColorAt(n, color);
      if (along === 0) posts.setMatrixAt((row / perGap) * 2 + i, place.makeTranslation(x, 1.35, z));
      glow.push(x, y, z);
      colors.push(...color.toArray());
    });
  }
  const halo = new BufferGeometry();
  halo.setAttribute('position', new Float32BufferAttribute(glow, 3));
  halo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  const halos = new Points(halo, new PointsMaterial({ size: 1.5, map: softDot(), vertexColors: true, transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false }));
  for (const part of [posts, bulbs, halos]) part.frustumCulled = false;
  return [posts, bulbs, halos];
}

let dot: CanvasTexture | null = null;

function softDot(): CanvasTexture {
  if (dot) return dot;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d')!;
  const light = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  light.addColorStop(0, 'rgb(255 255 255 / 1)');
  light.addColorStop(0.3, 'rgb(255 255 255 / 0.35)');
  light.addColorStop(1, 'rgb(255 255 255 / 0)');
  pen.fillStyle = light;
  pen.fillRect(0, 0, 64, 64);
  return (dot = new CanvasTexture(canvas));
}
