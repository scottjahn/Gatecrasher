import { expect, test, type Page } from '@playwright/test';

/** Has the numbers for testing on screen from the start. */
const withNumbers = (page: Page) => page.addInitScript(() => localStorage.setItem('gatecrasher.numbers', 'on'));

const pastTheTitle = (page: Page) => page.getByRole('button', { name: 'Tap to play' }).click();

/** Waits until the rules are moving and the scene is being drawn. */
async function running(page: Page): Promise<void> {
  await pastTheTitle(page);
  const numbers = page.getByRole('button', { name: 'Debug numbers' });
  await numbers.click();
  await expect(page.getByText('Drag to steer')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(numbers).toContainText(/draw calls [1-9]/);
  const step = async () => Number((await numbers.textContent())?.match(/step (\d+)/)?.[1]);
  const before = await step();
  await expect.poll(step).toBeGreaterThan(before);
}

/** Waits until the whole game is on the device and the worker answers for this page. */
async function onDevice(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
    }
  });
}

test('the crew follows a drag', async ({ page }) => {
  await page.goto('./');
  await pastTheTitle(page);
  const crew = page.getByText('8', { exact: true });
  const place = async () => (await crew.boundingBox())!.x;
  const start = await place();
  await page.mouse.move(200, 500);
  await page.mouse.down();
  await page.mouse.move(120, 500, { steps: 5 });
  await expect(page.getByText('Drag to steer')).toBeHidden();
  await expect.poll(place).toBeLessThan(start - 60);
  // Still held down, so the crew stays with the finger on the way back.
  await page.mouse.move(280, 500, { steps: 5 });
  await expect.poll(place).toBeGreaterThan(start + 60);
});

test('opens, installs and plays offline', async ({ page, context }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));

  await withNumbers(page);
  await page.goto('./');
  await running(page);
  await onDevice(page);

  await test.step('the browser accepts it as an app of its own', async () => {
    const devtools = await context.newCDPSession(page);
    const { errors } = await devtools.send('Page.getAppManifest');
    expect(errors).toEqual([]);
    const { installabilityErrors } = await devtools.send('Page.getInstallabilityErrors');
    // Test windows count as private ones, which is the only thing that may stand in the way.
    expect(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito')).toEqual([]);
    const { appId } = await devtools.send('Page.getAppId');
    expect(new URL(appId!).pathname).toBe('/Gatecrasher/');
  });

  await test.step('it opens without a network', async () => {
    await context.setOffline(true);
    expect(await page.evaluate(() => fetch('./not-on-the-device').then(() => 'answered', () => 'no network'))).toBe('no network');
    await page.reload();
    await running(page);
    await context.setOffline(false);
  });

  expect(problems.filter((problem) => !problem.includes('ERR_INTERNET_DISCONNECTED'))).toEqual([]);
});

test('comes back after Android takes its graphics away', async ({ page }) => {
  await withNumbers(page);
  await page.goto('./');
  await running(page);
  // Taken away and given back by the browser's own switch for testing this.
  await page.evaluate(() => {
    const gl = document.querySelector<HTMLCanvasElement>('#stage')!.getContext('webgl2')!;
    const graphics = gl.getExtension('WEBGL_lose_context')!;
    graphics.loseContext();
    setTimeout(() => graphics.restoreContext(), 300);
  });
  await expect(page.getByText('One moment…')).toBeVisible();
  await expect(page.getByText('Drag to go on')).toBeVisible();
  const { width, height } = page.viewportSize()!;
  const middle = () => page.screenshot({ clip: { x: width / 2 - 50, y: height * 0.7, width: 100, height: height * 0.3 } });
  const still = await middle();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText('Drag to go on')).toBeHidden();
  // The lane moves again, so the picture is really being drawn.
  await expect.poll(async () => (await middle()).equals(still)).toBe(false);
});

test('the stress test runs and reports', async ({ page }) => {
  await page.goto('./#stress=0.1');
  await expect(page.getByText(/Stress test: 0:0\d left/)).toBeVisible();
  const report = page.getByRole('dialog', { name: 'Stress test report' });
  await expect(report).toBeVisible({ timeout: 25_000 });
  await expect(report).toContainText(/ 1 +\d+\.\d +\d+\.\d/);
  await report.getByRole('button', { name: 'Back to the game' }).click();
  await expect(page.getByText('Drag to steer')).toBeVisible();
});

test('winning leads to the next level, which is still there after a reload', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(String(error)));
  await withNumbers(page);
  // A big crew just in front of the first boss.
  await page.goto('./#level=1&from=300&crew=2000&weapon=confetti');
  await expect(page.getByRole('heading', { name: '1. The driveway' })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  const result = page.getByRole('dialog', { name: 'How it went' });
  await expect(result).toContainText('You’re in!', { timeout: 15_000 });
  await result.getByRole('button', { name: 'Next party' }).click();
  await expect(page.getByRole('heading', { name: '2. Skate night' })).toBeVisible();
  await page.goto('./');
  await pastTheTitle(page);
  await expect(page.getByRole('heading', { name: '2. Skate night' })).toBeVisible();

  // Any level can be picked, for testing.
  await page.getByRole('button', { name: 'Debug numbers' }).click();
  await page.getByRole('combobox', { name: 'Level' }).selectOption('10. Full house');
  await expect(page.getByRole('heading', { name: '10. Full house' })).toBeVisible();
  await expect(page.getByText('Drag to steer')).toBeVisible();
  expect(problems).toEqual([]);
});

test('pauses, remembers what is switched off, and makes sound after the first tap', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(String(error)));
  // Listens in on the sound: how it is, and everything that starts to play.
  await page.addInitScript(() => {
    const heard = { played: 0, looped: 0, contexts: [] as AudioContext[] };
    Object.assign(window, { heard });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...when: number[]) {
      if (this.loop) heard.looped += 1;
      else heard.played += 1;
      if (!heard.contexts.includes(this.context as AudioContext)) heard.contexts.push(this.context as AudioContext);
      start.apply(this, when as [number]);
    };
  });
  type Listening = Window & { heard: { played: number; looped: number; contexts: AudioContext[] } };
  const heard = () => page.evaluate(() => {
    const { played, looped, contexts } = (window as unknown as Listening).heard;
    return { played, looped, states: contexts.map(({ state }) => state) };
  });

  await page.goto('./');
  await pastTheTitle(page);
  // All five layers of the music, in one go.
  await expect.poll(async () => (await heard()).looped, { timeout: 20_000 }).toBe(5);
  expect((await heard()).states).toEqual(['running']);
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await heard()).played).toBeGreaterThan(5);

  await page.keyboard.press('Escape');
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await expect(menu).toContainText('Paused');
  const bar = page.locator('.progress-fill');
  const place = await bar.getAttribute('style');
  await page.waitForTimeout(400);
  expect(await bar.getAttribute('style')).toBe(place);

  const sounds = menu.getByRole('button', { name: 'Sounds' });
  await sounds.click();
  await expect(sounds).toHaveAttribute('aria-pressed', 'false');
  await menu.getByRole('button', { name: 'Go on' }).click();
  await expect(page.getByText('Drag to go on')).toBeVisible();
  const { played } = await heard();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => bar.getAttribute('style')).not.toBe(place);
  expect((await heard()).played).toBe(played);

  await page.reload();
  await pastTheTitle(page);
  await page.getByRole('button', { name: 'Pause and settings' }).click();
  await expect(menu).toContainText('Settings');
  await expect(sounds).toHaveAttribute('aria-pressed', 'false');
  expect(problems).toEqual([]);
});
