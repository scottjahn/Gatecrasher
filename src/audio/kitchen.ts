/** Cooks all sound in the background while the game is already on screen, one after the other, the short ones first. */
import { LAYERS } from './music.ts';
import { SOUNDS } from './sounds.ts';

export interface Dish {
  kind: 'sound' | 'layer';
  name: string;
  samples: Float32Array<ArrayBuffer>;
}

const serve = (kind: Dish['kind'], name: string, samples: Float32Array): void => {
  const dish: Dish = { kind, name, samples: samples as Float32Array<ArrayBuffer> };
  postMessage(dish, { transfer: [dish.samples.buffer] });
};

for (const [name, cook] of Object.entries(SOUNDS)) serve('sound', name, cook());
for (const [name, cook] of Object.entries(LAYERS)) serve('layer', name, cook());
close();
