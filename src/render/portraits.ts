/** Pictures of the crew for the screens, taken of the same figures that run up the lane. */
import { OrthographicCamera, Scene, SRGBColorSpace, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { type Costume, COSTUMES } from '../art/figure.ts';
import { COLORS } from '../art/style.ts';
import { Figures } from './figures.ts';
import { daylight } from './light.ts';

const WIDTH = 220;
const HEIGHT = 260;

/** Each as the address of a picture with nothing behind it. */
export function takePortraits(renderer: WebGLRenderer): Record<Costume, string> {
  const film = new WebGLRenderTarget(WIDTH, HEIGHT, { samples: 4, colorSpace: SRGBColorSpace });
  const camera = new OrthographicCamera(-0.62, 0.62, 0.73, -0.73, 0.1, 20);
  // From the front, which the game never shows.
  camera.position.set(-2.6, 2.6, -6);
  camera.lookAt(0, 0.68, 0);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const paper = canvas.getContext('2d')!;
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
  const pictures = Object.entries(COSTUMES).map(([name, make]) => {
    const scene = new Scene();
    daylight(scene);
    const figures = new Figures(make(), 1, 0.3, [COLORS.pink]);
    figures.begin();
    figures.put(0, 0, 1, 0.9, 0.5);
    figures.end();
    // The sun stands behind the crew, so they turn around instead of the camera.
    scene.add(figures.group);
    for (const light of scene.children) if (light.type === 'DirectionalLight') light.position.z *= -1;
    renderer.setRenderTarget(film);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(film, 0, 0, WIDTH, HEIGHT, pixels);
    renderer.setRenderTarget(null);
    figures.dispose();
    const picture = paper.createImageData(WIDTH, HEIGHT);
    // The graphics chip counts its rows from the bottom.
    for (let y = 0; y < HEIGHT; y++) picture.data.set(pixels.subarray(y * WIDTH * 4, (y + 1) * WIDTH * 4), (HEIGHT - 1 - y) * WIDTH * 4);
    paper.putImageData(picture, 0, 0);
    return [name, canvas.toDataURL()];
  });
  film.dispose();
  return Object.fromEntries(pictures) as Record<Costume, string>;
}
