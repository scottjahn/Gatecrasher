/** A new version comes out while somebody is playing. This has a server of its own, because it changes what is there. */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { expect, test } from '@playwright/test';
import { filesIn, workerFor } from '../pwa/offlineCopy.ts';
import { onDevice, pastTheTitle, withSave, won } from './helpers.ts';

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let dir: string;
let server: Server;

test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'gatecrasher-'));
  cpSync('dist', dir, { recursive: true });
  server = createServer(({ url }, answer) => {
    const path = new URL(url!, 'http://localhost').pathname.replace(/^\/Gatecrasher\//, '') || 'index.html';
    try {
      const file = readFileSync(join(dir, path));
      answer.setHeader('content-type', TYPES[extname(path)] ?? 'text/plain').end(file);
    } catch {
      answer.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));
});

test.afterEach(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  rmSync(dir, { recursive: true, force: true });
});

test('a new version waits until no run can be lost, and then keeps the save', async ({ page }) => {
  await withSave(page, { coins: 77, levels: won('the-driveway') });
  await page.goto(`http://localhost:${(server.address() as AddressInfo).port}/Gatecrasher/`);
  await onDevice(page);
  await pastTheTitle(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText('Drag to steer')).toBeHidden();

  const page2 = readFileSync(join(dir, 'index.html'), 'utf8').replace('<title>', '<meta name="edition" content="new" /><title>');
  writeFileSync(join(dir, 'index.html'), page2);
  writeFileSync(join(dir, 'sw.js'), workerFor(filesIn(dir)));
  await page.evaluate(async () => void (await (await navigator.serviceWorker.ready).update()));
  const update = page.getByRole('button', { name: 'New version ready. Tap to update.' });
  await expect(page.locator('.update')).toBeAttached();
  await expect(update).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Menu' })).toContainText('Paused');
  await expect(update).toBeHidden();
  const edition = page.locator('meta[name=edition]');
  await expect(edition).not.toBeAttached();

  await page.getByRole('button', { name: 'To the map' }).click();
  await update.click();
  await expect(edition).toBeAttached();
  await pastTheTitle(page);
  await expect(page.getByLabel('77 coins', { exact: true })).toBeVisible();
  await expect(update).toBeHidden();
});
