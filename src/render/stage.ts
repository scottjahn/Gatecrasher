/** The canvas, and the place the run happens in: the garden sliding past, the sky over it and the house at the end. */
import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Fog,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type Object3D,
  Points,
  PointsMaterial,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Float32BufferAttribute,
  Vector3,
  WebGLRenderer,
} from 'three';
import { BACKYARD, DOOR, garden, house, neighbours, STRETCH } from '../art/backyard.ts';
import type { Costume } from '../art/figure.ts';
import { PARTY_COLORS } from '../art/things.ts';
import { LANE_WIDTH } from '../sim/rules.ts';
import { chaseCamera, fitCamera, pixelsPerMetre } from './camera.ts';
import { sunset } from './light.ts';
import { takePortraits } from './portraits.ts';

/** Metres from behind the camera to where the haze hides the lane. */
const NEAR = 14;
const FAR = 120;
const HAZE_FROM = 42;
const HAZE_TO = 104;
const POST_GAP = 6;
const BULBS = PARTY_COLORS.slice(0, 4);
/** Metres from the boss's first place to the door behind him. */
const HOUSE_BEHIND_BOSS = 7;
/** How far the two halves of the door swing open, in radians. */
const DOOR_OPENS = 1.9;

export interface DrawCost {
  calls: number;
  triangles: number;
}

export class Stage {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = chaseCamera();
  private readonly point = new Vector3();
  /** Used again for every answer of `onScreen`. */
  private readonly place = { x: 0, y: 0 };
  private mostPixels = 2;
  private width = 1;
  private height = 1;
  /** Everything that slides past and repeats. */
  private readonly lane = new Group();
  private readonly house = new Group();
  private readonly doors: Mesh[] = [];
  private houseAt = 0;
  private time = 0;

  /** Throws if the browser cannot draw in 3D. */
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.scene.fog = new Fog(BACKYARD.haze, HAZE_FROM, HAZE_TO);
    sunset(this.scene);
    this.scene.add(sky(), this.lane, this.house);

    const painted = new MeshLambertMaterial({ vertexColors: true });
    const stretch = garden();
    for (let start = STRETCH; start > -FAR; start -= STRETCH) {
      const part = new Mesh(stretch, painted);
      part.position.z = start;
      this.lane.add(part);
    }
    this.lane.add(...lights());

    const { walls, lights: shine, door } = house();
    this.house.add(new Mesh(walls, painted), new Mesh(shine, new MeshBasicMaterial({ vertexColors: true })));
    for (const side of [-1, 1]) {
      const half = new Mesh(door, painted);
      half.position.set((side * DOOR[0]) / 2, 0.22, 0.42);
      half.rotation.y = side < 0 ? 0 : Math.PI;
      this.doors.push(half);
      this.house.add(half);
    }
  }

  add(thing: Object3D): void {
    this.scene.add(thing);
  }

  /** Pictures of the crew for the screens. */
  portraits(): Record<Costume, string> {
    return takePortraits(this.renderer);
  }

  /** Gets everything ready to draw, also what is still out of sight, so that nothing holds up the game when it appears. */
  prepare(): void {
    this.renderer.compile(this.scene, this.camera);
  }

  get cost(): DrawCost {
    const { calls, triangles } = this.renderer.info.render;
    return { calls, triangles };
  }

  get pixelRatio(): number {
    return this.renderer.getPixelRatio();
  }

  resize(width: number, height: number): void {
    if (width === 0 || height === 0) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.mostPixels));
    this.renderer.setSize(width, height, false);
    fitCamera(this.camera, width, height);
    this.width = width;
    this.height = height;
  }

  /** Phones have up to 4 real pixels to a point. Drawing fewer is the surest way to help a slow graphics chip. */
  limitPixels(most: number): void {
    this.mostPixels = most;
    this.resize(this.width, this.height);
  }

  /** The name of the graphics chip, as far as the browser tells. */
  get chip(): string {
    const gl = this.renderer.getContext();
    const names = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  }

  /** Pixels a metre takes up beside the crew. */
  get metre(): number {
    return pixelsPerMetre(this.camera, this.height);
  }

  /** Where a place in the scene is in the window, in pixels from the top left. */
  onScreen(x: number, y: number, z: number): { x: number; y: number } {
    const point = this.point.set(x, y, z).project(this.camera);
    this.place.x = ((point.x + 1) / 2) * this.width;
    this.place.y = ((1 - point.y) / 2) * this.height;
    return this.place;
  }

  /** Puts the house behind a boss who stands this far up the lane, with its door shut. Returns where the garden ends. */
  build(boss: number): number {
    this.houseAt = boss + HOUSE_BEHIND_BOSS;
    this.door = 0;
    return this.houseAt - 3;
  }

  /** How far the door is open, from 0 to 1. */
  set door(open: number) {
    const [left, right] = this.doors;
    left.rotation.y = open * DOOR_OPENS;
    right.rotation.y = Math.PI - open * DOOR_OPENS;
  }

  /** `walked` is in metres and may fall between two steps. `shake` moves the camera by up to that many metres. */
  draw(walked: number, shake: number, seconds: number): void {
    // The crew stays at 0 and the lane slides past, so numbers stay small however long the run is.
    this.lane.position.z = walked % STRETCH;
    this.house.position.z = walked - this.houseAt;
    this.house.visible = this.houseAt - walked < HAZE_TO + 8;
    const { x, y } = this.camera.position;
    // Two waves that do not fit together, so it never looks like a pattern, and never jumps.
    this.time += seconds;
    this.camera.position.x += Math.sin(this.time * 61) * shake;
    this.camera.position.y += Math.sin(this.time * 47 + 1) * shake;
    this.renderer.render(this.scene, this.camera);
    this.camera.position.x = x;
    this.camera.position.y = y;
  }
}

