/** The rules must give the same run from the same start on every device, and run on a server with no screen. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const filesIn = (folder: string) => readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.ts')).map((file) => ({ folder, file }));

/** The saves and rewards are pure as well, so that the economy can be played through without a screen. They may use the rules. */
const MAY_USE: Record<string, RegExp> = { 'src/sim': /^\.\/[^.]/, 'src/progress': /^(\.|\.\.\/sim)\/[^.]/ };

describe.each(Object.keys(MAY_USE).flatMap(filesIn))('$folder/$file', ({ folder, file }) => {
  const code = readFileSync(join(folder, file), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

  it('imports nothing from outside', () => {
    const imports = [...code.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((match) => match[1]);
    expect(imports.filter((path) => !MAY_USE[folder].test(path))).toEqual([]);
  });

  it('uses no clock, chance or browser', () => {
    expect(code).not.toMatch(/\b(Math\.random|Date\.now|new Date|performance|window|document|navigator|localStorage|setTimeout|requestAnimationFrame)\b/);
  });
});
