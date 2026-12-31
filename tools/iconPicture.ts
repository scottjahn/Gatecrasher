/**
 * The picture on the icon: one of the crew bursts in through a balloon arch. It is made of the same blocks and colours as
 * the game, and has the only face in it, because the game shows the crew from behind. `tools/icons.ts` takes it.
 */
import { AmbientLight, Color, DirectionalLight, Group, Mesh, MeshLambertMaterial, PerspectiveCamera, Scene, SphereGeometry, WebGLRenderer } from 'three';
import { block, box, fill, join, type Look, type ShapeName, type Three } from '../src/art/shapes.ts';
import { COLORS } from '../src/art/style.ts';

const { gold, pink, mint, orange, sky, cream, ink } = COLORS;
const SKIN = 0xf6c9a0;
const HAIR = 0x4a2f22;

const solid = (blocks: Parameters<typeof join>[0]) => new Mesh(join(blocks), new MeshLambertMaterial({ vertexColors: true }));
/** Seen this close, the balls of the game would have corners. */
const at = (shape: ShapeName, color: number, size: Three, middle: Three, look?: Look) => {
  const made = block(shape, color, size, middle, look);
  if (shape !== 'ball') return made;
  const smooth = new SphereGeometry(0.5, 40, 28).scale(...size).translate(...middle);
  smooth.deleteAttribute('uv');
  return fill(smooth, 'color', new Color(color).toArray());
};

/** Cut off by the lower edge, so that there is room for the face. */
function misfit(): Group {
  const whole = new Group();
  const body = solid([
    box(pink, [1.02, 1.5, 0.5], [0, -1.12, 0], { top: 0.7 }),
    // Both arms up.
    ...[-1, 1].flatMap((side) => [
      box(pink, [0.24, 0.52, 0.24], [side * 0.54, -0.42, 0.02], { turn: [0, 0, side * -0.75] }),
      at('ball', SKIN, [0.27, 0.27, 0.27], [side * 0.76, -0.18, 0.06]),
    ]),
  ]);
  const head = solid([
    box(SKIN, [0.94, 0.78, 0.7], [0, 0, 0]),
    box(HAIR, [1, 0.32, 0.76], [0, 0.29, -0.06]),
    at('cone', gold, [0.72, 0.72, 0.72], [0, 0.78, 0]),
    at('ball', cream, [0.26, 0.26, 0.26], [0, 1.13, 0]),
    // Dots on the hat.
    ...([[-0.16, 0.56], [0.13, 0.63], [-0.03, 0.8]] as const).map(([x, y]) => at('ball', pink, [0.11, 0.11, 0.06], [x, y, 0.36 - (y - 0.42) * 0.48])),
    ...[-1, 1].flatMap((side) => [at('ball', ink, [0.16, 0.23, 0.08], [side * 0.22, -0.01, 0.35]), at('ball', 0xffffff, [0.06, 0.07, 0.04], [side * 0.22 + 0.03, 0.05, 0.39])]),
    // A grin.
    box(ink, [0.4, 0.17, 0.05], [0, -0.235, 0.35], { top: 1.25 }),
    box(0xffffff, [0.4, 0.06, 0.05], [0, -0.185, 0.365]),
  ]);
  head.rotation.z = -0.1;
  whole.add(body, head);
  return whole;
}

/** Balloons in the five colours of the party, big and small in turn. Its feet are below the picture as well. */
function arch(): Mesh {
  const paint = [mint, gold, pink, sky, orange];
  const balloon = (i: number, x: number, y: number) => {
    const size = i % 2 ? 0.44 : 0.54;
    return at('ball', paint[i % paint.length], [size, size * 1.06, size], [x, y, -0.6]);
  };
  const over = 9;
  const radius = 1.16;
  const round = Array.from({ length: over }, (_, i) => balloon(i, -Math.cos((i / (over - 1)) * Math.PI) * radius, 0.12 + Math.sin((i / (over - 1)) * Math.PI) * radius));
  const legs = [1, 2, 3, 4, 5].flatMap((i) => [-1, 1].map((side) => balloon((side < 0 ? 5 : over - 1) + i * (side < 0 ? 4 : 1), side * radius, 0.12 - i * 0.42)));
  return solid([...round, ...legs]);
}

function confetti(): Mesh {
  const paint = [cream, mint, gold, sky, orange];
  const places: [number, number][] = [[-0.72, 0.34], [0.7, 0.4], [-0.5, 0.76], [0.52, 0.78], [-0.82, -0.62], [0.84, -0.6]];
  return solid(places.map(([x, y], i) => box(paint[i % paint.length], [0.15, 0.1, 0.03], [x, y, -0.2], { turn: [0.3, 0.4, i * 1.3] })));
}

/** `room` is how much of the picture the arch fills, `round` how round the corners are. Both are parts of the whole. */
export function takeIcon(size: number, room: number, round: number): string {
  const canvas = document.createElement('canvas');
  // Drawn larger and made smaller, for edges as smooth as they can be.
  canvas.width = canvas.height = size * 4;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  const scene = new Scene();
  const sun = new DirectionalLight(0xfff4e6, 2.7);
  sun.position.set(-1.5, 3, 4);
  scene.add(sun, new AmbientLight(0xeadfff, 2.2), misfit(), arch(), confetti());
  const camera = new PerspectiveCamera(24, 1, 0.1, 30);
  const away = 1.42 / room / Math.tan((12 * Math.PI) / 180);
  camera.position.set(0, 0.34, away);
  camera.lookAt(0, 0.22, 0);
  renderer.setSize(size * 4, size * 4, false);
  renderer.render(scene, camera);

  const paper = document.createElement('canvas');
  paper.width = paper.height = size;
  const pen = paper.getContext('2d')!;
  pen.beginPath();
  pen.roundRect(0, 0, size, size, size * round);
  pen.clip();
  const glow = pen.createRadialGradient(size / 2, size * 0.46, 0, size / 2, size * 0.46, size * 0.72);
  // The violet at the edge is the one the app opens with.
  glow.addColorStop(0, '#ff8f6b');
  glow.addColorStop(0.32, '#c14f86');
  glow.addColorStop(0.72, '#5a2f86');
  glow.addColorStop(1, '#3a2466');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, size, size);
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(canvas, 0, 0, size, size);
  renderer.dispose();
  return paper.toDataURL('image/png');
}
