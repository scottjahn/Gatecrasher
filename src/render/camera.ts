/** Where the camera is, and how it keeps the whole lane in view on any window shape. */
import { PerspectiveCamera } from 'three';
import { LANE_WIDTH } from '../sim/rules.ts';

const HEIGHT = 9;
const BEHIND = 11;
/** The point it looks at, up the lane from the crew at 0. */
const LOOK_AHEAD = 8;
/** Room beside the lane, in metres on each side. */
const MARGIN = 0.6;

const reach = Math.hypot(HEIGHT, BEHIND + LOOK_AHEAD);
/** How far the crew is from the camera, measured straight along its view. */
const crewDepth = (HEIGHT * HEIGHT + BEHIND * (BEHIND + LOOK_AHEAD)) / reach;
const halfLane = (LANE_WIDTH / 2 + MARGIN) / crewDepth;
/** Windows wider than about 4:5 stop here and show more of the party on either side instead. */
const SMALLEST = 0.42;

/** The vertical field of view in degrees for a window of this width / height. */
export function fieldOfView(aspect: number): number {
  return (Math.atan(Math.max(halfLane / aspect, SMALLEST)) * 360) / Math.PI;
}

/** How many pixels a metre takes up beside the crew, in a window this high. */
export function pixelsPerMetre(camera: PerspectiveCamera, height: number): number {
  return height / 2 / (Math.tan((camera.fov * Math.PI) / 360) * crewDepth);
}

export function chaseCamera(): PerspectiveCamera {
  const camera = new PerspectiveCamera(50, 1, 0.5, 160);
  camera.position.set(0, HEIGHT, BEHIND);
  camera.lookAt(0, 0, -LOOK_AHEAD);
  return camera;
}

export function fitCamera(camera: PerspectiveCamera, width: number, height: number): void {
  camera.aspect = width / height;
  camera.fov = fieldOfView(camera.aspect);
  camera.updateProjectionMatrix();
}
