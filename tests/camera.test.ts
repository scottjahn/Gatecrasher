import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { chaseCamera, fitCamera } from '../src/render/camera.ts';
import { LANE_WIDTH } from '../src/sim/rules.ts';

const windows: [string, number, number][] = [
  ['a narrow phone', 360, 800],
  ['a tall phone', 412, 915],
  ['a small old phone', 320, 480],
  ['a folded-out phone', 720, 780],
  ['a tablet', 768, 1024],
  ['a phone on its side', 915, 412],
  ['a desktop', 1920, 1080],
  ['a very wide desktop', 3440, 1440],
];

describe.each(windows)('on %s', (_name, width, height) => {
  const camera = chaseCamera();
  fitCamera(camera, width, height);
  camera.updateMatrixWorld();
  const onScreen = (x: number, z: number) => new Vector3(x, 0, z).project(camera);

  it('shows the whole width of the lane where the crew walks', () => {
    for (const side of [-1, 1]) {
      const { x, y } = onScreen((side * LANE_WIDTH) / 2, 0);
      expect(Math.abs(x)).toBeLessThan(1);
      expect(Math.abs(y)).toBeLessThan(0.75);
    }
  });

  it('shows the lane a long way ahead', () => {
    expect(onScreen(0, -60).y).toBeLessThan(1);
  });
});
