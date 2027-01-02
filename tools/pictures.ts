/**
 * Takes the pictures that show the game to others: the one for links, and those that phones and shops show before
 * installing. Needs Chrome; `BROWSER_CHANNEL=msedge` uses Edge instead. They are not kept on players' devices.
 */
import { mkdirSync } from 'node:fs';
import { chromium, type Page } from '@playwright/test';
import { createServer } from 'vite';

const FOLDER = 'public/pictures';

interface Picture {
  file: string;
  width: number;
  height: number;
  /** Real pixels for each one of those. */
  sharp: number;
  /** A spot in a level, as the level page opens it, or nothing for the map. */
  spot: string;
  /** Milliseconds of play before the picture is taken. */
  after: number;
  /** For links: no numbers or buttons, and the name of the game over it. */
  named?: boolean;
}

const PHONE = { width: 405, height: 720, sharp: 8 / 3 };
const PICTURES: Picture[] = [
  { file: 'share.jpg', width: 1200, height: 630, sharp: 1, spot: 'level=9&from=93&crew=110&weapon=cake', after: 1500, named: true },
  { file: 'backyard.jpg', ...PHONE, spot: 'level=6&from=72&crew=45&weapon=confetti', after: 900 },
  { file: 'club.jpg', ...PHONE, spot: 'level=20&from=9999&crew=150&weapon=laser', after: 4300 },
  { file: 'yacht.jpg', ...PHONE, spot: 'level=26&from=85&crew=60&weapon=popper', after: 700 },
  { file: 'mansion.jpg', ...PHONE, spot: 'level=36&from=50&crew=80&weapon=cake', after: 1500 },
  { file: 'moon.jpg', ...PHONE, spot: 'level=41&from=50&crew=60&weapon=confetti', after: 1700 },
  { file: 'map.jpg', ...PHONE, spot: '', after: 600 },
  { file: 'wide.jpg', width: 1280, height: 720, sharp: 1.5, spot: 'level=29&from=150&crew=90&weapon=cake', after: 700 },
];

const save = { game: 'Gatecrasher', version: 3, coins: 460, levels: Object.fromEntries(['the-driveway', 'skate-night', 'pop', 'members-only', 'lawn-care', 'pinata-party'].map((id, i) => [id, { stars: 3 - (i % 2), best: 120 }])) };

async function take(page: Page, { file, spot, after, named }: Picture, address: string): Promise<void> {
  await page.addInitScript((text) => localStorage.setItem('gatecrasher.save', text), JSON.stringify(save));
  await page.goto(`${address}#${spot}`);
  await page.locator('.title').waitFor({ state: 'attached' });
  // The first frames are slow, and what is in them could be anything.
  await page.waitForTimeout(1200);
  if (spot) await page.keyboard.press('ArrowLeft');
  else await page.locator('.title').click();
  await page.waitForTimeout(after);
  if (named) {
    await page.addStyleTag({ content: '#game > :not(#stage, .banner) { display: none !important } .banner { position: absolute; top: 26px; left: 50%; width: 560px; transform: translateX(-50%) }' });
    await page.evaluate(() => {
      const banner = document.createElement('div');
      banner.className = 'banner';
      banner.innerHTML = document.querySelector('.logo')!.innerHTML;
      document.querySelector('#game')!.append(banner);
    });
  }
  await page.screenshot({ path: `${FOLDER}/${file}`, type: 'jpeg', quality: 86 });
}

mkdirSync(FOLDER, { recursive: true });
const server = await createServer({ server: { port: 5210 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'chrome', args: ['--mute-audio'] });
const problems = await Promise.all(
  PICTURES.map(async (picture) => {
    const { width, height, sharp } = picture;
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: sharp });
    const page = await context.newPage();
    const found: string[] = [];
    page.on('pageerror', (error) => found.push(`${picture.file}: ${error}`));
    await take(page, picture, server.resolvedUrls!.local[0]);
    await context.close();
    return found;
  }),
);
await browser.close();
await server.close();
if (problems.flat().length) throw new Error(problems.flat().join('\n'));
