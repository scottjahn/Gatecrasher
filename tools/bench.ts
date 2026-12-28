/**
 * Measures the stress scene the same way each time, to compare one version with another. `npm run build` first.
 * First the rules alone, then the whole game in Chrome, as it is and with the processor slowed down. No computer stands
 * in for a phone: the test that counts is the one behind the frame rate in the game.
 *
 * `npm run bench -- rules` does only the first part. It runs with so much room for new memory that none is cleaned up while
 * measuring, which would hide what was used.
 */
import { STEPS_PER_SECOND } from '../src/sim/rules.ts';
import { stressLevel } from '../src/sim/stress.ts';
import { newWorld, step } from '../src/sim/world.ts';

const SECONDS = 12;
const SLOWDOWNS = [1, 6];

function rules(): void {
  const world = newWorld(stressLevel(3), 1);
  const steering = { x: 0 };
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * STEPS_PER_SECOND; i++) {
      steering.x = Math.sin(world.tick / 90) * 1.4;
      step(world, steering);
    }
  };
  // Long enough for the engine to have made the code as fast as it gets.
  run(60);
  const memory = process.memoryUsage().heapUsed;
  const began = performance.now();
  run(60);
  const time = performance.now() - began;
  const used = process.memoryUsage().heapUsed - memory;
  const steps = 60 * STEPS_PER_SECOND;
  console.log(`rules: ${((1000 * time) / steps).toFixed(1)} microseconds a step, ${(used / steps).toFixed(0)} bytes of new memory a step`);
}

async function screen(): Promise<void> {
  // Fetched only now: having them loaded makes the engine use twenty times the memory for the rules.
  const { chromium } = await import('@playwright/test');
  const { preview } = await import('vite');
  const server = await preview({ base: '/Gatecrasher/', preview: { port: 4184, strictPort: true }, logLevel: 'error' });
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'chrome', args: ['--enable-unsafe-swiftshader', '--mute-audio'] });
  // One after the other, or they would slow each other down.
  for (const slowdown of SLOWDOWNS) {
    const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    // Shows the frame rate, as the version in the menu does.
    await page.addInitScript(() => localStorage.setItem('gatecrasher.numbers', 'on'));
    const devtools = await context.newCDPSession(page);
    await devtools.send('Emulation.setCPUThrottlingRate', { rate: slowdown });
    await page.goto(`http://localhost:4184/Gatecrasher/#stress=${SECONDS / 60}`);
    await page.locator('.debug').click();
    await page.waitForTimeout((SECONDS - 3) * 1000);
    const numbers = (await page.locator('.debug').textContent())!.split('\n').slice(0, 7).join('; ');
    await page.locator('.stress-report').waitFor({ timeout: 60_000 });
    const report = (await page.locator('.stress-report pre').textContent())!.split('\n');
    if (slowdown === SLOWDOWNS[0]) console.log(report[1]);
    console.log(`\nprocessor slowed down ${slowdown} times\n  ${numbers}\n  ${report.slice(-2).join('\n  ')}`);
    await context.close();
  }
  await browser.close();
  await server.close();
}

rules();
if (process.argv[2] !== 'rules') await screen();
