import { expect, test } from '@playwright/test';
import { onDevice, pastTheTitle, running, withNumbers, withSave, won } from './helpers.ts';

test('the manifest is found from the address without its last slash too', async ({ page, request, baseURL }) => {
  await page.goto('./');
  const link = await page.locator('link[rel=manifest]').getAttribute('href');
  // As PWABuilder does it, which makes the Android app.
  for (const typed of [baseURL!, baseURL!.replace(/\/$/, '')]) {
    const answer = await request.get(new URL(link!, typed).href);
    expect(answer.headers()['content-type']).toContain('manifest+json');
    expect(await answer.json()).toMatchObject({ id: '/Gatecrasher/', display: 'fullscreen' });
  }
});

test('the pictures for links and shops are there', async ({ page, request }) => {
  await page.goto('./');
  const share = new URL((await page.locator('meta[property="og:image"]').getAttribute('content'))!).pathname;
  const { screenshots } = (await (await request.get('manifest.webmanifest')).json()) as { screenshots: { src: string }[] };
  for (const address of [share, ...screenshots.map(({ src }) => src), 'licences.txt']) expect((await request.get(address)).status(), address).toBe(200);
});

test('the crew follows a drag', async ({ page }) => {
  await page.goto('./');
  await pastTheTitle(page);
  const crew = page.getByText('10', { exact: true });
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

test('a link opens a spot in a level, and any level can be picked for testing', async ({ page }) => {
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
  // Such a run does not count.
  expect(await page.evaluate(() => localStorage.getItem('gatecrasher.save'))).toBeNull();

  await page.getByRole('button', { name: 'Debug numbers' }).click();
  await page.getByRole('combobox', { name: 'Level' }).selectOption('10. Full house');
  await expect(page.getByRole('heading', { name: '10. Full house' })).toBeVisible();
  await expect(page.getByText('Drag to steer')).toBeVisible();
  expect(problems).toEqual([]);
});

test('every world has its own boss at the door', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  for (const [level, boss] of [[10, 'Head of Security'], [20, 'The DJ'], [30, 'The Captain'], [40, 'The Host'], [50, 'The Astronaut']] as const) {
    // Further than there is, so the crew starts right in front of him.
    await page.goto(`./#level=${level}&from=9999&crew=90&weapon=cake`);
    await expect(page.getByRole('heading', { name: `${level}. ` })).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('.progress')).toContainText(boss);
  }
  expect(problems).toEqual([]);
});

test('a win brings stars and coins, opens the next level for good, and is the moment to offer installing', async ({ page, isMobile }) => {
  // It is the same on every screen, and takes a while.
  test.skip(!isMobile);
  test.setTimeout(240_000);
  await page.addInitScript(() => {
    localStorage.setItem('gatecrasher.quality', '0');
    // Time goes five times as fast, which is the most the game keeps up with.
    const [now, frame] = [performance.now.bind(performance), requestAnimationFrame.bind(window)];
    performance.now = () => now() * 5;
    window.requestAnimationFrame = (call) => frame((time) => call(time * 5));
  });
  // Strong enough to win by standing on the right.
  await withSave(page, { upgrades: { crew: 10, power: 10, rate: 10 }, levels: won('the-driveway', 'skate-night') });
  await page.goto('./');
  // What Chrome says when the game can be installed. Test windows never do.
  await page.evaluate(() => {
    const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: async () => void (document.title = 'asked') });
    window.dispatchEvent(offer);
    if (!offer.defaultPrevented) throw new Error('Chrome would ask by itself');
  });
  await pastTheTitle(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.getByRole('heading', { name: '3. Pop!' })).toBeVisible();
  // A small picture is quicker to draw for machines without a graphics card.
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: 240, height: 320 });
  await page.keyboard.down('ArrowRight');
  const result = page.getByRole('dialog', { name: 'How it went' });
  await expect(result).toContainText('You’re in!', { timeout: 200_000 });
  await page.setViewportSize(size);
  const label = await result.getByRole('img', { name: / of 3 stars/ }).getAttribute('aria-label');
  const stars = Number(label![0]);
  expect(stars).toBeGreaterThan(0);
  const install = result.getByRole('button', { name: 'Install' });
  await install.click();
  await expect(install).toBeHidden();
  expect(await page.title()).toBe('asked');
  await result.getByRole('button', { name: 'Next party' }).click();
  await expect(page.getByRole('heading', { name: '4. Members only' })).toBeVisible();

  await page.reload();
  await pastTheTitle(page);
  await expect(page.getByRole('button', { name: `3. Pop!, ${label}` })).toBeEnabled();
  await expect(page.getByRole('heading', { name: '4. Members only' })).toBeVisible();
  await expect(page.getByRole('button', { name: '5. Lawn care, locked' })).toBeDisabled();
  await expect(page.getByLabel(`${4 + stars} of 150 stars`, { exact: true })).toBeVisible();
  expect(Number((await page.getByLabel(/^\d+ coins$/).textContent())!)).toBeGreaterThan(40);
});

