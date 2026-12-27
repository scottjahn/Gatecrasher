/** The canvas, the light and the place the run happens in. */
import {
  AmbientLight,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Fog,
  InstancedMesh,
  Matrix4,
  Mesh,
  type Object3D,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';
import { LANE_WIDTH } from '../sim/rules.ts';
import { chaseCamera, fitCamera, pixelsPerMetre } from './camera.ts';

const DUSK = 0x3a2466;
const LAWN = 0x2f6b4f;
const DRIVEWAY = 0x6d5f86;
const PAINT = 0xf6e7c1;
const POST = 0x4a3a2a;
const BULBS = [0xffd23f, 0xff5d8f, 0x4de1c1, 0x7aa8ff];

/** Metres from behind the camera to where the fog hides the lane. */
const NEAR = 14;
const FAR = 120;
/** Every pattern along the lane repeats after this many metres, so the scene can slide back unnoticed. */
const REPEAT = 24;
const POST_GAP = 6;
const DASH_GAP = 4;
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
  private readonly lane: InstancedMesh[];

  /** Throws if the browser cannot draw in 3D. */
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.scene.background = new Color(DUSK);
    this.scene.fog = new Fog(DUSK, 45, FAR - REPEAT);
    this.scene.add(new AmbientLight(0xcbbcff, 1.6));
    const evening = new DirectionalLight(0xffc88a, 2.2);
    evening.position.set(-6, 12, 8);
    this.scene.add(evening, ground(200, LAWN, -0.02), ground(LANE_WIDTH, DRIVEWAY, 0));

    const dashes = alongLane(new BoxGeometry(0.18, 0.02, 1.6), PAINT, DASH_GAP, [0], 0.01);
    const sides = [-LANE_WIDTH / 2 - 0.7, LANE_WIDTH / 2 + 0.7];
    const posts = alongLane(new CylinderGeometry(0.07, 0.09, 2.6, 6), POST, POST_GAP, sides, 1.3);
    const bulbs = lights(sides);
    this.lane = [dashes, posts, bulbs];
    this.scene.add(...this.lane);
  }

  add(thing: Object3D): void {
    this.scene.add(thing);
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

  /** `walked` is in metres and may fall between two steps. `shake` moves the camera by up to that many metres. */
  draw(walked: number, shake: number): void {
    // The crew stays at 0 and the lane slides past, so numbers stay small however long the run is.
    for (const part of this.lane) part.position.z = walked % REPEAT;
    const { x, y } = this.camera.position;
    this.camera.position.x += (Math.random() - 0.5) * 2 * shake;
    this.camera.position.y += (Math.random() - 0.5) * 2 * shake;
    this.renderer.render(this.scene, this.camera);
    this.camera.position.x = x;
    this.camera.position.y = y;
  }
}

function ground(width: number, color: number, y: number): Mesh {
  const mesh = new Mesh(new PlaneGeometry(width, NEAR + FAR), new MeshLambertMaterial({ color }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, y, (NEAR - FAR) / 2);
  return mesh;
}

/** Copies of one shape at even distances up the lane, in one draw call. */
function alongLane(shape: BoxGeometry | CylinderGeometry, color: number, gap: number, xs: number[], y: number): InstancedMesh {
  const rows = Math.ceil((NEAR + FAR) / gap);
  const mesh = new InstancedMesh(shape, new MeshLambertMaterial({ color }), rows * xs.length);
  const place = new Matrix4();
  for (let row = 0; row < rows; row++) {
    xs.forEach((x, i) => mesh.setMatrixAt(row * xs.length + i, place.makeTranslation(x, y, NEAR - row * gap)));
  }
  mesh.frustumCulled = false;
  return mesh;
}

/** A string of coloured bulbs hanging from post to post. */
function lights(xs: number[]): InstancedMesh {
  const perGap = 4;
  const gap = POST_GAP / perGap;
  const rows = Math.ceil((NEAR + FAR) / gap);
  const mesh = new InstancedMesh(new SphereGeometry(0.13, 8, 6), new MeshBasicMaterial(), rows * xs.length);
  const place = new Matrix4();
  const color = new Color();
  for (let row = 0; row < rows; row++) {
    const along = (row % perGap) / perGap;
    const y = 2.6 - 2 * along * (1 - along);
    xs.forEach((x, i) => {
      const n = row * xs.length + i;
      mesh.setMatrixAt(n, place.makeTranslation(x, y, NEAR - row * gap));
      // The colours repeat with the lane, or they would jump each time it slides back.
      mesh.setColorAt(n, color.setHex(BULBS[row % BULBS.length]));
    });
  }
  mesh.frustumCulled = false;
  return mesh;
}
