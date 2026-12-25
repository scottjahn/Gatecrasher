/** The rules must give the same run from the same start on every device, and run on a server with no screen. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const files = readdirSync('src/sim', { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.ts'));

describe.each(files)('src/sim/%s', (file) => {
  const code = readFileSync(join('src/sim', file), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

  it('imports nothing from outside src/sim', () => {
    const imports = [...code.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((match) => match[1]);
    expect(imports.filter((path) => !/^\.\/[^.]/.test(path))).toEqual([]);
  });

  it('uses no clock, chance or browser', () => {
    expect(code).not.toMatch(/\b(Math\.random|Date|performance|window|document|navigator|localStorage|setTimeout|requestAnimationFrame)\b/);
  });
});