test('coins buy upgrades, stars bring leaders, and there is a party every day', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(String(error)));
  await withSave(page, { coins: 100, levels: won('the-driveway', 'skate-night', 'pop', 'members-only') });
  await page.goto('./');
  await pastTheTitle(page);
  await expect(page.getByRole('heading', { name: '5. Lawn care' })).toBeVisible();

  await page.getByRole('button', { name: 'Upgrades' }).click();
  await page.getByRole('button', { name: 'More friends for 80 coins' }).click();
  await expect(page.getByLabel('20 coins', { exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: '1 of 10 bought' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Stronger arms for 80 coins' })).toBeDisabled();

  await page.getByRole('button', { name: 'Crew' }).click();
  const cone = page.getByRole('button', { name: 'Traffic cone' });
  await cone.click();
  await expect(cone).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Robot' })).toBeDisabled();
  // The pictures are really there.
  await expect.poll(() => cone.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(100);

  await page.reload();
  await pastTheTitle(page);
  await expect(page.getByLabel('20 coins', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Today' }).click();
  const party = (await page.locator('.choice').getByRole('heading').textContent())!;
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.getByRole('heading', { name: party })).toBeVisible();
  // Nobody brings anything to that one: 12 for everyone.
  await expect(page.getByText('12', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Pause and settings' }).click();
  await page.getByRole('button', { name: 'To the map' }).click();
  // Nor to that of the week, which says what is different.
  await page.getByRole('button', { name: 'This week' }).click();
  await expect(page.locator('.choice')).toContainText('The same for everyone');
  const twist = (await page.locator('.choice').getByRole('heading').textContent())!;
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.getByRole('heading', { name: twist })).toBeVisible();
  await expect(page.getByText('12', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Pause and settings' }).click();
  await page.getByRole('button', { name: 'To the map' }).click();

  await page.getByRole('button', { name: 'Endless' }).click();
  await page.getByRole('button', { name: 'Play' }).click();
  // 12, and the one that was bought.
  await expect(page.getByText('13', { exact: true })).toBeVisible();
  await expect(page.getByText('0 m', { exact: true })).toBeVisible();
  expect(problems).toEqual([]);
});

test('a copy of the save goes out and comes back', async ({ page }) => {
  await withSave(page, { coins: 321, levels: won('the-driveway') });
  await page.goto('./');
  await pastTheTitle(page);
  await page.getByRole('button', { name: 'Pause and settings' }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Keep a copy' }).click();
  const copy = await (await downloading).path();

  const load = async (file: string | { name: string; mimeType: string; buffer: Buffer }) => {
    const choosing = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Load a copy' }).click();
    await (await choosing).setFiles(file);
  };
  const use = page.getByRole('button', { name: 'Use the copy' });
  await load({ name: 'holiday.json', mimeType: 'application/json', buffer: Buffer.from('{"not": "ours"}') });
  await expect(page.getByText('That is not a Gatecrasher save, or it is damaged.')).toBeVisible();
  await expect(use).toBeHidden();

  // As on another device, where nothing has been played yet.
  await page.evaluate(() => localStorage.setItem('gatecrasher.save', '{"game":"Gatecrasher","version":2}'));
  await page.reload();
  await pastTheTitle(page);
  await page.getByRole('button', { name: 'Pause and settings' }).click();
  await load(copy);
  await expect(page.getByText('That copy has 2 stars and 321 coins. It takes the place of the 0 stars and 0 coins here.')).toBeVisible();
  await use.click();
  await expect(page.getByLabel('321 coins', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '1. The driveway, 2 of 3 stars' })).toBeVisible();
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
  await expect.poll(async () => (await heard()).looped, { timeout: process.env.CI ? 80_000 : 20_000 }).toBe(5);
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

  const sounds = menu.getByRole('slider', { name: 'Sounds' });
  await sounds.fill('0');
  await expect(sounds).toHaveAttribute('aria-valuetext', '0%');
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
  await expect(sounds).toHaveValue('0');
  expect(problems).toEqual([]);
});

test('the back button takes one step out, and leaves only from the map', async ({ page }) => {
  await withSave(page, { levels: won('the-driveway') });
  await page.goto('./');
  const stepThere = (there: boolean) => expect.poll(() => page.evaluate(() => history.state)).toBe(there ? 'gatecrasher.step' : 'gatecrasher.start');
  const map = page.getByRole('button', { name: 'Play' });
  const menu = page.getByRole('dialog', { name: 'Menu' });
  const back = async () => {
    await stepThere(true);
    await page.goBack();
  };

  await pastTheTitle(page);
  await stepThere(false);
  await page.getByRole('button', { name: 'Upgrades' }).click();
  await back();
  await expect(map).toBeVisible();

  // A run that has not begun is not worth a question.
  await map.click();
  await expect(page.getByText('Drag to steer')).toBeVisible();
  await back();
  await expect(map).toBeVisible();

  await map.click();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText('Drag to steer')).toBeHidden();
  await page.waitForTimeout(300);
  await back();
  await expect(menu).toContainText('Paused');
  await back();
  await expect(menu).toBeHidden();
  await expect(page.getByText('Drag to go on')).toBeVisible();

  // The browser remembers the step when the page is opened again, but there is nothing to go back from.
  await stepThere(true);
  await page.reload();
  await stepThere(false);
  await pastTheTitle(page);
  await expect(map).toBeVisible();
  await stepThere(false);
  await page.goBack();
  expect(page.url()).toBe('about:blank');
});

test('stops when something else comes in front, and tells what has gone wrong when asked', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await withSave(page, { levels: won('the-driveway') });
  await page.goto('./');
  await pastTheTitle(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText('Drag to steer')).toBeHidden();
  const underway = () => page.evaluate(() => localStorage.getItem('gatecrasher.underway'));
  expect(await underway()).toBe('2. Skate night');
  await page.waitForTimeout(300);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.getByText('Drag to go on')).toBeVisible();
  expect(await underway()).toBe('');

  // One mistake in the game, and then a phone that runs out of memory.
  await page.evaluate(() => void setTimeout(() => { throw new Error('dropped the cake'); }));
  await expect.poll(() => page.evaluate(() => localStorage.getItem('gatecrasher.troubles'))).toContain('dropped the cake');
  await page.evaluate(() => localStorage.setItem('gatecrasher.underway', '7. Say cheese'));
  await page.reload();
  await pastTheTitle(page);
  await page.getByRole('button', { name: 'Pause and settings' }).click();
  await page.getByRole('button', { name: 'Copy report' }).click();
  await expect(page.getByText('The game sends nothing by itself.')).toBeVisible();
  const report = await page.evaluate(() => navigator.clipboard.readText());
  expect(report).toContain('Error: dropped the cake');
  expect(report).toContain('cut short during a run: 7. Say cheese');
  expect(report).toMatch(/2 stars, 0 coins, 1 levels won/);
});

/** Newer Android versions let an app have any shape, whatever it asks for. */
const SHAPES = { 'a small old phone': [320, 480], 'the upper half of a screen': [412, 420], 'half a tablet': [600, 500], 'a phone on its side': [915, 412], 'a folded-out phone': [673, 841], 'a tablet': [1280, 800] };

test('no screen has anything cut off, in any shape of window', async ({ page, isMobile }) => {
  // They bring sizes of their own.
  test.skip(isMobile);
  await withSave(page, { coins: 100, levels: won('the-driveway', 'skate-night', 'pop') });
  await page.goto('./');
  await pastTheTitle(page);
  const gear = page.getByRole('button', { name: 'Pause and settings' });
  const screens: [name: string, open: () => Promise<void>][] = [
    ['map', () => page.getByRole('button', { name: 'Map' }).click()],
    ['this week', () => page.getByRole('button', { name: 'This week' }).click()],
    ['upgrades', () => page.getByRole('button', { name: 'Upgrades' }).click()],
    ['crew', () => page.getByRole('button', { name: 'Crew', exact: true }).click()],
    ['settings', () => gear.click()],
  ];
  for (const [shape, [width, height]] of Object.entries(SHAPES)) {
    await page.setViewportSize({ width, height });
    for (const [name, open] of screens) {
      await open();
      // Reading on downwards is fine, but there must be nothing beyond the sides, or under something else.
      const cut = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.home button, .panel button, .panel a, .panel input')]
          // The stars below a stop on the map are wider than the stop.
          .filter((one) => one.checkVisibility())
          .filter((one) => {
            const { left, right } = one.getBoundingClientRect();
            const frame = one.closest('.panel, .page') ?? document.body;
            return left < 0 || right > innerWidth || frame.scrollWidth > frame.clientWidth || (one.scrollWidth > one.clientWidth + 1 && !one.matches('.stop'));
          })
          .map((one) => one.textContent || one.className),
      );
      expect(cut, `${name} on ${shape}`).toEqual([]);
    }
    await page.getByRole('button', { name: 'Done' }).click();
  }
});
