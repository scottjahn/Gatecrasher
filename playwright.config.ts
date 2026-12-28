import { defineConfig } from '@playwright/test';

const PORT = 4183;

/** Plays the finished build at the same path GitHub Pages serves it from, so run `npm run build` first. */
export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  // GitHub's machines draw without a graphics card and take several times as long, above all to make the music.
  timeout: process.env.CI ? 120_000 : 30_000,
  expect: { timeout: process.env.CI ? 20_000 : 5000 },
  retries: process.env.CI ? 1 : 0,
  // Names a test that failed on the page of the run, where it can be read without signing in.
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/Gatecrasher/`,
    channel: process.env.BROWSER_CHANNEL ?? 'chrome',
    // Lets a machine without a graphics card draw in 3D.
    launchOptions: { args: ['--enable-unsafe-swiftshader', '--mute-audio'] },
  },
  projects: [
    { name: 'phone', use: { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 720 } } },
  ],
  webServer: { command: `npm run preview -- --port ${PORT} --strictPort`, port: PORT, reuseExistingServer: false },
});
