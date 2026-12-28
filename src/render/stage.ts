/** The canvas, and which of the four places the run happens in. */
import { Fog, type Object3D, Scene, Vector3, WebGLRenderer } from 'three';
import type { Costume } from '../art/figure.ts';
import { PLACES } from '../art/places.ts';
import type { WorldName } from '../sim/level.ts';
import { chaseCamera, fitCamera, pixelsPerMetre } from './camera.ts';
import { daylight } from './light.ts';
import { takePortraits } from './portraits.ts';
import { Scenery } from './scenery.ts';

const HAZE_FROM = 42;
const HAZE_TO = 104;
/** Metres from the boss's first place to the door behind him. */
const FRONT_BEHIND_BOSS = 7;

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
  private readonly fog = new Fog(0, HAZE_FROM, HAZE_TO);
  private readonly light;
  /** Each place is built when somebody first goes there, and kept. */
  private readonly places = new Map<WorldName, Scenery>();
  private here: Scenery;
  private frontAt = 0;
  private time = 0;

  /** Throws if the browser cannot draw in 3D. */
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.scene.fog = this.fog;
    this.light = daylight(this.scene);
    this.here = this.go('backyard');
  }

  /** Makes this the place that is drawn. */
  private go(world: WorldName): Scenery {
    let there = this.places.get(world);
    if (!there) {
      there = new Scenery(PLACES[world]);
      this.places.set(world, there);
      this.scene.add(there.group);
    }
    for (const place of this.places.values()) place.group.visible = place === there;
    this.fog.color.setHex(PLACES[world].haze);
    this.light(PLACES[world]);
    return there;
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

  /** Goes to this world, with its door shut and behind a boss who stands this far up the lane. Returns where the guests end. */
  build(world: WorldName, boss: number): number {
    const before = this.here;
    this.here = this.go(world);
    if (this.here !== before) this.prepare();
    this.frontAt = boss + FRONT_BEHIND_BOSS;
    this.door = 0;
    return this.frontAt - 3;
  }

  /** How far the door is open, from 0 to 1. */
  set door(open: number) {
    this.here.door = open;
  }

  /** `walked` is in metres and may fall between two steps. `shake` moves the camera by up to that many metres. */
  draw(walked: number, shake: number, seconds: number): void {
    this.here.draw(walked, this.frontAt, HAZE_TO + 8);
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
