/**
 * Draws the app icons: the coloured ones from `iconPicture.ts`, and the plain one that Android paints in the colours of
 * the phone. The small one in browser tabs, `public/favicon.svg`, is drawn by hand after them. Needs Chrome;
 * `BROWSER_CHANNEL=msedge` uses Edge instead.
 */
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

/** How round the corners are of an icon that nobody else cuts. */
const ROUND = 0.19;

/** Android cuts maskable icons to a shape of its own, so everything that matters is well inside of them. */
const ICONS: [file: string, size: number, room: number, round: number][] = [
  ['icon-192.png', 192, 0.94, ROUND],
  ['icon-512.png', 512, 0.94, ROUND],
  ['maskable-192.png', 192, 0.82, 0],
  ['maskable-512.png', 512, 0.82, 0],
  ['apple-touch-icon.png', 180, 0.94, 0],
];

/** One colour on nothing: only the shape counts, so the face is cut out of it. */
const PLAIN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <mask id="face"><rect width="512" height="512" fill="#fff"/><ellipse cx="222" cy="282" rx="15" ry="22"/><ellipse cx="290" cy="282" rx="15" ry="22"/><path d="M214 318h84l-10 34h-64z"/></mask>
  <g fill="#fff">
    <g mask="url(#face)"><rect x="176" y="236" width="160" height="136" rx="26"/></g>
    <path d="M256 116l46 106h-92z"/><circle cx="256" cy="116" r="20"/>
    <path d="M206 386h100l16 40H190z"/>
    ${[[-1, 330], [-1, 262], [-1, 196], [1, 330], [1, 262], [1, 196]].map(([side, y]) => `<circle cx="${256 + side * (y === 196 ? 122 : 136)}" cy="${y}" r="25"/>`).join('')}
    <circle cx="178" cy="142" r="25"/><circle cx="334" cy="142" r="25"/>
  </g>
</svg>`;

const server = await createServer({ server: { port: 5211 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'chrome' });
const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
await page.goto(`${server.resolvedUrls!.local[0]}art.html`);
for (const [file, ...how] of ICONS) {
  const picture = await page.evaluate(async (how) => {
    const path = '/tools/iconPicture.ts';
    const { takeIcon } = (await import(path)) as typeof import('./iconPicture.ts');
    return takeIcon(...how);
  }, how as [number, number, number]);
  writeFileSync(`public/${file}`, Buffer.from(picture.split(',')[1], 'base64'));
}
await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${PLAIN}`);
await page.screenshot({ path: 'public/monochrome-512.png', omitBackground: true });
await browser.close();
await server.close();
