/** The art page of the dev server, at /art.html: every character and thing close up, seen from the front and from behind. */
import { Color, Group, Mesh, MeshLambertMaterial, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { BOSS_FIGURES, COSTUMES, GUARD_FIGURES, guestFigure } from '../src/art/figure.ts';
import { BACKYARD } from '../src/art/backyard.ts';
import { CLOTHES } from '../src/art/style.ts';
import { archShape, SHOT_SHAPES, THING_SHAPES } from '../src/art/things.ts';
import { Figures } from '../src/render/figures.ts';
import { sunset } from '../src/render/light.ts';
import type { BufferGeometry } from 'three';

const CELL = 170;
const COLUMNS = Math.max(4, Math.floor(innerWidth / CELL));

interface Item {
  name: string;
  make: () => BufferGeometry;
  person: boolean;
  /** How high it is, in metres. */
  height: number;
}

const people = (list: Record<string, () => BufferGeometry>, height: number): Item[] => Object.entries(list).map(([name, make]) => ({ name, make, person: true, height }));
const things = (list: Record<string, () => BufferGeometry>, height: number): Item[] => Object.entries(list).map(([name, make]) => ({ name, make, person: false, height }));
const items: Item[] = [
  ...people(COSTUMES, 1.5),
  ...people({ guest: guestFigure }, 1.5),
  ...people(GUARD_FIGURES, 1.9),
  ...people(BOSS_FIGURES, 1.9),
  ...things(THING_SHAPES, 2.6),
  ...things(SHOT_SHAPES, 1),
  ...things({ gate: () => archShape(3.8, 2.4) }, 4),
];

const canvas = document.querySelector('canvas')!;
const renderer = new WebGLRenderer({ canvas, antialias: true });
const rows = Math.ceil((items.length * 2) / COLUMNS);
renderer.setPixelRatio(devicePixelRatio);
renderer.setSize(COLUMNS * CELL, rows * CELL);
renderer.setScissorTest(true);

// Everyone twice: as the game shows them, and from the other side.
const views = items.flatMap((item) => [false, true].map((turned) => ({ item, turned })));
const scenes = views.map(({ item, turned }, i) => {
  const scene = new Scene();
  scene.background = new Color(BACKYARD.driveway);
  sunset(scene);
  const group = new Group();
  let move = (_: number) => {};
  if (item.person) {
    const figures = new Figures(item.make(), 1, 0.3, [CLOTHES[i % CLOTHES.length]]);
    group.add(figures.group);
    move = (time) => {
      figures.begin();
      figures.put(0, 0, 1, time * 7, 0.6);
      figures.end();
    };
  } else {
    group.add(new Mesh(item.make(), new MeshLambertMaterial({ vertexColors: true })));
  }
  group.rotation.y = turned ? Math.PI : 0;
  scene.add(group);
  const half = item.height * 0.6;
  const camera = new OrthographicCamera(-half, half, half, -half, 0.1, 40);
  // The same slant as in the game.
  camera.position.set(0, 10, 18);
  camera.lookAt(0, 0, 0);
  camera.position.y += item.height * 0.5;
  const label = document.createElement('span');
  label.textContent = item.name;
  label.style.left = `${((i % COLUMNS) + 0.5) * CELL}px`;
  label.style.top = `${Math.floor(i / COLUMNS) * CELL + 4}px`;
  document.body.append(label);
  return { scene, camera, move };
});

renderer.setAnimationLoop((time) => {
  scenes.forEach(({ scene, camera, move }, i) => {
    move(time / 1000);
    const x = (i % COLUMNS) * CELL;
    const y = (rows - 1 - Math.floor(i / COLUMNS)) * CELL;
    renderer.setViewport(x, y, CELL, CELL);
    renderer.setScissor(x, y, CELL, CELL);
    renderer.render(scene, camera);
  });
});