/** A wall of evening all around, with the neighbours' roofs in front of it. */
function sky(): Group {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 256;
  const pen = canvas.getContext('2d')!;
  const evening = pen.createLinearGradient(0, 0, 0, 256);
  BACKYARD.sky.forEach((color, i) => evening.addColorStop([0, 0.5, 0.74, 0.88][i], color));
  pen.fillStyle = evening;
  pen.fillRect(0, 0, 1, 256);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const wall = new Mesh(new CylinderGeometry(150, 150, 56, 32, 1, true), new MeshBasicMaterial({ map: texture, side: BackSide, fog: false, depthWrite: false }));
  wall.position.y = 21;
  const roofs = new Mesh(neighbours(), new MeshBasicMaterial({ vertexColors: true, fog: false }));
  roofs.position.set(0, -2, -142);
  const all = new Group();
  all.add(wall, roofs);
  return all;
}

/** Posts on both sides of the lane, and a string of coloured bulbs that hangs from one to the next. */
function lights(): Object3D[] {
  const sides = [-LANE_WIDTH / 2 - 0.75, LANE_WIDTH / 2 + 0.75];
  const place = new Matrix4();
  const color = new Color();
  const perGap = 4;
  const gap = POST_GAP / perGap;
  const rows = Math.ceil((NEAR + STRETCH + FAR) / gap);
  const posts = new InstancedMesh(new CylinderGeometry(0.07, 0.1, 2.7, 6), new MeshLambertMaterial({ color: 0x8a5f45 }), Math.ceil(rows / perGap) * 2);
  const bulbs = new InstancedMesh(new SphereGeometry(0.13, 8, 6), new MeshBasicMaterial(), rows * 2);
  const glow: number[] = [];
  const colors: number[] = [];
  for (let row = 0; row < rows; row++) {
    const z = NEAR - row * gap;
    const along = (row % perGap) / perGap;
    const y = 2.7 - 2 * along * (1 - along);
    // The colours repeat with the lane, or they would jump each time it slides back.
    color.setHex(BULBS[row % BULBS.length]);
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

function softDot(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d')!;
  const light = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  light.addColorStop(0, 'rgb(255 255 255 / 1)');
  light.addColorStop(0.3, 'rgb(255 255 255 / 0.35)');
  light.addColorStop(1, 'rgb(255 255 255 / 0)');
  pen.fillStyle = light;
  pen.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}
