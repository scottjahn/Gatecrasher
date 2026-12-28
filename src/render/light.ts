/** The evening light, the same in the game and on the art page. */
import { DirectionalLight, HemisphereLight, type Scene } from 'three';

/** One warm sun, low and from the left behind the crew, and a violet sky that fills the shade. */
export function sunset(scene: Scene): void {
  const sun = new DirectionalLight(0xffd0a0, 2.5);
  sun.position.set(-7, 10, 9);
  scene.add(new HemisphereLight(0xe6d4ff, 0xa06a86, 1.9), sun);
}
