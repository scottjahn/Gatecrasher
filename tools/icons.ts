/** Draws the app icons from `public/favicon.svg`. Needs Chrome; `BROWSER_CHANNEL=msedge` uses Edge instead. */
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const ROUNDED = readFileSync('public/favicon.svg', 'utf8');
// Android cuts maskable icons to its own shape, so they fill the square and keep the art well inside it.
const FULL = ROUNDED.replace(' rx="96"', '').replace('<g id="art">', '<g id="art" transform="translate(51 51) scale(0.8)">');

const ICONS: [file: string, size: number, svg: string][] = [
  ['icon-192.png', 192, ROUNDED],
  ['icon-512.png', 512, ROUNDED],
  ['maskable-192.png', 192, FULL],
  ['maskable-512.png', 512, FULL],
  ['apple-touch-icon.png', 180, FULL],
];

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'chrome' });
const page = await browser.newPage();
for (const [file, size, svg] of ICONS) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`);
  await page.screenshot({ path: `public/${file}`, omitBackground: true });
}
await browser.close();
