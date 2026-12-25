import { expect, test, type Page } from '@playwright/test';

/** Waits until the rules are moving and the scene is being drawn. */
async function running(page: Page): Promise<void> {
  const numbers = page.getByRole('button', { name: 'Debug numbers' });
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

test('opens, installs and plays offline', async ({ page, context }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));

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
