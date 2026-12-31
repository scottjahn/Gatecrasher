import { readFileSync } from 'node:fs';
import type { BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { BOSS_FIGURES, COSTUMES, GUARD_FIGURES, guestFigure } from '../src/art/figure.ts';
import { PLACES } from '../src/art/places.ts';
import { MOST_DANCERS, MOST_FIRES, STRETCH } from '../src/art/scenery.ts';
import { softBox } from '../src/art/shapes.ts';
import { COLORS } from '../src/art/style.ts';
import { SHOT_SHAPES, THING_SHAPES } from '../src/art/things.ts';
import { LANE_WIDTH } from '../src/sim/rules.ts';

const corners = (shape: BufferGeometry) => shape.getAttribute('position').count;
const height = (shape: BufferGeometry) => {
  shape.computeBoundingBox();
  return shape.boundingBox!.max.y;
};

it('the style sheet and the screens use the same colours', () => {
  const css = readFileSync('src/style.css', 'utf8');
  const names = [...css.matchAll(/^ {2}--(\w+): #([0-9a-f]{6});/gm)];
  expect(names.length).toBeGreaterThanOrEqual(7);
  for (const [, name, color] of names) expect(`${name} ${color}`).toBe(`${name} ${COLORS[name as keyof typeof COLORS].toString(16)}`);
});

it('opens in one colour, from the screen that Android shows to the page', () => {
  const css = readFileSync('src/style.css', 'utf8');
  const { background_color: app, theme_color: bar } = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
  expect(css.match(/^body \{[^}]*background: (#\w+)/m)![1]).toBe(app);
  expect(css.match(/^\.opening \{[^}]*background: (#\w+)/m)![1]).toBe(app);
  expect(readFileSync('index.html', 'utf8')).toContain(`name="theme-color" content="${bar}"`);
  expect(bar).toBe(app);
});

it('a thin box stays sharp, with twelve triangles', () => {
  const thin = softBox([1, 2, 0.05]);
  expect(corners(thin)).toBe(24);
  expect(thin.getIndex()!.count).toBe(12 * 3);
});

describe('a soft box', () => {
  const box = softBox([1, 2, 3]);

  it('has no more corners than a sharp one, and is as big as asked', () => {
    expect(corners(box)).toBe(24);
    box.computeBoundingBox();
    expect(box.boundingBox!.max.toArray()).toEqual([0.5, 1, 1.5]);
  });

  it('is closed, and faces outwards everywhere', () => {
    const place = box.getAttribute('position');
    const list = [...box.getIndex()!.array];
    const edges = new Map<string, number>();
    const at = (i: number) => [place.getX(i), place.getY(i), place.getZ(i)];
    for (let t = 0; t < list.length; t += 3) {
      const [a, b, c] = list.slice(t, t + 3);
      const [p, q, r] = [a, b, c].map(at);
      const [u, v] = [q, r].map((point) => point.map((value, i) => value - p[i]));
      const out = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      expect(out.reduce((sum, value, i) => sum + value * p[i], 0)).toBeGreaterThan(0);
      for (const [from, to] of [[a, b], [b, c], [c, a]]) edges.set(`${from} ${to}`, (edges.get(`${from} ${to}`) ?? 0) + 1);
    }
    // Every edge is used once in each direction.
    for (const [edge, times] of edges) {
      expect(times).toBe(1);
      expect(edges.has(edge.split(' ').reverse().join(' '))).toBe(true);
    }
  });
});

describe('what a phone has to draw', () => {
  it.each(Object.entries({ ...COSTUMES, guest: guestFigure }))('%s is about a metre tall and simple', (_, make) => {
    expect(height(make())).toBeGreaterThan(0.9);
    expect(height(make())).toBeLessThan(1.55);
    expect(corners(make())).toBeLessThan(420);
  });

  it.each(Object.entries(GUARD_FIGURES))('%s stands taller than the crew, and is simple', (kind, make) => {
    expect(height(make())).toBeGreaterThan(1.3);
    // Hundreds of most of these are on screen at once.
    expect(corners(make())).toBeLessThan(['pinata', 'photographer', 'guest'].includes(kind) ? 600 : 500);
  });

  it('bosses and things stay within bounds', () => {
    for (const make of [...Object.values(BOSS_FIGURES), ...Object.values(THING_SHAPES)]) expect(corners(make())).toBeLessThan(1200);
    for (const make of Object.values(SHOT_SHAPES)) expect(corners(make())).toBeLessThan(200);
  });
});

describe.each(Object.entries(PLACES))('the place of the %s', (_, { stretch, far, front, dancers, fires, sky, haze }) => {
  const { things, shine } = stretch();
  const { walls, lights } = front();

  it('is simple enough for a phone', () => {
    expect(corners(things) + (shine ? corners(shine) : 0)).toBeLessThan(10_500);
    expect(corners(walls) + corners(lights)).toBeLessThan(8000);
    expect(corners(far())).toBeLessThan(4000);
    expect(dancers.length).toBeLessThanOrEqual(MOST_DANCERS);
    expect(fires.length).toBeLessThanOrEqual(MOST_FIRES);
  });

  it('has nothing standing on the lane', () => {
    for (const shape of shine ? [things, shine] : [things]) {
      const place = shape.getAttribute('position');
      for (let i = 0; i < place.count; i++) if (place.getY(i) > 0.02) expect(Math.abs(place.getX(i))).toBeGreaterThanOrEqual(LANE_WIDTH / 2);
    }
    for (const [x, z] of dancers) {
      expect(Math.abs(x)).toBeGreaterThan(LANE_WIDTH / 2 + 1);
      expect(-z).toBeLessThan(STRETCH);
    }
  });

  it('fades into its own sky', () => {
    expect(sky[3]).toBe(`#${haze.toString(16).padStart(6, '0')}`);
  });
});
