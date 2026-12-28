/** Has the finished page name its manifest by its whole path. */
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

const FILE = 'manifest.webmanifest';

/**
 * PWABuilder, which makes the Android app, looks for the manifest next to the address that somebody typed. Without the
 * slash at the end of it, a relative link leads out of our folder, and it says that there is no manifest.
 */
export function manifestLink(): Plugin {
  return {
    name: 'gatecrasher-manifest-link',
    // The dev server has the game in another place.
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const { id } = JSON.parse(readFileSync(new URL(`../public/${FILE}`, import.meta.url), 'utf8')) as { id: string };
        const link = `href="${FILE}"`;
        if (!html.includes(link)) this.error(`index.html has no ${link}`);
        return html.replace(link, `href="${id}${FILE}"`);
      },
    },
  };
}
