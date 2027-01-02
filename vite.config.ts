import { defineConfig } from 'vitest/config';
import manifest from './package.json' with { type: 'json' };
import { manifestLink } from './pwa/manifestLink.ts';
import { offlineCopy } from './pwa/offlineCopy.ts';
import { levelCheck } from './tools/levels.ts';

/** Shown in the debug overlay, so a phone can tell which build it is running. */
const build = `${manifest.version} ${process.env.GITHUB_SHA?.slice(0, 7) ?? 'local'}`;

export default defineConfig({
  // Relative asset paths, so the build works under GitHub Pages' /Gatecrasher/ or in any other folder.
  base: './',
  plugins: [levelCheck(), manifestLink(), offlineCopy()],
  define: { __BUILD__: JSON.stringify(build) },
  // three.js is free to use as long as its licence comes along.
  build: { chunkSizeWarningLimit: 900, license: { fileName: 'licences.txt' } },
  // The machines at GitHub are slow, and the bots keep all their processors busy.
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60_000 },
});
