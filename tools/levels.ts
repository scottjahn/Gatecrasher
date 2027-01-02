/** Reads the level files and checks them, for the build, the dev server, the tests and the bots. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import type { Plugin } from 'vite';
import { idOf, levelFrom, type Level, type LevelFile } from '../src/sim/level.ts';
import { BOSS_STOP, FLIGHT, GUARDS, LANE_WIDTH, MARCH_SPEED, SPRINKLER_RADIUS, TRAMPOLINE_RADIUS } from '../src/sim/rules.ts';

const FOLDER = join(import.meta.dirname, '../content/levels');
/** From the performance targets in `docs/MILESTONES.md`, and how far ahead guards are drawn. */
const MOST_IN_SIGHT = 400;
const SIGHT = 95;
/** Seconds from the start to the boss. */
const LONGEST = 100;

const matches = new Ajv2020({ allErrors: true, strict: false }).compile(
  JSON.parse(readFileSync(join(FOLDER, '../level.schema.json'), 'utf8')),
);

/** Everything wrong with a level, in words. */
export function problemsIn(data: unknown): string[] {
  if (!matches(data)) {
    // Leaves out the lines that only follow from another mistake in the same place.
    const errors = matches.errors!.filter(({ keyword }) => keyword !== 'if' && keyword !== '$ref');
    const real = errors.filter((a) => a.keyword !== 'unevaluatedProperties' || !errors.some((b) => b !== a && b.instancePath === a.instancePath && b.keyword !== a.keyword));
    return real.map(({ instancePath, message, params }) => {
      const what = params.unevaluatedProperty ?? params.additionalProperty;
      return `${instancePath || 'the level'} ${message}${what ? `: ${what}` : ''}${params.allowedValues ? `: ${params.allowedValues.join(', ')}` : ''}`;
    });
  }
  const { rows, hordes, hazards = [], crates = [], lights = [], trampolines = [], boss, stars } = data as LevelFile;
  const problems: string[] = [];
  if (stars && stars[0] >= stars[1]) problems.push('three stars have to take more members than two');
  const door = boss.at - BOSS_STOP;
  if (door > LONGEST * MARCH_SPEED) problems.push(`the way to the boss takes ${Math.round(door / MARCH_SPEED)} seconds, and ${LONGEST} is the most`);
  for (const [name, list] of Object.entries({ rows, hordes, hazards, crates, lights, trampolines })) {
    list.forEach(({ at }, i) => {
      if (at >= door) problems.push(`${name}[${i}] at ${at} is past the place where the crew stops for the boss, ${door}`);
      if (i > 0 && list[i - 1].at > at) problems.push(`${name}[${i}] at ${at} comes before the one above it`);
    });
  }
  rows.forEach(({ at, gates }, i) => {
    if (gates[0] === null && gates[1] === null) problems.push(`rows[${i}] has no gates`);
    if (i > 0 && at - rows[i - 1].at < 15) problems.push(`rows[${i}] is less than 15 metres from the one before`);
  });
  hordes.forEach(({ x, width, kind }, i) => {
    if (Math.abs(x) + Math.max(width / 2, GUARDS[kind].radius) > LANE_WIDTH / 2) problems.push(`hordes[${i}] sticks out of the lane`);
  });
  hazards.forEach(({ kind, x, reach = 0 }, i) => {
    if (kind === 'speaker' && Math.abs(x) + reach > LANE_WIDTH / 2) problems.push(`hazards[${i}] rolls off the lane`);
    if (kind === 'sprinkler' && Math.abs(x) < SPRINKLER_RADIUS / 2) problems.push(`hazards[${i}] is so near the middle that nobody can get past`);
  });
  lights.forEach(({ x, reach }, i) => {
    if (Math.abs(x) + reach > LANE_WIDTH / 2) problems.push(`lights[${i}] wanders off the lane`);
  });
  trampolines.forEach(({ at, x, reach = 0 }, i) => {
    if (Math.abs(x) + reach + TRAMPOLINE_RADIUS > LANE_WIDTH / 2) problems.push(`trampolines[${i}] sticks out of the lane`);
    if (at < door && at + FLIGHT * MARCH_SPEED >= door) problems.push(`trampolines[${i}] throws the crew at the boss`);
  });
  for (const { at } of hordes) {
    const inSight = hordes.filter((horde) => horde.at >= at && horde.at < at + SIGHT).reduce((sum, { guards }) => sum + guards, 0);
    if (inSight > MOST_IN_SIGHT) problems.push(`${inSight} guards can be in sight at once from ${at}, and ${MOST_IN_SIGHT} is the most a phone can draw`);
  }
  return problems;
}

/** The level in this text. Throws with everything that is wrong with it. */
export function parseLevel(text: string, name: string): Level {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new Error(`${name}: ${(error as Error).message}`);
  }
  const problems = problemsIn(data);
  if (problems.length) throw new Error(`${name}:\n${problems.map((problem) => `- ${problem}`).join('\n')}`);
  return levelFrom(data as LevelFile);
}

const files = () => readdirSync(FOLDER).filter((file) => file.endsWith('.json')).sort();

/** What the levels are called in a save, in the same order as `readLevels`. */
export const levelIds = (): string[] => files().map(idOf);

export function readLevels(): Level[] {
  return files().map((file) => parseLevel(readFileSync(join(FOLDER, file), 'utf8'), file));
}

/** Stops the build at a broken level, and shows what is wrong with it over the page of the dev server. */
export function levelCheck(): Plugin {
  return {
    name: 'gatecrasher-level-check',
    enforce: 'pre',
    transform(code, id) {
      const file = /content\/levels\/([^/]+\.json)$/.exec(id.split('?')[0])?.[1];
      if (!file) return;
      try {
        parseLevel(code, file);
      } catch (error) {
        this.error((error as Error).message);
      }
    },
  };
}
