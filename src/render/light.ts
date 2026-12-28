/** The light on everything: one sun, and a sky that fills the shade. Each world has its own. */
import { DirectionalLight, HemisphereLight, type Scene } from 'three';
import { backyard } from '../art/backyard.ts';
import type { Place } from '../art/scenery.ts';

/** Lights the scene as in the backyard, and returns what lights it as somewhere else. */
export function daylight(scene: Scene): (place: Place) => void {
  const sun = new DirectionalLight();
  const shade = new HemisphereLight();
  scene.add(shade, sun);
  const as = ({ sun: { color, strength, from }, shade: { above, below, strength: fill } }: Place) => {
    sun.color.setHex(color);
    sun.intensity = strength;
    sun.position.set(...from);
    shade.color.setHex(above);
    shade.groundColor.setHex(below);
    shade.intensity = fill;
  };
  as(backyard);
  return as;
}
