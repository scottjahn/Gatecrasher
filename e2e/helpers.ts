/** What the browser tests share. */
import { expect, type Page } from '@playwright/test';

/** Has the numbers for testing on screen from the start. */
export const withNumbers = (page: Page) => page.addInitScript(() => localStorage.setItem('gatecrasher.numbers', 'on'));

/** Plays on with this save, which stays as the game leaves it when the page is opened again. */
export const withSave = (page: Page, parts: object) =>
  page.addInitScript((text) => localStorage.getItem('gatecrasher.save') ?? localStorage.setItem('gatecrasher.save', text), JSON.stringify({ game: 'Gatecrasher', version: 2, ...parts }));

export const won = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { stars: 2, best: 99 }]));

export const pastTheTitle = (page: Page) => page.getByRole('button', { name: 'Tap to play' }).click();

/** Waits until the rules are moving and the scene is being drawn. */
export async function running(page: Page): Promise<void> {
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
export async function onDevice(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
    }
  });
}
